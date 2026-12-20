-- FixNear report notifications: upvote events + per-user read receipts.
-- Run once after 20251220120000_reports_and_civic_actions.sql (safe to re-run).
--
-- Adds:
--   * 'upvoted' to the report_events type check and trigger
--   * report_event_reads table so each neighbour can track seen notifications
--   * RLS + grants for private read state

-- ---------------------------------------------------------------------------
-- 1. Allow 'upvoted' report events
-- ---------------------------------------------------------------------------

alter table public.report_events
  drop constraint if exists report_events_type_check;

alter table public.report_events
  add constraint report_events_type_check check (
    type in (
      'created',
      'upvoted',
      'confirmed',
      'commented',
      'verified',
      'status_changed',
      'resolved',
      'rejected'
    )
  );

-- Record an upvote notification, and clear it again if the neighbour removes
-- their upvote so stale notifications do not linger.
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
    set upvotes_count = upvotes_count + 1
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

-- ---------------------------------------------------------------------------
-- 2. Per-user notification read receipts
-- ---------------------------------------------------------------------------

create table if not exists public.report_event_reads (
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_id bigint not null references public.report_events (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

create index if not exists report_event_reads_user_idx
  on public.report_event_reads (user_id, read_at desc);

alter table public.report_event_reads enable row level security;

-- Each signed-in user can only see and update their own read receipts.
drop policy if exists "report_event_reads_select_own" on public.report_event_reads;
create policy "report_event_reads_select_own"
on public.report_event_reads for select to authenticated
using (user_id = auth.uid());

drop policy if exists "report_event_reads_insert_own" on public.report_event_reads;
create policy "report_event_reads_insert_own"
on public.report_event_reads for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "report_event_reads_update_own" on public.report_event_reads;
create policy "report_event_reads_update_own"
on public.report_event_reads for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "report_event_reads_delete_own" on public.report_event_reads;
create policy "report_event_reads_delete_own"
on public.report_event_reads for delete to authenticated
using (user_id = auth.uid());

revoke all on public.report_event_reads from anon, authenticated;
grant select, insert, update, delete on public.report_event_reads to authenticated;
