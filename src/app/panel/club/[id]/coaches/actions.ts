"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { toStr, toInt } from "@/lib/normalizer";
import { createActionClient } from "@/lib/supabase/server";

function isNextRedirect(e: unknown) { return !!(e && typeof e === "object" && "digest" in (e as any)); }

export async function createCoach(fd: FormData): Promise<void> {
  const clubId = toStr(fd.get("club_id")) ?? "";
  try {
    const { user } = await getUserOrRedirect();
    if (!(await hasClubAdmin(user.id, clubId))) redirect(`/panel/club/${clubId}/coaches?error=forbidden`);

    const full_name = toStr(fd.get("full_name"));
    if (!full_name) redirect(`/panel/club/${clubId}/coaches/new?error=required_full_name`);

    const supabase = await createActionClient();
    const { error } = await supabase.from("club_coaches").insert({
      club_id: clubId,
      full_name,
      gender: toStr(fd.get("gender")),
      license_level: toStr(fd.get("license_level")),
      birth_year: toInt(fd.get("birth_year")),
      phone: toStr(fd.get("phone")),
      email: toStr(fd.get("email")),
      license_no: toStr(fd.get("license_no")),
      experience_years: toInt(fd.get("experience_years")),
      photo_url: toStr(fd.get("photo_url")),
      status: toStr(fd.get("status")) ?? "ACTIVE",
      notes: toStr(fd.get("notes")),
    });
    if (error) redirect(`/panel/club/${clubId}/coaches/new?error=${encodeURIComponent(error.message)}`);

    revalidatePath(`/panel/club/${clubId}/coaches`);
    redirect(`/panel/club/${clubId}/coaches?ok=created`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/club/${clubId}/coaches/new?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

export async function updateCoach(fd: FormData): Promise<void> {
  const clubId = toStr(fd.get("club_id")) ?? "";
  const id = toStr(fd.get("id")) ?? "";
  try {
    const { user } = await getUserOrRedirect();
    if (!(await hasClubAdmin(user.id, clubId))) redirect(`/panel/club/${clubId}/coaches?error=forbidden`);
    if (!id) redirect(`/panel/club/${clubId}/coaches?error=missing_id`);

    const patch: Record<string, unknown> = {};
    const f = (k: string) => toStr(fd.get(k));

    ["full_name","gender","license_level","phone","email","license_no","photo_url","status","notes"].forEach(k => {
      const v = f(k); if (v !== null) patch[k] = v;
    });
    const birth_year = toInt(fd.get("birth_year")); if (birth_year !== null) patch.birth_year = birth_year;
    const experience_years = toInt(fd.get("experience_years")); if (experience_years !== null) patch.experience_years = experience_years;

    const supabase = await createActionClient();
    const { error } = await supabase.from("club_coaches").update(patch).eq("id", id).eq("club_id", clubId);
    if (error) redirect(`/panel/club/${clubId}/coaches/${id}?error=${encodeURIComponent(error.message)}`);

    revalidatePath(`/panel/club/${clubId}/coaches`);
    revalidatePath(`/panel/club/${clubId}/coaches/${id}`);
    redirect(`/panel/club/${clubId}/coaches/${id}?ok=updated`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/club/${clubId}/coaches/${id}?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

export async function deleteCoach(fd: FormData): Promise<void> {
  const clubId = toStr(fd.get("club_id")) ?? "";
  const id = toStr(fd.get("id")) ?? "";
  try {
    const { user } = await getUserOrRedirect();
    if (!(await hasClubAdmin(user.id, clubId))) redirect(`/panel/club/${clubId}/coaches?error=forbidden`);
    if (!id) redirect(`/panel/club/${clubId}/coaches?error=missing_id`);

    const supabase = await createActionClient();
    const { error } = await supabase.from("club_coaches").delete().eq("id", id).eq("club_id", clubId);
    if (error) redirect(`/panel/club/${clubId}/coaches/${id}?error=${encodeURIComponent(error.message)}`);

    revalidatePath(`/panel/club/${clubId}/coaches`);
    redirect(`/panel/club/${clubId}/coaches?ok=deleted`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/club/${clubId}/coaches?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}
