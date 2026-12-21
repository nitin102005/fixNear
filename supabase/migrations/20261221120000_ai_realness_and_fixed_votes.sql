-- FixNear AI realness evaluation + community verification/fixed voting.
-- Run after 20251219120000_profiles_and_rls.sql,
-- 20251220120000_reports_and_civic_actions.sql,
-- 20261220130000_report_notifications.sql, and 002_system_upgrades.sql.
-- Safe to re-run.
--
-- Rules enforced server-side:
--   * AI evaluation proposes a realness score (matching genuine image = 60,
--     optional verified web evidence = up to +15, misuse reduces it).
--     AI never guarantees authenticity.
--   * More than 10 unique upvotes AND more than 10 unique "Seen it"
--     confirmations = 100% realness + Verified badge.
--   * 10 unique "Mark as Fixed" votes = Fixed status + Fixed badge.
--     Verified and Fixed stay independent.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Report AI / realness / fixed columns
-- ---------------------------------------------------------------------------

alter table public.reports
  add column if not exists realness_score integer not null default 0,
  add column if not exists ai_realness_score integer not null default 0,
  add column if not exists ai_eval_status text not null default 'none',
  add column if not exists ai_eval_reason text not null default '',
  add column if not exists fixed_votes_count integer not null default 0,
  add column if not exists fixed_at timestamptz;

alter table public.reports drop constraint if exists reports_realness_score_check;
alter table public.reports
  add constraint reports_realness_score_check
  check (realness_score >= 0 and realness_score <= 100);

alter table public.reports drop constraint if exists reports_ai_realness_score_check;
alter table public.reports
  add constraint reports_ai_realness_score_check
  check (ai_realness_score >= 0 and ai_realness_score <= 75);

alter table public.reports drop constraint if exists reports_ai_eval_status_check;
alter table public.reports
  add constraint reports_ai_eval_status_check
  check (ai_eval_status in ('none', 'pending', 'processing', 'done', 'failed'));

alter table public.reports drop constraint if exists reports_fixed_votes_count_check;
alter table public.reports
  add constraint reports_fixed_votes_count_check check (fixed_votes_count >= 0);

-- ---------------------------------------------------------------------------
-- 2. AI evaluation details
-- ---------------------------------------------------------------------------

alter table public.ai_evaluations
  add column if not exists matches_category boolean,
  add column if not exists is_real_world_scene boolean,
  add column if not exists is_digital_screen boolean,
  add column if not exists suspicious boolean,
  add column if not exists evidence_used boolean not null default false,
  add column if not exists realness_score integer;

alter table public.ai_evaluations drop constraint if exists ai_evaluations_realness_score_check;
alter table public.ai_evaluations
  add constraint ai_evaluations_realness_score_check
  check (realness_score is null or (realness_score >= 0 and realness_score <= 75));

-- ---------------------------------------------------------------------------
-- 3. Unique community "Mark as Fixed" votes
-- ---------------------------------------------------------------------------

create table if not exists public.report_fixed_votes (
  report_id uuid not null references public.reports (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (report_id, user_id)
);

create index if not exists report_fixed_votes_user_idx
  on public.report_fixed_votes (user_id);

alter table public.report_fixed_votes enable row level security;

drop policy if exists "report_fixed_votes_select_authenticated" on public.report_fixed_votes;
create policy "report_fixed_votes_select_authenticated"
on public.report_fixed_votes for select to authenticated using (true);

drop policy if exists "report_fixed_votes_insert_own" on public.report_fixed_votes;
create policy "report_fixed_votes_insert_own"
on public.report_fixed_votes for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.reports r
    where r.id = report_id and r.status <> 'resolved'
  )
);

drop policy if exists "report_fixed_votes_delete_own" on public.report_fixed_votes;
create policy "report_fixed_votes_delete_own"
on public.report_fixed_votes for delete to authenticated
using (
  public.is_admin()
  or (
    user_id = auth.uid()
    and exists (
      select 1 from public.reports r
      where r.id = report_id and r.status <> 'resolved'
    )
  )
);

