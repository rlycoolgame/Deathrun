-- Deathrun Supabase Setup SQL
-- Run this entire script in your Supabase project's SQL Editor.

create table if not exists public.rooms (
  id text primary key,
  code text unique not null,
  name text not null,
  host_id text not null,
  host_name text not null,
  is_public boolean not null default true,
  max_players integer not null default 8 check (max_players between 2 and 12),
  player_count integer not null default 1 check (player_count >= 0),
  map_id text not null default 'random',
  rounds_total integer not null default 5 check (rounds_total between 1 and 15),
  status text not null default 'waiting' check (status in ('waiting', 'playing')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Fast lookups for the public server browser and private room code entry
create index if not exists idx_rooms_public_updated
  on public.rooms (is_public, updated_at desc);

create index if not exists idx_rooms_code
  on public.rooms (code);

-- Grant table privileges to anonymous and authenticated Supabase API clients
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.rooms to anon, authenticated;

-- Enable Row Level Security (RLS)
alter table public.rooms enable row level security;

-- Drop existing policies if re-running the script
drop policy if exists "Anyone can read rooms" on public.rooms;
drop policy if exists "Anyone can create rooms" on public.rooms;
drop policy if exists "Anyone can update rooms" on public.rooms;
drop policy if exists "Anyone can delete rooms" on public.rooms;

-- Allow anonymous clients (using the publishable/anon key) to browse, create, update, and clean up rooms
create policy "Anyone can read rooms"
  on public.rooms for select
  to anon, authenticated
  using (true);

create policy "Anyone can create rooms"
  on public.rooms for insert
  to anon, authenticated
  with check (
    char_length(name) between 1 and 32
    and char_length(code) between 4 and 5
  );

create policy "Anyone can update rooms"
  on public.rooms for update
  to anon, authenticated
  using (true)
  with check (true);

create policy "Anyone can delete rooms"
  on public.rooms for delete
  to anon, authenticated
  using (true);

-- Optional helper function to prune stale rooms older than 45 seconds
create or replace function public.cleanup_stale_rooms()
returns void
language sql
security definer
as $$
  delete from public.rooms
  where updated_at < now() - interval '45 seconds'
     or player_count <= 0;
$$;

grant execute on function public.cleanup_stale_rooms() to anon, authenticated;
