-- Nexora Phase 3: Recent Activity & Favourite Modules tables and RLS policies
-- Run this script in your Supabase Dashboard -> SQL Editor.

-- 1. Module Activity table (records successful authenticated module launches)
create table if not exists public.module_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  module_id text not null,
  module_name text not null,
  accessed_at timestamptz not null default timezone('utc', now()),
  constraint module_activity_module_id_nonempty check (char_length(trim(module_id)) > 0),
  constraint module_activity_module_name_nonempty check (char_length(trim(module_name)) > 0)
);

create index if not exists idx_module_activity_user_accessed_at
  on public.module_activity (user_id, accessed_at desc);

alter table public.module_activity enable row level security;

drop policy if exists "Users can view their own module activity" on public.module_activity;
create policy "Users can view their own module activity"
  on public.module_activity
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own module activity" on public.module_activity;
create policy "Users can insert their own module activity"
  on public.module_activity
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own module activity" on public.module_activity;
create policy "Users can delete their own module activity"
  on public.module_activity
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 2. Favourite Modules table (saved user favourites with uniqueness per user/module)
create table if not exists public.favorite_modules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  module_id text not null,
  module_name text not null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint favorite_modules_module_id_nonempty check (char_length(trim(module_id)) > 0),
  constraint favorite_modules_module_name_nonempty check (char_length(trim(module_name)) > 0),
  constraint favorite_modules_user_module_unique unique (user_id, module_id)
);

create index if not exists idx_favorite_modules_user_created_at
  on public.favorite_modules (user_id, created_at desc);

alter table public.favorite_modules enable row level security;

drop policy if exists "Users can view their own favorite modules" on public.favorite_modules;
create policy "Users can view their own favorite modules"
  on public.favorite_modules
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own favorite modules" on public.favorite_modules;
create policy "Users can insert their own favorite modules"
  on public.favorite_modules
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own favorite modules" on public.favorite_modules;
create policy "Users can delete their own favorite modules"
  on public.favorite_modules
  for delete
  to authenticated
  using (auth.uid() = user_id);
