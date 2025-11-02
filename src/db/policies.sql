-- RLS AÇ/KAPAT ve POLİCY’LER (drop-then-create)

-- Tablo: user_system_roles
alter table user_system_roles enable row level security;

drop policy if exists usr_sys_select_self on user_system_roles;
drop policy if exists usr_sys_manage_by_superadmin on user_system_roles;

create policy usr_sys_select_self
on user_system_roles for select
to authenticated
using ( auth.uid() = user_id or public.is_superadmin(auth.uid()) );

create policy usr_sys_manage_by_superadmin
on user_system_roles for all
to authenticated
using ( public.is_superadmin(auth.uid()) )
with check ( public.is_superadmin(auth.uid()) );

-- Tablo: user_club_roles
alter table user_club_roles enable row level security;

drop policy if exists ucr_select_self on user_club_roles;
drop policy if exists ucr_manage_by_clubadmin_or_superadmin on user_club_roles;

create policy ucr_select_self
on user_club_roles for select
to authenticated
using ( auth.uid() = user_id
        or public.is_superadmin(auth.uid())
        -- ClubAdmin olanlar kendi kulübünün atamalarını görebilir
        or public.has_club_role(auth.uid(), club_id, 'ClubAdmin')
      );

create policy ucr_manage_by_clubadmin_or_superadmin
on user_club_roles for all
to authenticated
using (
  public.is_superadmin(auth.uid())
  or public.has_club_role(auth.uid(), club_id, 'ClubAdmin')
)
with check (
  public.is_superadmin(auth.uid())
  or public.has_club_role(auth.uid(), club_id, 'ClubAdmin')
);

-- Tablo: user_tournament_roles
alter table user_tournament_roles enable row level security;

drop policy if exists utr_select_self on user_tournament_roles;
drop policy if exists utr_manage_by_tournamentadmin_or_superadmin on user_tournament_roles;

create policy utr_select_self
on user_tournament_roles for select
to authenticated
using ( auth.uid() = user_id
        or public.is_superadmin(auth.uid())
        or public.has_tournament_role(auth.uid(), tournament_id, 'TournamentAdmin')
      );

create policy utr_manage_by_tournamentadmin_or_superadmin
on user_tournament_roles for all
to authenticated
using (
  public.is_superadmin(auth.uid())
  or public.has_tournament_role(auth.uid(), tournament_id, 'TournamentAdmin')
)
with check (
  public.is_superadmin(auth.uid())
  or public.has_tournament_role(auth.uid(), tournament_id, 'TournamentAdmin')
);
