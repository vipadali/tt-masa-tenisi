"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { toStr, toInt } from "@/lib/normalizer";
import { createActionClient } from "@/lib/supabase/server";

function isNextRedirect(e: unknown) {
  return !!(e && typeof e === "object" && "digest" in (e as any));
}

/* ── küçük yardımcılar ───────────────────────────────────────── */
const toNullable = (v: any) => {
  const s = toStr(v);
  return s && s.length ? s : null;
};
const normGender = (v: any): "MALE" | "FEMALE" | null => {
  const t = (toStr(v) || "").toLowerCase().replace(/\s+/g, "").replace(/ı/g, "i");
  if (!t) return null;
  if (t === "m" || t === "male" || t.startsWith("erkek")) return "MALE";
  if (t === "f" || t === "female" || t.startsWith("kadin") || t.startsWith("kadın")) return "FEMALE";
  return null;
};
const normStatus = (v: any): "ACTIVE" | "INACTIVE" => {
  const t = (toStr(v) || "").toLowerCase();
  if (!t) return "ACTIVE";
  if (t.startsWith("inac") || t.startsWith("pasif")) return "INACTIVE";
  return "ACTIVE";
};

/* ── CREATE ──────────────────────────────────────────────────── */
export async function createCoach(fd: FormData): Promise<void> {
  const clubId = toStr(fd.get("club_id")) ?? "";
  try {
    const { user } = await getUserOrRedirect();
    if (!(await hasClubAdmin(user.id, clubId))) {
      redirect(`/panel/kulupler/kulup/${clubId}/coaches?error=forbidden`);
    }

    const full_name = toStr(fd.get("full_name"));
    if (!full_name) {
      redirect(`/panel/kulupler/kulup/${clubId}/coaches/new?error=required_full_name`);
    }

    const supabase = await createActionClient();
    const { error } = await supabase.from("club_coaches").insert({
      club_id: clubId,
      full_name,
      gender: normGender(fd.get("gender")),
      license_level: toNullable(fd.get("license_level")),
      birth_year: toInt(fd.get("birth_year")),
      phone: toNullable(fd.get("phone")),
      email: toNullable(fd.get("email")),
      license_no: toNullable(fd.get("license_no")),
      experience_years: toInt(fd.get("experience_years")),
      photo_url: toNullable(fd.get("photo_url")),
      status: normStatus(fd.get("status")),
      notes: toNullable(fd.get("notes")),
    });
    if (error) {
      redirect(
        `/panel/kulupler/kulup/${clubId}/coaches/new?error=${encodeURIComponent(error.message)}`
      );
    }

    revalidatePath(`/panel/kulupler/kulup/${clubId}/coaches`);
    redirect(`/panel/kulupler/kulup/${clubId}/coaches?ok=created`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(
      `/panel/kulupler/kulup/${clubId}/coaches/new?error=${encodeURIComponent(
        e?.message ?? "unknown_error"
      )}`
    );
  }
}

/* ── UPDATE ──────────────────────────────────────────────────── */
export async function updateCoach(fd: FormData): Promise<void> {
  const clubId = toStr(fd.get("club_id")) ?? "";
  const id = toStr(fd.get("id")) ?? "";
  try {
    const { user } = await getUserOrRedirect();
    if (!(await hasClubAdmin(user.id, clubId))) {
      redirect(`/panel/kulupler/kulup/${clubId}/coaches?error=forbidden`);
    }
    if (!id) {
      redirect(`/panel/kulupler/kulup/${clubId}/coaches?error=missing_id`);
    }

    const supabase = await createActionClient();
    const patch: Record<string, unknown> = {};

    // String alanlar
    const put = (k: string, v: any) => {
      const n = toNullable(v);
      if (n !== null) patch[k] = n;
    };
    put("full_name", fd.get("full_name"));
    patch.gender = normGender(fd.get("gender"));
    put("license_level", fd.get("license_level"));
    put("phone", fd.get("phone"));
    put("email", fd.get("email"));
    put("license_no", fd.get("license_no"));
    put("photo_url", fd.get("photo_url"));
    put("notes", fd.get("notes"));
    patch.status = normStatus(fd.get("status"));

    const by = toInt(fd.get("birth_year"));
    if (by !== null) patch.birth_year = by;
    const exp = toInt(fd.get("experience_years"));
    if (exp !== null) patch.experience_years = exp;

    const { error } = await supabase
      .from("club_coaches")
      .update(patch)
      .eq("id", id)
      .eq("club_id", clubId);

    if (error) {
      redirect(
        `/panel/kulupler/kulup/${clubId}/coaches/${id}?error=${encodeURIComponent(error.message)}`
      );
    }

    revalidatePath(`/panel/kulupler/kulup/${clubId}/coaches`);
    revalidatePath(`/panel/kulupler/kulup/${clubId}/coaches/${id}`);
    redirect(`/panel/kulupler/kulup/${clubId}/coaches/${id}?ok=updated`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(
      `/panel/kulupler/kulup/${clubId}/coaches/${id}?error=${encodeURIComponent(
        e?.message ?? "unknown_error"
      )}`
    );
  }
}

/* ── DELETE ──────────────────────────────────────────────────── */
export async function deleteCoach(fd: FormData): Promise<void> {
  const clubId = toStr(fd.get("club_id")) ?? "";
  const id = toStr(fd.get("id")) ?? "";
  try {
    const { user } = await getUserOrRedirect();
    if (!(await hasClubAdmin(user.id, clubId))) {
      redirect(`/panel/kulupler/kulup/${clubId}/coaches?error=forbidden`);
    }
    if (!id) {
      redirect(`/panel/kulupler/kulup/${clubId}/coaches?error=missing_id`);
    }

    const supabase = await createActionClient();
    const { error } = await supabase
      .from("club_coaches")
      .delete()
      .eq("id", id)
      .eq("club_id", clubId);

    if (error) {
      redirect(
        `/panel/kulupler/kulup/${clubId}/coaches/${id}?error=${encodeURIComponent(error.message)}`
      );
    }

    revalidatePath(`/panel/kulupler/kulup/${clubId}/coaches`);
    redirect(`/panel/kulupler/kulup/${clubId}/coaches?ok=deleted`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(
      `/panel/kulupler/kulup/${clubId}/coaches?error=${encodeURIComponent(
        e?.message ?? "unknown_error"
      )}`
    );
  }
}
