-- Ankur (Farm2Shop AI) - Basic Supabase Schema (No Auth MVP)
-- Run this in the Supabase SQL Editor to initialize tables for the core order flow.

create table if not exists public.orders (
  id text primary key,
  product_id text not null check (product_id in ('potato', 'tomato', 'onion', 'eggplant')),
  crop text not null,
  crop_bn text not null,
  kg integer not null,
  payout integer not null,
  time text not null,
  time_bn text not null,
  shop text not null,
  shop_bn text not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.buyer_orders (
  id text primary key,
  code text not null,
  title text not null,
  title_bn text not null,
  kg integer not null,
  total integer not null,
  slot text not null,
  slot_bn text not null,
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled')),
  stage text not null default 'preparing' check (stage in ('on_the_way', 'preparing', 'scheduled', 'delivered', 'cancelled')),
  farmer_name text not null,
  farmer_name_bn text not null,
  eta_mins integer not null default 30,
  product_id text not null check (product_id in ('potato', 'tomato', 'onion', 'eggplant')),
  created_at timestamptz not null default now()
);

create table if not exists public.rider_trips (
  id text primary key,
  code text not null,
  crop text not null,
  crop_bn text not null,
  kg integer not null,
  crates integer not null,
  fee integer not null,
  distance_km numeric(5, 1) not null,
  eta_mins integer not null,
  farmer_name text not null,
  farmer_name_bn text not null,
  farmer_place text not null,
  farmer_place_bn text not null,
  buyer_name text not null,
  buyer_name_bn text not null,
  buyer_place text not null,
  buyer_place_bn text not null,
  pickup_time text not null,
  pickup_time_bn text not null,
  stage text not null default 'assigned' check (stage in ('assigned', 'picked_up', 'in_transit', 'delivered')),
  product_id text not null check (product_id in ('potato', 'tomato', 'onion', 'eggplant')),
  created_at timestamptz not null default now()
);

create table if not exists public.harvests (
  id text primary key,
  product_id text not null default 'tomato' check (product_id in ('potato', 'tomato', 'onion', 'eggplant')),
  crop text not null,
  crop_bn text not null,
  kg integer not null,
  price_per_kg integer not null,
  farmer_name text not null default '',
  farmer_name_bn text not null default '',
  created_at timestamptz not null default now()
);

alter table public.harvests add column if not exists product_id text not null default 'tomato';
alter table public.harvests add column if not exists farmer_name text not null default '';
alter table public.harvests add column if not exists farmer_name_bn text not null default '';

create table if not exists public.profiles (
  id text primary key,
  role text not null check (role in ('farmer', 'buyer', 'rider')),
  name text not null,
  phone text not null default '',
  shop_name text not null default '',
  vehicle text not null default '',
  location text not null default '',
  created_at timestamptz not null default now()
);

-- Open RLS policies for non-auth MVP (replace with user-scoped policies when auth is added)
alter table public.orders enable row level security;
alter table public.buyer_orders enable row level security;
alter table public.rider_trips enable row level security;
alter table public.harvests enable row level security;
alter table public.profiles enable row level security;

drop policy if exists "Allow anon all orders" on public.orders;
create policy "Allow anon all orders" on public.orders for all using (true) with check (true);

drop policy if exists "Allow anon all buyer_orders" on public.buyer_orders;
create policy "Allow anon all buyer_orders" on public.buyer_orders for all using (true) with check (true);

drop policy if exists "Allow anon all rider_trips" on public.rider_trips;
create policy "Allow anon all rider_trips" on public.rider_trips for all using (true) with check (true);

drop policy if exists "Allow anon all harvests" on public.harvests;
create policy "Allow anon all harvests" on public.harvests for all using (true) with check (true);

drop policy if exists "Allow anon all profiles" on public.profiles;
create policy "Allow anon all profiles" on public.profiles for all using (true) with check (true);

-- Enable Supabase Realtime for live cross-app order updates
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'buyer_orders'
  ) then
    alter publication supabase_realtime add table public.buyer_orders;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'rider_trips'
  ) then
    alter publication supabase_realtime add table public.rider_trips;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'harvests'
  ) then
    alter publication supabase_realtime add table public.harvests;
  end if;
end $$;
