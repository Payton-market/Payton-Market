-- PAYTON MARKET — executar no SQL Editor do Supabase.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'user' check (role in ('user','admin')),
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now()
);

create table if not exists public.ads (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 100),
  description text not null check (char_length(description) between 5 and 3000),
  price numeric(14,2) not null check (price >= 0),
  category text not null,
  province text not null,
  municipality text not null,
  whatsapp text not null,
  phone text,
  photos text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','approved','rejected','removed')),
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  ad_id uuid references public.ads(id) on delete set null,
  seller_id uuid references public.profiles(id) on delete set null,
  reason text not null check (reason in ('suspected_scam','counterfeit','prohibited','misleading_photos','misleading_price','suspicious_seller','duplicate','inappropriate','other')),
  details text check (details is null or char_length(details)<=1500),
  status text not null default 'new' check (status in ('new','reviewing','resolved','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.admin_audit (
  id bigint generated always as identity primary key,
  admin_id uuid references public.profiles(id),
  action text not null,
  target_table text not null,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists ads_status_created_idx on public.ads(status,created_at desc);
create index if not exists ads_category_idx on public.ads(category);
create index if not exists ads_province_idx on public.ads(province);
create index if not exists reports_created_idx on public.reports(created_at desc);
create unique index if not exists reports_one_open_per_user_ad
on public.reports(reporter_id,ad_id)
where ad_id is not null and status in ('new','reviewing');

create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path=public
as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin' and status='active'); $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
  insert into public.profiles(id,display_name) values(new.id, coalesce(new.raw_user_meta_data->>'display_name','Utilizador'));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.audit_admin_change()
returns trigger language plpgsql security definer set search_path=public
as $$
declare
  oldj jsonb; newj jsonb; target text;
begin
  if not public.is_admin() then return coalesce(new,old); end if;
  if tg_op='INSERT' then newj=to_jsonb(new); target=newj->>'id';
  elsif tg_op='UPDATE' then oldj=to_jsonb(old); newj=to_jsonb(new); target=coalesce(newj->>'id',oldj->>'id');
  else oldj=to_jsonb(old); target=oldj->>'id'; end if;
  insert into public.admin_audit(admin_id,action,target_table,target_id,details)
  values(auth.uid(),tg_op,tg_table_name,target,jsonb_build_object('old',oldj,'new',newj));
  return coalesce(new,old);
end;
$$;

drop trigger if exists audit_ads on public.ads;
create trigger audit_ads after insert or update or delete on public.ads for each row execute procedure public.audit_admin_change();
drop trigger if exists audit_reports on public.reports;
create trigger audit_reports after insert or update or delete on public.reports for each row execute procedure public.audit_admin_change();
drop trigger if exists audit_profiles on public.profiles;
create trigger audit_profiles after update on public.profiles for each row execute procedure public.audit_admin_change();

alter table public.profiles enable row level security;
alter table public.ads enable row level security;
alter table public.reports enable row level security;
alter table public.admin_audit enable row level security;

drop policy if exists "profiles read self or admin" on public.profiles;
create policy "profiles read self or admin" on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin());
drop policy if exists "profiles update self basic" on public.profiles;
create policy "profiles update self basic" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid() and role='user' and status='active');
drop policy if exists "admin update profiles" on public.profiles;
create policy "admin update profiles" on public.profiles for update to authenticated using(public.is_admin()) with check(public.is_admin());
drop policy if exists "ads public approved" on public.ads;
create policy "ads public approved" on public.ads for select to anon,authenticated using(status='approved' or seller_id=auth.uid() or public.is_admin());
drop policy if exists "ads insert own" on public.ads;
create policy "ads insert own" on public.ads for insert to authenticated with check(seller_id=auth.uid() and status='pending' and not public.is_admin() or seller_id=auth.uid() and status='pending');
drop policy if exists "ads update own pending" on public.ads;
create policy "ads update own pending" on public.ads for update to authenticated using(seller_id=auth.uid() and status in ('pending','rejected')) with check(seller_id=auth.uid() and status='pending');
drop policy if exists "ads delete own or admin" on public.ads;
create policy "ads delete own or admin" on public.ads for delete to authenticated using(seller_id=auth.uid() or public.is_admin());
drop policy if exists "admin manage ads" on public.ads;
create policy "admin manage ads" on public.ads for all to authenticated using(public.is_admin()) with check(public.is_admin());

drop policy if exists "reports insert own" on public.reports;
create policy "reports insert own" on public.reports for insert to authenticated with check(reporter_id=auth.uid());
drop policy if exists "reports read own or admin" on public.reports;
create policy "reports read own or admin" on public.reports for select to authenticated using(reporter_id=auth.uid() or public.is_admin());
drop policy if exists "admin manage reports" on public.reports;
create policy "admin manage reports" on public.reports for update to authenticated using(public.is_admin()) with check(public.is_admin());

drop policy if exists "admin audit read" on public.admin_audit;
create policy "admin audit read" on public.admin_audit for select to authenticated using(public.is_admin());

-- Storage: bucket público para leitura das fotografias, escrita limitada à pasta do próprio utilizador.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('ad-photos','ad-photos',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
drop policy if exists "ad photos public read" on storage.objects;
create policy "ad photos public read" on storage.objects for select to anon,authenticated using(bucket_id='ad-photos');
drop policy if exists "ad photos upload own folder" on storage.objects;
create policy "ad photos upload own folder" on storage.objects for insert to authenticated with check(bucket_id='ad-photos' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "ad photos delete own folder" on storage.objects;
create policy "ad photos delete own folder" on storage.objects for delete to authenticated using(bucket_id='ad-photos' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));

-- Nota: a chave service_role nunca deve ser usada no browser.

-- PAYTON MARKET 2.2: lojas públicas, favoritos e suporte a crescimento.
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
