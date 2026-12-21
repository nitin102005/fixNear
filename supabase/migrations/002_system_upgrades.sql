-- FixNear 6-part system upgrades.
-- Run after 20251219120000_profiles_and_rls.sql,
-- 20251220120000_reports_and_civic_actions.sql, and
-- 20261220130000_report_notifications.sql (safe to re-run).

-- ---------------------------------------------------------------------------
-- 1. Profiles role hardening
-- ---------------------------------------------------------------------------

alter table public.profiles
  alter column role set default 'user';

update public.profiles
set role = 'user'
where role is null or role not in ('user', 'admin');

alter table public.profiles
  alter column role set not null;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('user', 'admin'));

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Critical escalation & AI score columns on reports
-- ---------------------------------------------------------------------------

alter table public.reports
  add column if not exists is_critical boolean not null default false,
  add column if not exists criticality_score integer not null default 0,
  add column if not exists escalated_at timestamptz;

alter table public.reports drop constraint if exists reports_criticality_score_check;
alter table public.reports
  add constraint reports_criticality_score_check
  check (criticality_score >= 0 and criticality_score <= 100);

create index if not exists reports_critical_idx
  on public.reports (is_critical, criticality_score desc, created_at desc);

-- Preserve upvote notification events and auto-escalate when upvotes_count > 10.
create or replace function public.report_upvotes_after_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report uuid := coalesce(new.report_id, old.report_id);
  v_user uuid := coalesce(new.user_id, old.user_id);
begin
  perform set_config('app.system_update', 'on', true);

  if tg_op = 'INSERT' then
    update public.reports
    set upvotes_count = upvotes_count + 1,
        is_critical = case
          when upvotes_count + 1 > 10 then true
          else is_critical
        end,
        escalated_at = case
          when upvotes_count + 1 > 10 then coalesce(escalated_at, now())
          else escalated_at
        end
    where id = v_report;

    insert into public.report_events (report_id, actor_id, type, detail)
    values (v_report, v_user, 'upvoted', 'Upvoted this report');
  else
    update public.reports
    set upvotes_count = greatest(upvotes_count - 1, 0)
    where id = v_report;

    delete from public.report_events
    where report_id = v_report
      and actor_id = v_user
      and type = 'upvoted';
  end if;

  perform set_config('app.system_update', 'off', true);
  return null;
end;
$$;

drop trigger if exists report_upvotes_after_change on public.report_upvotes;
create trigger report_upvotes_after_change
after insert or delete on public.report_upvotes
for each row execute function public.report_upvotes_after_change();

-- Block non-admin users from altering critical/AI fields directly.
create or replace function public.protect_report_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.created_at is distinct from old.created_at
     or new.author_id is distinct from old.author_id then
    raise exception 'You cannot change the author, id, or creation time of a report';
  end if;

  if new.status = 'resolved' and old.status is distinct from 'resolved' then
    new.resolved_at := coalesce(new.resolved_at, now());
    new.resolved_by := coalesce(new.resolved_by, auth.uid());
  end if;

  if pg_trigger_depth() > 1
     or coalesce(current_setting('app.system_update', true), '') = 'on'
     or auth.uid() is null then
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;

  if old.author_id is distinct from auth.uid() then
    raise exception 'You can only change your own reports';
  end if;

  if old.status <> 'open' then
    raise exception 'This report can no longer be edited';
  end if;

  if new.status is distinct from old.status
     or new.verified is distinct from old.verified
     or new.resolved_at is distinct from old.resolved_at
     or new.resolved_by is distinct from old.resolved_by
     or new.upvotes_count is distinct from old.upvotes_count
     or new.confirmations_count is distinct from old.confirmations_count
     or new.comments_count is distinct from old.comments_count
     or new.is_critical is distinct from old.is_critical
     or new.criticality_score is distinct from old.criticality_score
     or new.escalated_at is distinct from old.escalated_at then
    raise exception 'You cannot change status, verification, escalation, or counters of a report';
  end if;

  return new;
end;
$$;

drop trigger if exists reports_protect_update on public.reports;
create trigger reports_protect_update
before update on public.reports
for each row execute function public.protect_report_update();

revoke all on function public.report_upvotes_after_change() from public, anon, authenticated;
revoke all on function public.protect_report_update() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Async AI evaluation queue & results
-- ---------------------------------------------------------------------------

create table if not exists public.ai_eval_queue (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.reports (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'done', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  last_error text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists ai_eval_queue_pending_idx
  on public.ai_eval_queue (created_at asc)
  where status = 'pending';

create table if not exists public.ai_evaluations (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  image_id uuid references public.report_images (id) on delete cascade,
  matches_description boolean not null,
  detected_issue text not null,
  criticality_score integer not null check (criticality_score >= 0 and criticality_score <= 100),
  severity_tier text not null check (severity_tier in ('low', 'medium', 'high', 'critical')),
  reasoning text not null,
  raw_response jsonb,
  created_at timestamptz not null default now()
);

create index if not exists ai_evaluations_report_idx
  on public.ai_evaluations (report_id, created_at desc);

alter table public.ai_eval_queue enable row level security;
alter table public.ai_evaluations enable row level security;

drop policy if exists "ai_eval_queue_select_admin" on public.ai_eval_queue;
create policy "ai_eval_queue_select_admin"
on public.ai_eval_queue for select to authenticated
using (public.is_admin());

drop policy if exists "ai_eval_queue_insert_owner" on public.ai_eval_queue;
create policy "ai_eval_queue_insert_owner"
on public.ai_eval_queue for insert to authenticated
with check (
  status = 'pending'
  and exists (
    select 1 from public.reports r
    where r.id = report_id and r.author_id = auth.uid()
  )
);

drop policy if exists "ai_evaluations_select_admin" on public.ai_evaluations;
create policy "ai_evaluations_select_admin"
on public.ai_evaluations for select to authenticated
using (public.is_admin());

revoke all on public.ai_eval_queue from anon, authenticated;
grant select, insert on public.ai_eval_queue to authenticated;

revoke all on public.ai_evaluations from anon, authenticated;
grant select on public.ai_evaluations to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Admin analytics RPC
-- ---------------------------------------------------------------------------

create or replace function public.get_admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Forbidden';
  end if;

  select jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'total_posts', (select count(*) from public.reports),
    'critical_posts', (select count(*) from public.reports where is_critical = true),
    'solved_posts', (select count(*) from public.reports where status = 'resolved'),
    'by_category', coalesce(
      (
        select jsonb_agg(jsonb_build_object('category', category, 'count', cnt) order by cnt desc, category asc)
        from (
          select category, count(*)::integer as cnt
          from public.reports
          group by category
        ) c
      ),
      '[]'::jsonb
    ),
    'by_status', coalesce(
      (
        select jsonb_agg(jsonb_build_object('status', status, 'count', cnt) order by status asc)
        from (
          select status, count(*)::integer as cnt
          from public.reports
          group by status
        ) s
      ),
      '[]'::jsonb
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_admin_dashboard_stats() from public, anon, authenticated;
grant execute on function public.get_admin_dashboard_stats() to authenticated;
