-- Andito Pa ("Moments, not tracking") Supabase Schema
-- Run via `npm run seed` or in Supabase Dashboard -> SQL Editor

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

create table if not exists public.member_status (
  id text primary key check (id in ('cora', 'bea', 'joy', 'miguel')),
  last_contact_days integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.alert_dismissals (
  viewer_id text not null check (viewer_id in ('cora', 'bea', 'joy', 'miguel')),
  target_member_id text not null check (target_member_id in ('cora', 'bea', 'joy', 'miguel')),
  created_at timestamptz not null default now(),
  primary key (viewer_id, target_member_id)
);

create table if not exists public.day_summaries (
  viewer_id text not null check (viewer_id in ('cora', 'bea', 'joy', 'miguel')),
  member_id text not null check (member_id in ('cora', 'bea', 'joy', 'miguel')),
  summary text not null,
  updated_at timestamptz not null default now(),
  primary key (viewer_id, member_id)
);

create table if not exists public.messages (
  id text primary key,
  from_member text not null check (from_member in ('cora', 'bea', 'joy', 'miguel')),
  to_thread text not null check (to_thread in ('family', 'cora', 'bea', 'joy', 'miguel')),
  t integer not null,
  kind text not null check (kind in ('text', 'voice', 'sticker', 'gif')),
  text text,
  audio_url text,
  dur integer,
  sticker_id text,
  gif_url text,
  gif_label text,
  created_at timestamptz not null default now()
);

create index if not exists idx_checkins_t on public.checkins(t asc);
create index if not exists idx_sos_alerts_active on public.sos_alerts(active) where active = true;

-- Enable Row Level Security
alter table public.checkins enable row level security;
alter table public.sos_alerts enable row level security;
alter table public.member_status enable row level security;
alter table public.alert_dismissals enable row level security;
alter table public.day_summaries enable row level security;
alter table public.messages enable row level security;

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

drop policy if exists "Allow circle all member_status" on public.member_status;
create policy "Allow circle all member_status"
  on public.member_status for all
  using (true)
  with check (true);

drop policy if exists "Allow circle all alert_dismissals" on public.alert_dismissals;
create policy "Allow circle all alert_dismissals"
  on public.alert_dismissals for all
  using (true)
  with check (true);

drop policy if exists "Allow circle all day_summaries" on public.day_summaries;
create policy "Allow circle all day_summaries"
  on public.day_summaries for all
  using (true)
  with check (true);

drop policy if exists "Allow circle all messages" on public.messages;
create policy "Allow circle all messages"
  on public.messages for all
  using (true)
  with check (true);

-- Enable Supabase Realtime
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'checkins',
    'sos_alerts',
    'member_status',
    'alert_dismissals',
    'day_summaries'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
