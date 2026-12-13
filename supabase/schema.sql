-- =============================================================================
-- Ankur Monorepo — Shared Supabase Schema for Farmer, Buyer, and Rider Apps
-- =============================================================================
-- Run this SQL in your Supabase Dashboard -> SQL Editor.
-- It creates the shared `public.profiles` table with role-based access control
-- and an automatic trigger to create a profile row on user sign-up.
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

-- 2. Enable Row Level Security (RLS)
alter table public.profiles enable row level security;

-- Users can read their own profile
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

-- Users can insert their own profile
drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

-- Users can update their own profile (without switching roles)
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

-- 3. Keep updated_at current on profile updates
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

-- 4. Automatically create a profile row when a new auth user signs up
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
