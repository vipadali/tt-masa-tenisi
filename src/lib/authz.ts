//src\lib\authz.ts
import { redirect } from "next/navigation";

import { createRSCClient } from "@/lib/supabase/server";

/** Oturum + user id al */
export async function getUserOrRedirect() {
  const supabase = await createRSCClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=/panel");
  return { supabase, user: data.user };
}

/** SQL helper'larını kullan: is_superadmin/has_club_role/has_tournament_role */
export async function isSuperAdmin(userId: string) {
  const { supabase } = await getUserOrRedirect();
  const { data, error } = await supabase.rpc("is_superadmin", { p_user: userId });
  if (error) return false;
  return Boolean(data);
}

export async function assertSuperAdmin(userId: string) {
  if (!(await isSuperAdmin(userId))) redirect("/?error=forbidden");
}

export async function hasClubAdmin(userId: string, clubId: string) {
  const { supabase } = await getUserOrRedirect();
  const { data } = await supabase.rpc("has_club_role", { p_user: userId, p_club: clubId, p_role_key: "ClubAdmin" });
  return Boolean(data);
}

export async function hasTournamentAdmin(userId: string, tournamentId: string) {
  const { supabase } = await getUserOrRedirect();
  const { data } = await supabase.rpc("has_tournament_role", { p_user: userId, p_tournament: tournamentId, p_role_key: "TournamentAdmin" });
  return Boolean(data);
}
// ──────────────────────────────────────────────────────────────
// SuperAdmin baypaslı yardımcılar (kulüp & turnuva)
// ──────────────────────────────────────────────────────────────
export async function hasClubAdminOrSuper(userId: string, clubId: string) {
  if (await isSuperAdmin(userId)) return true;
  return await hasClubAdmin(userId, clubId);
}

export async function hasTournamentAdminOrSuper(userId: string, tournamentId: string) {
  if (await isSuperAdmin(userId)) return true;
  return await hasTournamentAdmin(userId, tournamentId);
}

export async function assertClubAdminOrSuper(userId: string, clubId: string) {
  if (!(await hasClubAdminOrSuper(userId, clubId))) redirect("/?error=forbidden");
}

export async function assertTournamentAdminOrSuper(userId: string, tournamentId: string) {
  if (!(await hasTournamentAdminOrSuper(userId, tournamentId))) redirect("/?error=forbidden");
}
