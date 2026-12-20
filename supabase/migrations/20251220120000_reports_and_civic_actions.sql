-- FixNear civic reports, community actions and activity feed.
-- Run once after 20251219120000_profiles_and_rls.sql (safe to re-run).
--
-- Adds:
--   * profiles.username + public_profiles view (safe public author fields)
--   * reports columns for category, location, verification and denormalized counts
--   * report_images, report_upvotes, report_confirmations ("seen it"), report_comments
--   * report_events (activity timeline / notifications)
--   * atomic RPCs for upvote, confirm ("seen it") and mark-fixed
--   * storage bucket + policies for report photos
--   * indexes, triggers and RLS policies

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Profiles: username + public profile view
-- ---------------------------------------------------------------------------

alter table public.profiles add column if not exists username text;

create or replace function public.make_username(p_email text, p_user_id uuid)
returns text
language sql
immutable
set search_path = public
as $$
  select left(
    coalesce(
      nullif(
        regexp_replace(lower(split_part(coalesce(p_email, ''), '@', 1)), '[^a-z0-9_]', '', 'g'),
        ''
      ),
      'user'
    ) || '_' || substr(replace(p_user_id::text, '-', ''), 1, 4),
    32
  );
$$;

update public.profiles
set username = public.make_username(email, id)
where username is null or username = '';

create unique index if not exists profiles_username_key on public.profiles (username);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, role, username)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    'user',
    public.make_username(new.email, new.id)
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- Public, read-only author fields. Exposes no email and bypasses profiles RLS
-- only for the listed columns.
create or replace view public.public_profiles
with (security_invoker = false) as
select id, full_name, username, avatar_url, created_at
from public.profiles;

revoke all on public.public_profiles from public, anon, authenticated;
grant select on public.public_profiles to authenticated;

