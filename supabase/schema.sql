-- =============================================================================
-- Ankur Monorepo — Shared Supabase Schema for Farmer, Buyer, and Rider Apps
-- =============================================================================
-- Run this SQL in your Supabase Dashboard -> SQL Editor.
-- It creates:
--   1. `public.profiles` linked to `auth.users` with role-scoped RLS & triggers
--   2. `public.orders`, `public.buyer_orders`, `public.rider_trips`, `public.harvests`
--      with authenticated RLS policies and Realtime publication enabled.
-- =============================================================================

-- 1. Profiles table shared across @krishi/farmer, @krishi/buyer, and @krishi/rider
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('farmer', 'buyer', 'rider')),
  email text not null,
  full_name text not null default '',
  phone text,
  location_area text,
  shop_name text,
  vehicle_info text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists profiles_role_idx on public.profiles (role);

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

create or replace function public.set_profiles_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_profiles_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_role text;
begin
  user_role := coalesce(new.raw_user_meta_data ->> 'role', 'farmer');
  if user_role not in ('farmer', 'buyer', 'rider') then
    user_role := 'farmer';
  end if;

  insert into public.profiles (
    id,
    role,
    email,
    full_name,
    phone,
    location_area,
    shop_name,
    vehicle_info
  )
  values (
    new.id,
    user_role,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'location_area', ''),
    nullif(new.raw_user_meta_data ->> 'shop_name', ''),
    nullif(new.raw_user_meta_data ->> 'vehicle_info', '')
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

-- 2. Core Order Flow Tables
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

-- 3. QR Verification Columns across orders, rider_trips, and buyer_orders
alter table public.orders add column if not exists lot_code text;
alter table public.orders add column if not exists qr_payload text;
alter table public.orders add column if not exists farmer_handed_over_at timestamptz;

alter table public.rider_trips add column if not exists lot_code text;
alter table public.rider_trips add column if not exists qr_payload text;
alter table public.rider_trips add column if not exists rider_qr_verified boolean not null default false;
alter table public.rider_trips add column if not exists rider_qr_verified_at timestamptz;

alter table public.buyer_orders add column if not exists lot_code text;
alter table public.buyer_orders add column if not exists qr_payload text;
alter table public.buyer_orders add column if not exists rider_qr_verified boolean not null default false;
alter table public.buyer_orders add column if not exists buyer_qr_verified boolean not null default false;
alter table public.buyer_orders add column if not exists buyer_qr_verified_at timestamptz;

-- 4. Ratings & Reviews Table (Farmer <-> Rider <-> Buyer/Seller)
create table if not exists public.reviews (
  id text primary key,
  order_id text not null,
  reviewer_role text not null check (reviewer_role in ('farmer', 'buyer', 'rider')),
  reviewer_name text not null,
  target_role text not null check (target_role in ('farmer', 'buyer', 'rider')),
  target_name text not null,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists reviews_target_idx on public.reviews (target_role, target_name);
create index if not exists reviews_order_idx on public.reviews (order_id);

-- Authenticated RLS policies for core order flow
alter table public.orders enable row level security;
alter table public.buyer_orders enable row level security;
alter table public.rider_trips enable row level security;
alter table public.harvests enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "Allow anon all orders" on public.orders;
drop policy if exists "Allow authenticated all orders" on public.orders;
create policy "Allow authenticated all orders"
  on public.orders for all to authenticated using (true) with check (true);

drop policy if exists "Allow anon all buyer_orders" on public.buyer_orders;
drop policy if exists "Allow authenticated all buyer_orders" on public.buyer_orders;
create policy "Allow authenticated all buyer_orders"
  on public.buyer_orders for all to authenticated using (true) with check (true);

drop policy if exists "Allow anon all rider_trips" on public.rider_trips;
drop policy if exists "Allow authenticated all rider_trips" on public.rider_trips;
create policy "Allow authenticated all rider_trips"
  on public.rider_trips for all to authenticated using (true) with check (true);

drop policy if exists "Allow anon all harvests" on public.harvests;
drop policy if exists "Allow authenticated all harvests" on public.harvests;
create policy "Allow authenticated all harvests"
  on public.harvests for all to authenticated using (true) with check (true);

drop policy if exists "Allow authenticated all reviews" on public.reviews;
create policy "Allow authenticated all reviews"
  on public.reviews for all to authenticated using (true) with check (true);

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
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'reviews'
  ) then
    alter publication supabase_realtime add table public.reviews;
  end if;
end $$;
