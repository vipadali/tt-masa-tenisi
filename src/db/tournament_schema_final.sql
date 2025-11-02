-- =========================================
-- 🏓 TTMasaTT | Turnuva Şeması (Final Sürüm)
-- Tam Entegre (compute → rules, fold_tr düzeltildi)
-- =========================================

-- 0) UZANTILAR
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;
create extension if not exists unaccent;

-- =========================================
-- 1) TEMİZ BAŞLANGIÇ
-- =========================================
drop view  if exists public.v_tournament_summary             cascade;
drop view  if exists public.v_tournament_actual_participants cascade;

drop function if exists public.upsert_prelist_players        cascade;
drop function if exists public.fn_match_compute_winner       cascade;
drop function if exists public.fn_match_status_rules         cascade;
drop function if exists public.fn_match_players_guard        cascade;
drop function if exists public.fn_players_set_fold_key       cascade;
drop function if exists public.fn_fold_tr                    cascade;
drop function if exists public.fn_touch_updated_at           cascade;

drop table if exists public.tournament_rankings cascade;
drop table if exists public.tournament_matches  cascade;
drop table if exists public.tournament_players  cascade;
drop table if exists public.tournaments         cascade;

drop type  if exists public.t_player_source     cascade;
drop type  if exists public.t_player_status     cascade;
drop type  if exists public.t_match_status      cascade;
drop type  if exists public.t_stage             cascade;
drop type  if exists public.tournament_type     cascade;
drop type  if exists public.tournament_status   cascade;

-- =========================================
-- 2) ENUM TİPLER
-- =========================================
create type public.t_player_source   as enum ('PRELIST','MATCH','MANUAL');
create type public.t_player_status   as enum ('REGISTERED','WITHDRAWN');
create type public.t_match_status    as enum ('SCHEDULED','IN_PROGRESS','COMPLETED','WALKOVER','CANCELLED');
create type public.t_stage           as enum ('GROUP','KNOCKOUT','PLAYOFF','FINAL');

create type public.tournament_type   as enum ('resmi','ozel');
create type public.tournament_status as enum ('draft','published','completed');

-- =========================================
-- 3) ORTAK FONKSİYONLAR
-- =========================================

-- updated_at otomatik güncelle
create or replace function public.fn_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- güvenli Türkçe-duyarsız arama anahtarı
create or replace function public.fn_fold_tr(txt text)
returns text language sql immutable as $$
  select regexp_replace(lower(unaccent(coalesce($1,''))), '\s+', ' ', 'g')::text;
$$;

-- fold_key tetikleyicisi
create or replace function public.fn_players_set_fold_key()
returns trigger language plpgsql as $$
begin
  new.fold_key := public.fn_fold_tr(trim(coalesce(new.full_name,'') || ' ' || coalesce(new.club_name,'')));
  return new;
end $$;

-- maç oyuncusu doğrulama
create or replace function public.fn_match_players_guard()
returns trigger language plpgsql as $$
declare
  l_tour uuid;
  r_tour uuid;
begin
  if new.left_player_id is not null then
    select tournament_id into l_tour from public.tournament_players where id = new.left_player_id;
    if l_tour is distinct from new.tournament_id then
      raise exception 'left_player_id farklı turnuvaya ait';
    end if;
  end if;

  if new.right_player_id is not null then
    select tournament_id into r_tour from public.tournament_players where id = new.right_player_id;
    if r_tour is distinct from new.tournament_id then
      raise exception 'right_player_id farklı turnuvaya ait';
    end if;
  end if;

  if new.winner_player_id is not null and new.winner_player_id not in (new.left_player_id, new.right_player_id) then
    raise exception 'winner_player_id maçtaki oyunculardan biri olmalı';
  end if;

  return new;
end $$;

-- maç kuralları
create or replace function public.fn_match_status_rules()
returns trigger language plpgsql as $$
begin
  if new.status = 'COMPLETED'::public.t_match_status and new.winner_player_id is null then
    raise exception 'COMPLETED maçta winner_player_id zorunlu';
  end if;
  return new;
end $$;

-- winner + score_str hesapla
create or replace function public.fn_match_compute_winner()
returns trigger language plpgsql as $$
declare
  l_sets int := 0;
  r_sets int := 0;
  g jsonb;
  l int;
  r int;
  set_lines text := '';
begin
  if new.games is not null then
    for g in select * from jsonb_array_elements(new.games) loop
      l := coalesce((g->>'left')::int, 0);
      r := coalesce((g->>'right')::int, 0);
      if l > r then l_sets := l_sets + 1; else r_sets := r_sets + 1; end if;
      if set_lines <> '' then set_lines := set_lines || ', '; end if;
      set_lines := set_lines || (l::text || '–' || r::text);
    end loop;

    if l_sets > r_sets then
      new.winner_player_id := new.left_player_id;
    elsif r_sets > l_sets then
      new.winner_player_id := new.right_player_id;
    end if;

    new.score_str := (l_sets::text || '–' || r_sets::text)
                   || case when set_lines <> '' then ' ('||set_lines||')' else '' end;

    new.status := 'COMPLETED'::public.t_match_status;
    new.finished_at := coalesce(new.finished_at, now());
  end if;
  return new;
end $$;

-- =========================================
-- 4) TABLOLAR
-- =========================================

