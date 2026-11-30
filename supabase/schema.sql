-- Andito Pa ("Moments, not tracking") Supabase Schema
-- Run this in your Supabase Dashboard -> SQL Editor

create table if not exists public.checkins (
  id text primary key,
  by_member text not null check (by_member in ('cora', 'bea', 'joy', 'miguel')),
  place text not null,
  lat double precision,
  lng double precision,
  is_live_gps boolean default false,
  t integer not null,
  kind text not null check (kind in ('video', 'photo', 'voice', 'text')),
  dur integer,
  photo_url text,
  thumb text,
  selfie text,
  caption text,
  audience jsonb not null default '"all"'::jsonb,
  gist text not null,
  mood text not null check (mood in ('content', 'neutral', 'lonely', 'stressed', 'unwell')),
  why text not null,
  engine text,
  reactions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.sos_alerts (
  id text primary key,
  by_member text not null check (by_member in ('cora', 'bea', 'joy', 'miguel')),
  t integer not null,
  place text not null,
  lat double precision,
  lng double precision,
  is_live_gps boolean default false,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.checkins enable row level security;
alter table public.sos_alerts enable row level security;

-- Demo circle policies (adjust for authenticated users in production)
drop policy if exists "Allow circle read checkins" on public.checkins;
create policy "Allow circle read checkins"
  on public.checkins for select
  using (true);

drop policy if exists "Allow circle write checkins" on public.checkins;
create policy "Allow circle write checkins"
  on public.checkins for all
  using (true)
  with check (true);

drop policy if exists "Allow circle read sos" on public.sos_alerts;
create policy "Allow circle read sos"
  on public.sos_alerts for select
  using (true);

drop policy if exists "Allow circle write sos" on public.sos_alerts;
create policy "Allow circle write sos"
  on public.sos_alerts for all
  using (true)
  with check (true);
