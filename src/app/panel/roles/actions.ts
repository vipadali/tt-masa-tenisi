"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getUserOrRedirect, assertSuperAdmin } from "@/lib/authz";
import { toUUID, toStr } from "@/lib/normalizer";
import { createActionClient } from "@/lib/supabase/server";

const isNext = (e: unknown) => !!(e && typeof e === "object" && "digest" in (e as any));

async function ensureSA() {
  const { user } = await getUserOrRedirect();
  await assertSuperAdmin(user.id);
  return { user };
}

/** SYSTEM: SuperAdmin ver/al */
export async function grantSystemRole(fd: FormData) {
  try {
    await ensureSA();
    const supabase = await createActionClient();
    const user_id = toUUID(fd.get("user_id"));
    const role_key = toStr(fd.get("role_key")) ?? "";
    if (!user_id || !role_key) redirect(`/panel/roles?error=missing_params`);

    const { error } = await supabase.from("user_system_roles").insert({ user_id, role_key });
    if (error) redirect(`/panel/roles?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/roles");
    redirect(`/panel/roles?ok=system_granted&user=${user_id}`);
  } catch (e: any) {
    if (isNext(e)) throw e;
    redirect(`/panel/roles?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

export async function revokeSystemRole(fd: FormData) {
  try {
    await ensureSA();
    const supabase = await createActionClient();
    const user_id = toUUID(fd.get("user_id"));
    const role_key = toStr(fd.get("role_key")) ?? "";
    if (!user_id || !role_key) redirect(`/panel/roles?error=missing_params`);

    const { error } = await supabase.from("user_system_roles").delete().eq("user_id", user_id).eq("role_key", role_key);
    if (error) redirect(`/panel/roles?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/roles");
    redirect(`/panel/roles?ok=system_revoked&user=${user_id}`);
  } catch (e: any) {
    if (isNext(e)) throw e;
    redirect(`/panel/roles?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

/** CLUB: ClubAdmin ver/al */
export async function grantClubRole(fd: FormData) {
  try {
    await ensureSA();
    const supabase = await createActionClient();
    const user_id = toUUID(fd.get("user_id"));
    const club_id = toUUID(fd.get("club_id"));
    const role_key = toStr(fd.get("role_key")) ?? "ClubAdmin";
    if (!user_id || !club_id) redirect(`/panel/roles?error=missing_params`);

    const { error } = await supabase.from("user_club_roles").insert({ user_id, club_id, role_key });
    if (error) redirect(`/panel/roles?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/roles");
    redirect(`/panel/roles?ok=club_granted&user=${user_id}`);
  } catch (e: any) {
    if (isNext(e)) throw e;
    redirect(`/panel/roles?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

export async function revokeClubRole(fd: FormData) {
  try {
    await ensureSA();
    const supabase = await createActionClient();
    const user_id = toUUID(fd.get("user_id"));
    const club_id = toUUID(fd.get("club_id"));
    const role_key = toStr(fd.get("role_key")) ?? "ClubAdmin";
    if (!user_id || !club_id) redirect(`/panel/roles?error=missing_params`);

    const { error } = await supabase.from("user_club_roles")
      .delete().eq("user_id", user_id).eq("club_id", club_id).eq("role_key", role_key);
    if (error) redirect(`/panel/roles?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/roles");
    redirect(`/panel/roles?ok=club_revoked&user=${user_id}`);
  } catch (e: any) {
    if (isNext(e)) throw e;
    redirect(`/panel/roles?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

/** TOURNAMENT: TournamentAdmin ver/al */
export async function grantTournamentRole(fd: FormData) {
  try {
    await ensureSA();
    const supabase = await createActionClient();
    const user_id = toUUID(fd.get("user_id"));
    const tournament_id = toUUID(fd.get("tournament_id"));
    const role_key = toStr(fd.get("role_key")) ?? "TournamentAdmin";
    if (!user_id || !tournament_id) redirect(`/panel/roles?error=missing_params`);

    const { error } = await supabase.from("user_tournament_roles").insert({ user_id, tournament_id, role_key });
    if (error) redirect(`/panel/roles?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/roles");
    redirect(`/panel/roles?ok=tournament_granted&user=${user_id}`);
  } catch (e: any) {
    if (isNext(e)) throw e;
    redirect(`/panel/roles?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

export async function revokeTournamentRole(fd: FormData) {
  try {
    await ensureSA();
    const supabase = await createActionClient();
    const user_id = toUUID(fd.get("user_id"));
    const tournament_id = toUUID(fd.get("tournament_id"));
    const role_key = toStr(fd.get("role_key")) ?? "TournamentAdmin";
    if (!user_id || !tournament_id) redirect(`/panel/roles?error=missing_params`);

    const { error } = await supabase.from("user_tournament_roles")
      .delete().eq("user_id", user_id).eq("tournament_id", tournament_id).eq("role_key", role_key);
    if (error) redirect(`/panel/roles?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/roles");
    redirect(`/panel/roles?ok=tournament_revoked&user=${user_id}`);
  } catch (e: any) {
    if (isNext(e)) throw e;
    redirect(`/panel/roles?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}