revoke all on public.report_fixed_votes from anon, authenticated;
grant select, insert, delete on public.report_fixed_votes to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Server-side community recalculations
-- ---------------------------------------------------------------------------

create or replace function public.recalculate_report_community(p_report_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_upvotes integer;
  v_seen integer;
  v_fixed integer;
  v_verified boolean;
begin
  perform 1 from public.reports where id = p_report_id for update;
  if not found then
    return;
  end if;

  select count(*) into v_upvotes
  from public.report_upvotes
  where report_id = p_report_id;

  select count(*) into v_seen
  from public.report_confirmations
  where report_id = p_report_id;

  select count(*) into v_fixed
  from public.report_fixed_votes
  where report_id = p_report_id;

  v_verified := (v_upvotes > 10 and v_seen > 10);

  perform set_config('app.system_update', 'on', true);

  update public.reports
  set upvotes_count = v_upvotes,
      confirmations_count = v_seen,
      fixed_votes_count = v_fixed,
      is_critical = is_critical or v_upvotes > 10,
      escalated_at = case
        when v_upvotes > 10 then coalesce(escalated_at, now())
        else escalated_at
      end,
      verified = v_verified,
      realness_score = case
        when v_verified then 100
        else least(100, greatest(0, coalesce(ai_realness_score, 0)))
      end,
      status = case
        when v_fixed >= 10 then 'resolved'
        when v_verified and status in ('open', 'verified') then 'verified'
        when not v_verified and status = 'verified' then 'open'
        else status
      end,
      fixed_at = case
        when v_fixed >= 10 then coalesce(fixed_at, now())
        else fixed_at
      end,
      resolved_at = case
        when v_fixed >= 10 then coalesce(resolved_at, now())
        else resolved_at
      end
  where id = p_report_id;

  perform set_config('app.system_update', 'off', true);
end;
$$;

revoke all on function public.recalculate_report_community(uuid) from public, anon, authenticated;
grant execute on function public.recalculate_report_community(uuid) to service_role;

-- Upvote counter + event; community score is recalculated from unique rows.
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
  if tg_op = 'INSERT' then
    insert into public.report_events (report_id, actor_id, type, detail)
    values (v_report, v_user, 'upvoted', 'Upvoted this report');
  else
    delete from public.report_events
    where report_id = v_report
      and actor_id = v_user
      and type = 'upvoted';
  end if;

  perform public.recalculate_report_community(v_report);
  return null;
end;
$$;

drop trigger if exists report_upvotes_after_change on public.report_upvotes;
create trigger report_upvotes_after_change
after insert or delete on public.report_upvotes
for each row execute function public.report_upvotes_after_change();

-- "Seen it" confirmations no longer auto-verify at 3. Verification requires
-- more than 10 unique upvotes AND more than 10 unique confirmations.
create or replace function public.report_confirmations_after_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report uuid := coalesce(new.report_id, old.report_id);
  v_user uuid := coalesce(new.user_id, old.user_id);
begin
  if tg_op = 'INSERT' then
    insert into public.report_events (report_id, actor_id, type, detail)
    values (v_report, v_user, 'confirmed', 'A neighbour marked this issue as seen');
  end if;

  perform public.recalculate_report_community(v_report);
  return null;
end;
$$;

drop trigger if exists report_confirmations_after_change on public.report_confirmations;
create trigger report_confirmations_after_change
after insert or delete on public.report_confirmations
for each row execute function public.report_confirmations_after_change();

-- Fixed votes: ten unique neighbours move the report to Fixed.
create or replace function public.report_fixed_votes_after_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report uuid := coalesce(new.report_id, old.report_id);
begin
  perform public.recalculate_report_community(v_report);
  return null;
end;
$$;

drop trigger if exists report_fixed_votes_after_change on public.report_fixed_votes;
create trigger report_fixed_votes_after_change
after insert or delete on public.report_fixed_votes
for each row execute function public.report_fixed_votes_after_change();

revoke all on function public.report_upvotes_after_change() from public, anon, authenticated;
revoke all on function public.report_confirmations_after_change() from public, anon, authenticated;
revoke all on function public.report_fixed_votes_after_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Report update/insert protection
-- ---------------------------------------------------------------------------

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

  -- Internal trigger updates (counters, votes), AI worker/service role, or
  -- direct SQL maintenance.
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
     or new.escalated_at is distinct from old.escalated_at
     or new.realness_score is distinct from old.realness_score
     or new.ai_realness_score is distinct from old.ai_realness_score
     or new.ai_eval_status is distinct from old.ai_eval_status
     or new.ai_eval_reason is distinct from old.ai_eval_reason
     or new.fixed_votes_count is distinct from old.fixed_votes_count
     or new.fixed_at is distinct from old.fixed_at then
    raise exception 'You cannot change status, verification, score, or counters of a report';
  end if;

  return new;
end;
$$;

drop trigger if exists reports_protect_update on public.reports;
create trigger reports_protect_update
before update on public.reports
for each row execute function public.protect_report_update();

revoke all on function public.protect_report_update() from public, anon, authenticated;

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own"
on public.reports for insert to authenticated
with check (
  author_id = auth.uid()
  and status = 'open'
  and verified = false
  and upvotes_count = 0
  and confirmations_count = 0
  and comments_count = 0
  and fixed_votes_count = 0
  and realness_score = 0
  and ai_realness_score = 0
  and fixed_at is null
  and resolved_at is null
  and is_critical = false
  and criticality_score = 0
  and escalated_at is null
  and ai_eval_status in ('none', 'pending')
  and ai_eval_reason = ''
);

-- ---------------------------------------------------------------------------
-- 6. Atomic RPCs
-- ---------------------------------------------------------------------------

create or replace function public.toggle_report_fixed_vote(p_report_id uuid)
returns table (
  active boolean,
  fixed_votes_count integer,
  fixed boolean,
  status text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_active boolean := false;
  v_status text;
  v_count integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select r.status into v_status
  from public.reports r
  where r.id = p_report_id
  for update;

  if not found then
    raise exception 'Report not found';
  end if;

  -- Once fixed, the fixed badge is final. Do not allow unvoting below 10.
  if v_status = 'resolved' then
    select exists (
      select 1 from public.report_fixed_votes fv
      where fv.report_id = p_report_id and fv.user_id = v_user
    ) into v_active;

    select r.fixed_votes_count into v_count
    from public.reports r where r.id = p_report_id;

    return query select v_active, coalesce(v_count, 0), true, v_status;
    return;
  end if;

  delete from public.report_fixed_votes
  where report_id = p_report_id and user_id = v_user;

  if found then
    v_active := false;
  else
    insert into public.report_fixed_votes (report_id, user_id)
    values (p_report_id, v_user)
    on conflict (report_id, user_id) do nothing;
    v_active := true;
  end if;

  perform public.recalculate_report_community(p_report_id);

  select r.fixed_votes_count, r.status into v_count, v_status
  from public.reports r where r.id = p_report_id;

  return query
    select v_active, coalesce(v_count, 0), (v_status = 'resolved'), v_status;
end;
$$;

revoke all on function public.toggle_report_fixed_vote(uuid) from public, anon, authenticated;
grant execute on function public.toggle_report_fixed_vote(uuid) to authenticated;

-- Legacy single-click resolve is disabled; resolving now needs 10 votes.
drop function if exists public.mark_report_resolved(uuid);

-- ---------------------------------------------------------------------------
-- 7. Backfill community-controlled fields for existing reports
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
begin
  for r in select id from public.reports loop
    perform public.recalculate_report_community(r.id);
  end loop;
end;
$$;
