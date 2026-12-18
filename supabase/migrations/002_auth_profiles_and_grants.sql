-- Migration 002: Supabase Auth Profiles, Reporter Tracking, and Role Permissions
-- Run this in Supabase SQL Editor after 001_init_campuspulse.sql

-- 1. Track optional authenticated reporter_id on reports (kept private; never exposed publicly)
alter table public.reports
  add column if not exists reporter_id uuid references auth.users(id) on delete set null;

create index if not exists idx_reports_reporter_id
  on public.reports (reporter_id, created_at desc);

-- 2. User profiles table for role separation ('complainer' vs 'admin')
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'complainer' check (role in ('complainer', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can update own full_name only" on public.profiles;
create policy "Users can update own full_name only"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

-- 3. Auto-create complainer profile when a user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'complainer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 4. Table privileges for Supabase PostgREST roles
grant usage on schema public to anon, authenticated;
grant select on public.incidents to anon, authenticated;
grant select on public.reports to anon, authenticated;
grant select, update on public.profiles to authenticated;

-- 5. Allow authenticated admins to update incidents via RLS if using user JWT
drop policy if exists "Admins can update incidents" on public.incidents;
create policy "Admins can update incidents"
  on public.incidents
  for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- To promote a registered user to Admin, run in Supabase SQL Editor:
-- update public.profiles set role = 'admin' where id = '<USER_UUID>';
