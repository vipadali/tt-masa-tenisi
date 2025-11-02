-- ============================================================
-- Club Coaches & Facilities: create + triggers + indexes + RLS
-- ============================================================

-- (Supabase ortamında gen_random_uuid için genelde hazırdır)
create extension if not exists pgcrypto;

-- ================
-- TABLES (CREATE)
-- ================
create table if not exists public.club_coaches (
  id uuid not null default gen_random_uuid(),
  club_id uuid not null,
  full_name text not null,
  gender text null,
  license_level text null,          -- TTF/ITTF seviye (Level 1 / Level 2)
  birth_year integer null,
  phone text null,
  email text null,
  license_no text null,             -- Federasyon lisans no
  experience_years integer null,    -- Yıl tecrübe
  photo_url text null,
  status text not null default 'ACTIVE',
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint club_coaches_pkey primary key (id),
  constraint club_coaches_club_id_fkey foreign key (club_id)
    references public.clubs (id) on delete cascade,
  constraint club_coaches_status_ck check (status in ('ACTIVE','INACTIVE','LEFT'))
);

create table if not exists public.facilities (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  name text not null,
  club_id uuid null,
  city text null,
  district text null,
  address text null,
  phone text null,
  email text null,
  table_count integer null,
  map_url text null,                 -- Google Maps vb.
  photo_url text null,
  status text not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint facilities_status_ck check (status in ('ACTIVE','INACTIVE')),
  constraint facilities_slug_lower_ck check (slug is null or slug = lower(slug)),
  constraint facilities_club_fk foreign key (club_id)
    references public.clubs(id) on delete set null
);

-- ==========================
-- TRIGGERS: updated_at set
-- ==========================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end; $$;

drop trigger if exists trg_coaches_updated on public.club_coaches;
create trigger trg_coaches_updated
before update on public.club_coaches
for each row execute function public.set_updated_at();

drop trigger if exists trg_facilities_updated on public.facilities;
create trigger trg_facilities_updated
before update on public.facilities
for each row execute function public.set_updated_at();

-- =========================================
-- FACILITIES: slug otomatik & benzersiz
-- =========================================
create or replace function public.slugify_facility(p text)
returns text
language sql
as $$
  select
    regexp_replace(
      replace(replace(replace(replace(replace(replace(
        lower(trim(coalesce(p,''))),
        'ı','i'),'ğ','g'),'ş','s'),'ö','o'),'ç','c'),'ü','u'),
      '[^a-z0-9]+','-','g'
    )
$$;

create or replace function public.ensure_facility_slug()
returns trigger
language plpgsql
as $$
declare
  base text;
  candidate text;
  i int := 2;
begin
  if new.slug is null or new.slug = '' then
    base := public.slugify_facility(new.name);
  else
    base := public.slugify_facility(new.slug);
  end if;

  if base is null or base = '' then
    base := gen_random_uuid()::text;
  end if;

  candidate := base;
  while exists (
    select 1 from public.facilities f
    where f.slug = candidate
      and (tg_op = 'INSERT' or f.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid))
  ) loop
    candidate := base || '-' || i::text;
    i := i + 1;
  end loop;

  new.slug := candidate;
  return new;
end; $$;

drop trigger if exists trg_facilities_slug on public.facilities;
create trigger trg_facilities_slug
before insert or update of name, slug on public.facilities
for each row execute function public.ensure_facility_slug();

-- ==============
-- INDEXES
-- ==============
create index if not exists idx_coaches_club     on public.club_coaches (club_id);
create index if not exists idx_coaches_status   on public.club_coaches (status);
create index if not exists idx_coaches_name_fts on public.club_coaches using gin (to_tsvector('simple', coalesce(full_name,'')));

create index if not exists idx_facilities_club     on public.facilities (club_id);
create index if not exists idx_facilities_city     on public.facilities (city);
create index if not exists idx_facilities_status   on public.facilities (status);
create index if not exists idx_facilities_name_fts on public.facilities using gin (to_tsvector('simple', coalesce(name,'')));

-- =========
-- RLS
-- =========
alter table public.club_coaches enable row level security;
alter table public.facilities  enable row level security;

-- ---- CLUB_COACHES POLICIES ----
drop policy if exists coaches_select on public.club_coaches;
drop policy if exists coaches_write  on public.club_coaches;

create policy coaches_select
on public.club_coaches for select
to authenticated
using (
  public.is_superadmin(auth.uid())
  or public.has_club_role(auth.uid(), club_id, 'ClubAdmin')
);

create policy coaches_write
on public.club_coaches for all
to authenticated
using (
  public.is_superadmin(auth.uid())
  or public.has_club_role(auth.uid(), club_id, 'ClubAdmin')
)
with check (
  public.is_superadmin(auth.uid())
  or public.has_club_role(auth.uid(), club_id, 'ClubAdmin')
);

-- ---- FACILITIES POLICIES ----
drop policy if exists facilities_select_public on public.facilities;
drop policy if exists facilities_write         on public.facilities;

-- Listeleme herkese açık (anon + authenticated)
create policy facilities_select_public
on public.facilities for select
to anon, authenticated
using (true);

-- Yazma: SuperAdmin veya ilgili kulübün ClubAdmin'i
create policy facilities_write
on public.facilities for all
to authenticated
using (
  public.is_superadmin(auth.uid())
  or (club_id is not null and public.has_club_role(auth.uid(), club_id, 'ClubAdmin'))
)
with check (
  public.is_superadmin(auth.uid())
  or (club_id is not null and public.has_club_role(auth.uid(), club_id, 'ClubAdmin'))
);
