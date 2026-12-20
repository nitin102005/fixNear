-- FixNear accounts and row level security.
-- Run this once in the Supabase SQL editor (or via the Supabase CLI).
--
-- Also add these Redirect URLs in Supabase Authentication → URL configuration:
--   http://localhost:3000/auth/callback
--   http://localhost:3000/auth/confirm
-- Add the same paths for your production origin when you deploy.
--
-- Email links opened on a different device/browser cannot use the PKCE `code`
-- in /auth/callback because the code verifier cookie is not there. To make
-- confirmation and password recovery work everywhere, point the Supabase email
-- templates at /auth/confirm, for example:
--   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard
--   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password
--
-- Google OAuth is already connected. This file does not change that provider.
-- The first admin must be promoted here after that person has signed up once:
--   update public.profiles set role = 'admin' where email = 'you@example.com';
-- Direct SQL and the service role (where auth.uid() is null) can always do this.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Security definer so policies can ask "is the caller an admin?"
-- without recursively applying the profiles policies to this lookup.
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

-- Blocks a user from changing their own role, even with a crafted API request.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'Profile id cannot be changed';
  end if;

  -- No end-user JWT (SQL editor, migrations, service role): allow maintenance.
  -- Anonymous API callers have auth.uid() null too, but have no update grant.
  if auth.uid() is null then
    return new;
  end if;

  if new.email is distinct from old.email
     or new.created_at is distinct from old.created_at then
    raise exception 'Profile email and creation time cannot be changed here';
  end if;

  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Only an admin can change a role';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
before update on public.profiles
for each row execute function public.protect_profile_role();

-- New auth users always start as role "user". Signup metadata cannot set role.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    'user'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

insert into public.profiles (id, email, full_name, avatar_url, role)
select
  id,
  email,
  coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', ''),
  coalesce(raw_user_meta_data ->> 'avatar_url', raw_user_meta_data ->> 'picture'),
  'user'
from auth.users
on conflict (id) do nothing;

drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
on public.profiles
for select
to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
on public.profiles
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles
for insert
to authenticated
with check (id = auth.uid() and role = 'user');

revoke all on public.profiles from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.protect_profile_role() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Report rules are enforced here before the report screens are built.
-- A signed-in user can create a report only as themselves.
-- They can edit or delete it only while it is still open.
-- They cannot change author or status. Admins can moderate any report.

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.reports enable row level security;

drop trigger if exists reports_set_updated_at on public.reports;
create trigger reports_set_updated_at
before update on public.reports
for each row execute function public.set_updated_at();

create or replace function public.protect_report_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    return new;
  end if;

  -- Direct SQL / service role maintenance.
  if auth.uid() is null then
    return new;
  end if;

  if old.author_id is distinct from auth.uid() then
    raise exception 'You can only change your own reports';
  end if;

  if old.status <> 'open' then
    raise exception 'This report can no longer be edited';
  end if;

  if new.author_id is distinct from old.author_id
     or new.status is distinct from old.status
     or new.id is distinct from old.id
     or new.created_at is distinct from old.created_at then
    raise exception 'You cannot change the author, status, or creation time of a report';
  end if;

  return new;
end;
$$;

drop trigger if exists reports_protect_update on public.reports;
create trigger reports_protect_update
before update on public.reports
for each row execute function public.protect_report_update();

drop policy if exists "reports_select_authenticated" on public.reports;
create policy "reports_select_authenticated"
on public.reports
for select
to authenticated
using (true);

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own"
on public.reports
for insert
to authenticated
with check (author_id = auth.uid() and status = 'open');

drop policy if exists "reports_update_own_or_admin" on public.reports;
create policy "reports_update_own_or_admin"
on public.reports
for update
to authenticated
using (author_id = auth.uid() or public.is_admin())
with check (author_id = auth.uid() or public.is_admin());

drop policy if exists "reports_delete_own_open_or_admin" on public.reports;
create policy "reports_delete_own_open_or_admin"
on public.reports
for delete
to authenticated
using (public.is_admin() or (author_id = auth.uid() and status = 'open'));

revoke all on public.reports from anon, authenticated;
grant select, insert, update, delete on public.reports to authenticated;
revoke all on function public.protect_report_update() from public, anon, authenticated;
