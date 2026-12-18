-- CampusPulse PostgreSQL Schema Migration
-- Run this in Supabase SQL Editor or via Supabase CLI migrations.

create extension if not exists "pgcrypto";

create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null,
  category text not null check (
    category in (
      'internet',
      'classroom_equipment',
      'electricity',
      'water',
      'cleanliness',
      'safety',
      'crowding',
      'other'
    )
  ),
  location_normalized text not null,
  urgency text not null default 'medium' check (
    urgency in ('low', 'medium', 'high', 'critical')
  ),
  status text not null default 'open' check (
    status in ('open', 'investigating', 'resolved')
  ),
  report_count integer not null default 1 check (report_count >= 0),
  match_explanation text,
  match_score numeric(4, 3),
  possible_duplicate_of uuid references public.incidents(id) on delete set null,
  safety_flagged boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid references public.incidents(id) on delete set null,
  description text not null check (char_length(trim(description)) >= 5),
  category text not null check (
    category in (
      'internet',
      'classroom_equipment',
      'electricity',
      'water',
      'cleanliness',
      'safety',
      'crowding',
      'other'
    )
  ),
  location_text text not null check (char_length(trim(location_text)) >= 2),
  location_normalized text not null,
  urgency text not null default 'medium' check (
    urgency in ('low', 'medium', 'high', 'critical')
  ),
  ai_summary text,
  ai_confidence numeric(4, 3),
  ai_reason text,
  ai_keywords text[] not null default '{}',
  possible_duplicate_search_text text,
  classification_source text not null default 'fallback' check (
    classification_source in ('ai', 'fallback')
  ),
  match_score numeric(4, 3),
  match_explanation text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_incidents_status_urgency_updated
  on public.incidents (status, urgency, updated_at desc);

create index if not exists idx_incidents_category_location
  on public.incidents (category, location_normalized);

create index if not exists idx_reports_incident_id_created
  on public.reports (incident_id, created_at asc);

create index if not exists idx_reports_created_at
  on public.reports (created_at desc);

create or replace function public.set_incidents_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_incidents_updated_at on public.incidents;
create trigger trg_incidents_updated_at
  before update on public.incidents
  for each row
  execute function public.set_incidents_updated_at();

-- Row Level Security
alter table public.incidents enable row level security;
alter table public.reports enable row level security;

-- Public/anon read-only access to incidents (no PII stored); writes go through server-side service_role only.
drop policy if exists "Allow public read incidents" on public.incidents;
create policy "Allow public read incidents"
  on public.incidents
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public read reports" on public.reports;
create policy "Allow public read reports"
  on public.reports
  for select
  to anon, authenticated
  using (true);
