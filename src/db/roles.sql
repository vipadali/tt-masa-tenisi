-- =========================================
-- EFFECTIVE ROLE HELPERS (security definer)
-- =========================================

-- Temizlik
drop function if exists public.is_superadmin(uuid) cascade;
drop function if exists public.has_system_role(uuid, text) cascade;
drop function if exists public.has_club_role(uuid, uuid, text) cascade;
drop function if exists public.has_tournament_role(uuid, uuid, text) cascade;

-- 1) Sistem rolleri
create function public.has_system_role(p_user uuid, p_role_key text)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from user_system_roles usr
    where usr.user_id = p_user
      and usr.role_key = p_role_key
  );
$$;

create function public.is_superadmin(p_user uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.has_system_role(p_user, 'SuperAdmin');
$$;

-- 2) Klüp rolleri (SuperAdmin => true)
create function public.has_club_role(p_user uuid, p_club uuid, p_role_key text)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select
    case
      when public.is_superadmin(p_user) then true
      else exists (
        select 1
        from user_club_roles ucr
        where ucr.user_id = p_user
          and ucr.club_id = p_club
          and ucr.role_key = p_role_key
      )
    end;
$$;

-- 3) Turnuva rolleri (SuperAdmin => true)
create function public.has_tournament_role(p_user uuid, p_tournament uuid, p_role_key text)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select
    case
      when public.is_superadmin(p_user) then true
      else exists (
        select 1
        from user_tournament_roles utr
        where utr.user_id = p_user
          and utr.tournament_id = p_tournament
          and utr.role_key = p_role_key
      )
    end;
$$;

-- =========================================
-- INDEX ÖNERİLERİ (FK sorgularını hızlandırır)
-- =========================================
create index if not exists idx_user_system_roles_user on user_system_roles (user_id);
create index if not exists idx_user_system_roles_role on user_system_roles (role_key);

create index if not exists idx_user_club_roles_user on user_club_roles (user_id);
create index if not exists idx_user_club_roles_club on user_club_roles (club_id);
create index if not exists idx_user_club_roles_role on user_club_roles (role_key);

create index if not exists idx_user_tournament_roles_user on user_tournament_roles (user_id);
create index if not exists idx_user_tournament_roles_tour on user_tournament_roles (tournament_id);
create index if not exists idx_user_tournament_roles_role on user_tournament_roles (role_key);
