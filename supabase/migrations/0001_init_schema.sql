-- 0001_init_schema.sql
-- Initial schema for Open Basket: profiles, receipts, receipt_items, RLS, and receipt-images bucket

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  allergen_preferences text[] not null default '{}',
  nutrient_preferences jsonb not null default '{}'::jsonb,
  open_prices_linked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can delete their own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- Automatically create a profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Receipts
create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  shop_name text,
  shop_osm_id text,
  shop_address text,
  receipt_date date,
  currency text not null default 'EUR',
  total_amount numeric(10, 2),
  image_path text,
  nutri_score text,
  nova_score numeric(3, 2),
  green_score text,
  analysis_snapshot jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists receipts_user_id_created_at_idx
  on public.receipts (user_id, created_at desc);

alter table public.receipts enable row level security;

create policy "Users can view their own receipts"
  on public.receipts for select
  using (auth.uid() = user_id);

create policy "Users can insert their own receipts"
  on public.receipts for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own receipts"
  on public.receipts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own receipts"
  on public.receipts for delete
  using (auth.uid() = user_id);

-- 3. Receipt Items
create table if not exists public.receipt_items (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.receipts (id) on delete cascade,
  name text not null,
  raw_name text,
  quantity numeric(10, 3) not null default 1,
  unit_price numeric(10, 2),
  total_price numeric(10, 2),
  barcode text,
  off_product_id text,
  nutri_score text,
  nova_group smallint,
  green_score text,
  is_produce boolean not null default false,
  produce_category text,
  created_at timestamptz not null default now()
);

create index if not exists receipt_items_receipt_id_idx
  on public.receipt_items (receipt_id);

alter table public.receipt_items enable row level security;

create policy "Users can view items of their own receipts"
  on public.receipt_items for select
  using (
    exists (
      select 1 from public.receipts r
      where r.id = receipt_items.receipt_id
        and r.user_id = auth.uid()
    )
  );

create policy "Users can insert items into their own receipts"
  on public.receipt_items for insert
  with check (
    exists (
      select 1 from public.receipts r
      where r.id = receipt_items.receipt_id
        and r.user_id = auth.uid()
    )
  );

create policy "Users can update items of their own receipts"
  on public.receipt_items for update
  using (
    exists (
      select 1 from public.receipts r
      where r.id = receipt_items.receipt_id
        and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.receipts r
      where r.id = receipt_items.receipt_id
        and r.user_id = auth.uid()
    )
  );

create policy "Users can delete items of their own receipts"
  on public.receipt_items for delete
  using (
    exists (
      select 1 from public.receipts r
      where r.id = receipt_items.receipt_id
        and r.user_id = auth.uid()
    )
  );

-- 4. Storage bucket for receipt images (private, scoped per user folder: <user_id>/<filename>)
insert into storage.buckets (id, name, public)
values ('receipt-images', 'receipt-images', false)
on conflict (id) do nothing;

create policy "Users can upload their own receipt images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'receipt-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can view their own receipt images"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'receipt-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete their own receipt images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'receipt-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
