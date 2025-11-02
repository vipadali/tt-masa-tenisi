-- =========================
-- 0) Slug ve zaman damgaları
-- =========================
-- (İsteğe bağlı ama önerilir) turnuvalara updated_at sütunu
alter table if exists public.tournaments
  add column if not exists updated_at timestamptz null default now();

-- Slug'lar daima küçük harf olsun
alter table public.clubs
  drop constraint if exists clubs_slug_lower_ck;
alter table public.clubs
  add constraint clubs_slug_lower_ck check (slug = lower(slug));

alter table public.tournaments
  drop constraint if exists tournaments_slug_lower_ck;
alter table public.tournaments
  add constraint tournaments_slug_lower_ck check (slug = lower(slug));

-- =========================
-- 1) Zaman damgası trigger'ı
-- =========================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end; $$;

drop trigger if exists trg_clubs_set_updated on public.clubs;
create trigger trg_clubs_set_updated
before update on public.clubs
for each row execute function public.set_updated_at();

drop trigger if exists trg_tournaments_set_updated on public.tournaments;
create trigger trg_tournaments_set_updated
before update on public.tournaments
for each row execute function public.set_updated_at();

-- =========================
-- 2) İndeksler
-- =========================
-- Slug zaten UNIQUE → index var; arama için ad/şehir/yıl vb.
create index if not exists idx_clubs_name on public.clubs using gin (to_tsvector('simple', coalesce(name,'')));
create index if not exists idx_clubs_city on public.clubs (city);

create index if not exists idx_tournaments_year on public.tournaments (year);
create index if not exists idx_tournaments_city on public.tournaments (city);
create index if not exists idx_tournaments_starts_at on public.tournaments (starts_at);
create index if not exists idx_tournaments_status on public.tournaments (status);

-- =========================
-- 3) RLS (okuma serbest, yazma yetkiye bağlı)
-- =========================
alter table public.clubs enable row level security;
alter table public.tournaments enable row level security;

-- ------ CLUBS ------
drop policy if exists clubs_select_all on public.clubs;
drop policy if exists clubs_write_admins on public.clubs;
drop policy if exists clubs_insert_superadmin on public.clubs;

-- Herkes (anon/auth) görebilsin
create policy clubs_select_all
on public.clubs for select
to anon, authenticated
using (true);

-- Sadece SuperAdmin güncelleyip silebilsin VEYA o kulübün ClubAdmin'i
create policy clubs_write_admins
on public.clubs for update using (
  public.is_superadmin(auth.uid())
  or public.has_club_role(auth.uid(), id, 'ClubAdmin')
)
with check (
  public.is_superadmin(auth.uid())
  or public.has_club_role(auth.uid(), id, 'ClubAdmin')
);

create policy clubs_insert_superadmin
on public.clubs for insert
to authenticated
with check ( public.is_superadmin(auth.uid()) );

-- ------ TOURNAMENTS ------
drop policy if exists tournaments_select_all on public.tournaments;
drop policy if exists tournaments_write_admins on public.tournaments;
drop policy if exists tournaments_insert_superadmin on public.tournaments;

-- Herkes görebilsin
create policy tournaments_select_all
on public.tournaments for select
to anon, authenticated
using (true);

-- Güncelle/Sil: SuperAdmin veya o turnuvanın TournamentAdmin'i
create policy tournaments_write_admins
on public.tournaments for update using (
  public.is_superadmin(auth.uid())
  or public.has_tournament_role(auth.uid(), id, 'TournamentAdmin')
)
with check (
  public.is_superadmin(auth.uid())
  or public.has_tournament_role(auth.uid(), id, 'TournamentAdmin')
);

-- Insert yalnız SuperAdmin
create policy tournaments_insert_superadmin
on public.tournaments for insert
to authenticated
with check ( public.is_superadmin(auth.uid()) );
