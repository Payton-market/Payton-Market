-- PAYTON MARKET 2.2 migration: run this on an existing 2.1 Supabase project.
-- Creates public seller stores and per-user favorites with RLS.
-- PAYTON MARKET 2.2: -- PAYTON MARKET 2.2 migration: run this on an existing 2.1 Supabase project.
 lojas públicas, favoritos e suporte a crescimento.
create table if not exists public.shops (
  seller_id uuid primary key references public.profiles(id) on delete cascade,
  shop_name text not null check (char_length(shop_name) between 2 and 80),
  description text not null default '' check (char_length(description)<=800),
  province text not null default 'Luanda',
  whatsapp text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  ad_id uuid not null references public.ads(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,ad_id)
);

create index if not exists favorites_ad_idx on public.favorites(ad_id);
alter table public.shops enable row level security;
alter table public.favorites enable row level security;

drop policy if exists "shops public read" on public.shops;
create policy "shops public read" on public.shops for select to anon,authenticated using(true);
drop policy if exists "shops owner insert" on public.shops;
create policy "shops owner insert" on public.shops for insert to authenticated with check(seller_id=auth.uid());
drop policy if exists "shops owner update" on public.shops;
create policy "shops owner update" on public.shops for update to authenticated using(seller_id=auth.uid() or public.is_admin()) with check(seller_id=auth.uid() or public.is_admin());
drop policy if exists "shops owner delete" on public.shops;
create policy "shops owner delete" on public.shops for delete to authenticated using(seller_id=auth.uid() or public.is_admin());

drop policy if exists "favorites read own" on public.favorites;
create policy "favorites read own" on public.favorites for select to authenticated using(user_id=auth.uid());
drop policy if exists "favorites insert own" on public.favorites;
create policy "favorites insert own" on public.favorites for insert to authenticated with check(user_id=auth.uid());
drop policy if exists "favorites delete own" on public.favorites;
create policy "favorites delete own" on public.favorites for delete to authenticated using(user_id=auth.uid());