-- turnuvalar
create table public.tournaments (
  id         uuid primary key default gen_random_uuid(),
  slug       text unique,
  name       text not null,
  city       text,
  venue      text,
  type       public.tournament_type not null default 'ozel',
  status     public.tournament_status not null default 'draft',
  starts_at  timestamptz,
  ends_at    timestamptz,
  poster_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_tournaments_touch
before update on public.tournaments
for each row execute function public.fn_touch_updated_at();

-- oyuncular
create table public.tournament_players (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  full_name     text not null,
  gender        text null check (gender in ('M','F')),
  birth_year    integer null check (birth_year between 1900 and extract(year from now())::int),
  club_name     text null,
  source        public.t_player_source not null default 'PRELIST',
  status        public.t_player_status not null default 'REGISTERED',
  notes         text null,
  fold_key      text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint uq_players_name_year unique (tournament_id, full_name, birth_year)
);
create trigger trg_players_set_fold
before insert or update of full_name, club_name
on public.tournament_players
for each row execute function public.fn_players_set_fold_key();
create trigger trg_players_touch
before update on public.tournament_players
for each row execute function public.fn_touch_updated_at();

-- maçlar
create table public.tournament_matches (
  id               uuid primary key default gen_random_uuid(),
  tournament_id    uuid not null references public.tournaments(id) on delete cascade,
  stage            public.t_stage not null default 'GROUP',
  round_no         integer null,
  group_name       text null,
  match_no         integer null,
  left_player_id   uuid null references public.tournament_players(id) on delete set null,
  right_player_id  uuid null references public.tournament_players(id) on delete set null,
  table_no         integer null,
  scheduled_at     timestamptz null,
  started_at       timestamptz null,
  finished_at      timestamptz null,
  status           public.t_match_status not null default 'COMPLETED',
  winner_player_id uuid null references public.tournament_players(id) on delete set null,
  score_str        text null,
  games            jsonb null,
  notes            text null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint ck_players_diff check (left_player_id is null or right_player_id is null or left_player_id <> right_player_id)
);

-- 🧩 Tetikleyiciler (sıralı)
create trigger trg_match_10_players_guard
before insert or update on public.tournament_matches
for each row execute function public.fn_match_players_guard();

create trigger trg_match_20_compute
before insert or update of games on public.tournament_matches
for each row execute function public.fn_match_compute_winner();

create trigger trg_match_30_status_rules
before insert or update on public.tournament_matches
for each row execute function public.fn_match_status_rules();

create trigger trg_matches_touch
before update on public.tournament_matches
for each row execute function public.fn_touch_updated_at();

-- sıralamalar
create table public.tournament_rankings (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  player_id     uuid not null references public.tournament_players(id) on delete cascade,
  final_rank    integer not null check (final_rank >= 1),
  stage_reached text null check (stage_reached in ('CHAMPION','FINAL','SEMIFINAL','QUARTER','ROUND16','GROUP','OTHER')),
  points_awarded integer null,
  verified      boolean not null default false,
  comment       text null,
  created_by    uuid null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint uq_rank_player unique (tournament_id, player_id)
);
create trigger trg_rank_touch
before update on public.tournament_rankings
for each row execute function public.fn_touch_updated_at();

-- =========================================
-- 5) GÖRÜNÜMLER
-- =========================================
create or replace view public.v_tournament_actual_participants as
select distinct
  p.tournament_id,
  p.id as player_id,
  p.full_name,
  p.gender,
  p.birth_year,
  p.club_name
from public.tournament_players p
join public.tournament_matches m
  on m.tournament_id = p.tournament_id
 and (m.left_player_id = p.id or m.right_player_id = p.id);

create or replace view public.v_tournament_summary as
select
  t.id, t.name, t.city, t.status, t.starts_at, t.ends_at,
  (select count(*) from public.tournament_players  p where p.tournament_id = t.id) as player_count,
  (select count(*) from public.tournament_matches m where m.tournament_id = t.id) as match_count,
  (select count(*) from public.tournament_rankings r where r.tournament_id = t.id) as ranking_count
from public.tournaments t;

-- =========================================
-- 6) TOPLU ÖN KAYIT UPSERT
-- =========================================
create or replace function public.upsert_prelist_players(
  p_tournament uuid,
  p_rows jsonb
) returns int
security definer
set search_path = public
language plpgsql as $$
declare
  r jsonb;
  cnt int := 0;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    return 0;
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into public.tournament_players as tp
      (tournament_id, full_name, gender, birth_year, club_name, source, status, notes)
    values
      (p_tournament,
       trim(coalesce(r->>'full_name','')),
       case upper(coalesce(r->>'gender','')) when 'M' then 'M' when 'F' then 'F' else null end,
       nullif(r->>'birth_year','')::int,
       nullif(trim(coalesce(r->>'club_name','')), ''),
       'PRELIST','REGISTERED',
       nullif(trim(coalesce(r->>'notes','')), ''))
    on conflict (tournament_id, full_name, birth_year) do update
      set gender=excluded.gender,
          club_name=excluded.club_name,
          notes=excluded.notes,
          updated_at=now();
    cnt := cnt + 1;
  end loop;
  return cnt;
end$$;

-- =========================================
-- ✅ BİTTİ — 2025-10 FINAL REV.
-- =========================================