revoke all on function public.make_username(text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Reports table upgrades
-- ---------------------------------------------------------------------------

alter table public.reports
  add column if not exists category text not null default 'Roads',
  add column if not exists urgent boolean not null default false,
  add column if not exists verified boolean not null default false,
  add column if not exists state text not null default '',
  add column if not exists city text not null default '',
  add column if not exists area text not null default '',
  add column if not exists location_name text not null default '',
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists resolved_at timestamptz,
  add column if not exists resolved_by uuid references public.profiles (id) on delete set null,
  add column if not exists upvotes_count integer not null default 0,
  add column if not exists confirmations_count integer not null default 0,
  add column if not exists comments_count integer not null default 0;

alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports
  add constraint reports_status_check
  check (status in ('open', 'in_progress', 'verified', 'resolved', 'rejected'));

alter table public.reports drop constraint if exists reports_category_check;
alter table public.reports
  add constraint reports_category_check
  check (category in ('Roads', 'Garbage', 'Water', 'Streetlights'));

alter table public.reports drop constraint if exists reports_upvotes_count_check;
alter table public.reports
  add constraint reports_upvotes_count_check check (upvotes_count >= 0);

alter table public.reports drop constraint if exists reports_confirmations_count_check;
alter table public.reports
  add constraint reports_confirmations_count_check check (confirmations_count >= 0);

alter table public.reports drop constraint if exists reports_comments_count_check;
alter table public.reports
  add constraint reports_comments_count_check check (comments_count >= 0);

-- ---------------------------------------------------------------------------
-- 3. Related tables
-- ---------------------------------------------------------------------------

create table if not exists public.report_images (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  url text not null,
  storage_path text,
  position smallint not null default 0 check (position >= 0 and position < 10),
  created_at timestamptz not null default now()
);

create index if not exists report_images_report_idx
  on public.report_images (report_id, position);

create table if not exists public.report_upvotes (
  report_id uuid not null references public.reports (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (report_id, user_id)
);

create index if not exists report_upvotes_user_idx
  on public.report_upvotes (user_id);

create table if not exists public.report_confirmations (
  report_id uuid not null references public.reports (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (report_id, user_id)
);

create index if not exists report_confirmations_user_idx
  on public.report_confirmations (user_id);

create table if not exists public.report_comments (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists report_comments_report_idx
  on public.report_comments (report_id, created_at);

create index if not exists report_comments_author_idx
  on public.report_comments (author_id);

drop trigger if exists report_comments_set_updated_at on public.report_comments;
create trigger report_comments_set_updated_at
before update on public.report_comments
for each row execute function public.set_updated_at();

create table if not exists public.report_events (
  id bigint generated always as identity primary key,
  report_id uuid not null references public.reports (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  type text not null check (
    type in ('created', 'confirmed', 'commented', 'verified', 'status_changed', 'resolved', 'rejected')
  ),
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists report_events_report_idx
  on public.report_events (report_id, created_at desc);

create index if not exists report_events_created_idx
  on public.report_events (created_at desc);

-- ---------------------------------------------------------------------------
-- 4. Report indexes
-- ---------------------------------------------------------------------------

create index if not exists reports_created_idx on public.reports (created_at desc);
create index if not exists reports_city_created_idx on public.reports (city, created_at desc);
create index if not exists reports_category_idx on public.reports (category);
create index if not exists reports_status_idx on public.reports (status);
create index if not exists reports_author_idx on public.reports (author_id);
create index if not exists reports_geo_idx on public.reports (latitude, longitude);

-- ---------------------------------------------------------------------------
-- 5. Triggers: counters + activity events
-- ---------------------------------------------------------------------------

create or replace function public.report_upvotes_after_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report uuid := coalesce(new.report_id, old.report_id);
begin
  perform set_config('app.system_update', 'on', true);

  if tg_op = 'INSERT' then
    update public.reports
    set upvotes_count = upvotes_count + 1
    where id = v_report;
  else
    update public.reports
    set upvotes_count = greatest(upvotes_count - 1, 0)
    where id = v_report;
  end if;

  perform set_config('app.system_update', 'off', true);
  return null;
end;
$$;

drop trigger if exists report_upvotes_after_change on public.report_upvotes;
create trigger report_upvotes_after_change
after insert or delete on public.report_upvotes
for each row execute function public.report_upvotes_after_change();

create or replace function public.report_confirmations_after_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report uuid := coalesce(new.report_id, old.report_id);
  v_user uuid := coalesce(new.user_id, old.user_id);
  v_count integer;
begin
  perform set_config('app.system_update', 'on', true);

  if tg_op = 'INSERT' then
    update public.reports
    set confirmations_count = confirmations_count + 1,
        verified = (confirmations_count + 1 >= 3),
        status = case
          when status = 'open' and confirmations_count + 1 >= 3 then 'verified'
          else status
        end
    where id = v_report
    returning confirmations_count into v_count;

    insert into public.report_events (report_id, actor_id, type, detail)
    values (v_report, v_user, 'confirmed', 'A neighbour marked this issue as seen');
  else
    update public.reports
    set confirmations_count = greatest(confirmations_count - 1, 0),
        verified = (greatest(confirmations_count - 1, 0) >= 3),
        status = case
          when status = 'verified' and greatest(confirmations_count - 1, 0) < 3 then 'open'
          else status
        end
    where id = v_report;
  end if;

  perform set_config('app.system_update', 'off', true);
  return null;
end;
$$;

drop trigger if exists report_confirmations_after_change on public.report_confirmations;
create trigger report_confirmations_after_change
after insert or delete on public.report_confirmations
for each row execute function public.report_confirmations_after_change();

create or replace function public.report_comments_after_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report uuid := coalesce(new.report_id, old.report_id);
begin
  perform set_config('app.system_update', 'on', true);

  if tg_op = 'INSERT' then
    update public.reports
    set comments_count = comments_count + 1
    where id = v_report;

    insert into public.report_events (report_id, actor_id, type, detail)
    values (v_report, new.author_id, 'commented', left(new.body, 160));
  else
    update public.reports
    set comments_count = greatest(comments_count - 1, 0)
    where id = v_report;
  end if;

  perform set_config('app.system_update', 'off', true);
  return null;
end;
$$;

drop trigger if exists report_comments_after_change on public.report_comments;
create trigger report_comments_after_change
after insert or delete on public.report_comments
for each row execute function public.report_comments_after_change();

create or replace function public.reports_after_insert_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.report_events (report_id, actor_id, type, detail)
  values (new.id, new.author_id, 'created', 'Reported this issue');
  return null;
end;
$$;

drop trigger if exists reports_after_insert_event on public.reports;
create trigger reports_after_insert_event
after insert on public.reports
for each row execute function public.reports_after_insert_event();

create or replace function public.reports_after_update_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type text;
begin
  if old.status is distinct from new.status then
    v_type := case new.status
      when 'verified' then 'verified'
      when 'resolved' then 'resolved'
      when 'rejected' then 'rejected'
      else 'status_changed'
    end;

    insert into public.report_events (report_id, actor_id, type, detail)
    values (
      new.id,
      coalesce(auth.uid(), new.resolved_by, new.author_id),
      v_type,
      'Status changed from ' || old.status || ' to ' || new.status
    );
  end if;

  return null;
end;
$$;

drop trigger if exists reports_after_update_event on public.reports;
create trigger reports_after_update_event
after update on public.reports
for each row execute function public.reports_after_update_event();

revoke all on function public.report_upvotes_after_change() from public, anon, authenticated;
revoke all on function public.report_confirmations_after_change() from public, anon, authenticated;
revoke all on function public.report_comments_after_change() from public, anon, authenticated;
revoke all on function public.reports_after_insert_event() from public, anon, authenticated;
revoke all on function public.reports_after_update_event() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Report update protection
-- ---------------------------------------------------------------------------

drop trigger if exists reports_protect_update on public.reports;
drop function if exists public.protect_report_update();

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

  -- Internal trigger updates (counters, votes) and direct SQL/service role.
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
     or new.comments_count is distinct from old.comments_count then
    raise exception 'You cannot change status, verification, or counters of a report';
  end if;

  return new;
end;
$$;

create trigger reports_protect_update
before update on public.reports
for each row execute function public.protect_report_update();

revoke all on function public.protect_report_update() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Atomic RPCs for community actions
-- ---------------------------------------------------------------------------

create or replace function public.toggle_report_upvote(p_report_id uuid)
returns table (active boolean, upvotes_count integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_active boolean;
  v_count integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (select 1 from public.reports where id = p_report_id) then
    raise exception 'Report not found';
  end if;

  delete from public.report_upvotes
  where report_id = p_report_id and user_id = v_user;

  if found then
    v_active := false;
  else
    insert into public.report_upvotes (report_id, user_id)
    values (p_report_id, v_user)
    on conflict (report_id, user_id) do nothing;
    v_active := true;
  end if;

  select r.upvotes_count into v_count
  from public.reports r
  where r.id = p_report_id;

  return query select v_active, v_count;
end;
$$;

create or replace function public.toggle_report_confirmation(p_report_id uuid)
returns table (active boolean, confirmations_count integer, verified boolean, status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_active boolean;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (select 1 from public.reports where id = p_report_id) then
    raise exception 'Report not found';
  end if;

  delete from public.report_confirmations
  where report_id = p_report_id and user_id = v_user;

  if found then
    v_active := false;
  else
    insert into public.report_confirmations (report_id, user_id)
    values (p_report_id, v_user)
    on conflict (report_id, user_id) do nothing;
    v_active := true;
  end if;

  return query
    select v_active, r.confirmations_count, r.verified, r.status
    from public.reports r
    where r.id = p_report_id;
end;
$$;

create or replace function public.mark_report_resolved(p_report_id uuid)
returns table (status text, resolved_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_resolved_at timestamptz;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select r.status, r.resolved_at into v_status, v_resolved_at
  from public.reports r
  where r.id = p_report_id
  for update;

  if not found then
    raise exception 'Report not found';
  end if;

  if v_status <> 'resolved' then
    perform set_config('app.system_update', 'on', true);

    update public.reports
    set status = 'resolved',
        verified = true,
        resolved_at = now(),
        resolved_by = v_user
    where id = p_report_id
    returning status, resolved_at
      into v_status, v_resolved_at;

    perform set_config('app.system_update', 'off', true);
  end if;

  return query select v_status, v_resolved_at;
end;
$$;

revoke all on function public.toggle_report_upvote(uuid) from public, anon, authenticated;
revoke all on function public.toggle_report_confirmation(uuid) from public, anon, authenticated;
revoke all on function public.mark_report_resolved(uuid) from public, anon, authenticated;
grant execute on function public.toggle_report_upvote(uuid) to authenticated;
grant execute on function public.toggle_report_confirmation(uuid) to authenticated;
grant execute on function public.mark_report_resolved(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Row level security
-- ---------------------------------------------------------------------------

alter table public.reports enable row level security;
alter table public.report_images enable row level security;
alter table public.report_upvotes enable row level security;
alter table public.report_confirmations enable row level security;
alter table public.report_comments enable row level security;
alter table public.report_events enable row level security;

-- reports
drop policy if exists "reports_select_authenticated" on public.reports;
create policy "reports_select_authenticated"
on public.reports for select to authenticated using (true);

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
);

drop policy if exists "reports_update_own_or_admin" on public.reports;
create policy "reports_update_own_or_admin"
on public.reports for update to authenticated
using (author_id = auth.uid() or public.is_admin())
with check (author_id = auth.uid() or public.is_admin());

drop policy if exists "reports_delete_own_open_or_admin" on public.reports;
create policy "reports_delete_own_open_or_admin"
on public.reports for delete to authenticated
using (public.is_admin() or (author_id = auth.uid() and status = 'open'));

-- report_images
drop policy if exists "report_images_select_authenticated" on public.report_images;
create policy "report_images_select_authenticated"
on public.report_images for select to authenticated using (true);

drop policy if exists "report_images_insert_owner" on public.report_images;
create policy "report_images_insert_owner"
on public.report_images for insert to authenticated
with check (
  exists (
    select 1 from public.reports r
    where r.id = report_id and (r.author_id = auth.uid() or public.is_admin())
  )
);

drop policy if exists "report_images_delete_owner" on public.report_images;
create policy "report_images_delete_owner"
on public.report_images for delete to authenticated
using (
  exists (
    select 1 from public.reports r
    where r.id = report_id and (r.author_id = auth.uid() or public.is_admin())
  )
);

-- report_upvotes
drop policy if exists "report_upvotes_select_authenticated" on public.report_upvotes;
create policy "report_upvotes_select_authenticated"
on public.report_upvotes for select to authenticated using (true);

drop policy if exists "report_upvotes_insert_own" on public.report_upvotes;
create policy "report_upvotes_insert_own"
on public.report_upvotes for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "report_upvotes_delete_own" on public.report_upvotes;
create policy "report_upvotes_delete_own"
on public.report_upvotes for delete to authenticated
using (user_id = auth.uid() or public.is_admin());

-- report_confirmations
drop policy if exists "report_confirmations_select_authenticated" on public.report_confirmations;
create policy "report_confirmations_select_authenticated"
on public.report_confirmations for select to authenticated using (true);

drop policy if exists "report_confirmations_insert_own" on public.report_confirmations;
create policy "report_confirmations_insert_own"
on public.report_confirmations for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "report_confirmations_delete_own" on public.report_confirmations;
create policy "report_confirmations_delete_own"
on public.report_confirmations for delete to authenticated
using (user_id = auth.uid() or public.is_admin());

-- report_comments
drop policy if exists "report_comments_select_authenticated" on public.report_comments;
create policy "report_comments_select_authenticated"
on public.report_comments for select to authenticated using (true);

drop policy if exists "report_comments_insert_own" on public.report_comments;
create policy "report_comments_insert_own"
on public.report_comments for insert to authenticated
with check (author_id = auth.uid());

drop policy if exists "report_comments_delete_own_or_admin" on public.report_comments;
create policy "report_comments_delete_own_or_admin"
on public.report_comments for delete to authenticated
using (author_id = auth.uid() or public.is_admin());

-- report_events (read-only; written only by security definer triggers)
drop policy if exists "report_events_select_authenticated" on public.report_events;
create policy "report_events_select_authenticated"
on public.report_events for select to authenticated using (true);

-- grants
revoke all on public.reports from anon, authenticated;
grant select, insert, update, delete on public.reports to authenticated;

revoke all on public.report_images from anon, authenticated;
grant select, insert, delete on public.report_images to authenticated;

revoke all on public.report_upvotes from anon, authenticated;
grant select, insert, delete on public.report_upvotes to authenticated;

revoke all on public.report_confirmations from anon, authenticated;
grant select, insert, delete on public.report_confirmations to authenticated;

revoke all on public.report_comments from anon, authenticated;
grant select, insert, delete on public.report_comments to authenticated;

revoke all on public.report_events from anon, authenticated;
grant select on public.report_events to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Storage bucket + policies for report photos
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'report-images',
  'report-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "report_images_storage_read" on storage.objects;
create policy "report_images_storage_read"
on storage.objects for select
using (bucket_id = 'report-images');

drop policy if exists "report_images_storage_insert" on storage.objects;
create policy "report_images_storage_insert"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'report-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "report_images_storage_delete" on storage.objects;
create policy "report_images_storage_delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'report-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);
