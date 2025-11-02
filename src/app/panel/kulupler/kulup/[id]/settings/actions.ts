// src/app/panel/kulupler/kulup/[id]/settings/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createRSCClient } from "@/lib/supabase/server";

/* ---------- helpers ---------- */
const toStr = (v: unknown) => (typeof v === "string" ? v : "");
const toUpper = (v: unknown) => (typeof v === "string" ? v.toUpperCase() : null);
const normalizeEmptyToNull = (obj: Record<string, any>) => {
  for (const k of Object.keys(obj)) {
    if (typeof obj[k] === "string" && obj[k].trim() === "") obj[k] = null;
  }
  return obj;
};

/** ================= GENEL sekmesi =================
 * clubs: name, short_name, slug, city, district, phone, email, address,
 *        logo_url, cover_url, status, about, achievements
 */
export async function updateClubGeneral(formData: FormData) {
  const supabase = await createRSCClient();

  const club_id = toStr(formData.get("club_id"));
  if (!club_id) redirect(`?tab=general&error=${encodeURIComponent("Geçersiz ID")}`);

  const payload = normalizeEmptyToNull({
    name: formData.get("name"),
    short_name: formData.get("short_name"),
    slug: formData.get("slug"),
    city: formData.get("city"),
    district: formData.get("district"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    address: formData.get("address"),
    logo_url: formData.get("logo_url"),
    cover_url: formData.get("cover_url"),
    // status varsayılanı: ACTIVE (DB default’ı da ACTIVE)
    status: toUpper(formData.get("status")) || "ACTIVE",
    about: formData.get("about"),
    achievements: formData.get("achievements"),
    // updated_at trigger ile güncellenecek (trg_clubs_set_updated)
  });

  const { error } = await supabase.from("clubs").update(payload).eq("id", club_id);
  if (error) redirect(`?tab=general&error=${encodeURIComponent(error.message)}`);

  revalidatePath(`/panel/kulupler/kulup/${club_id}/settings`);
  redirect(`?tab=general&ok=1`);
}

/** ================= ROL ATA =================
 * users(email) -> id bulur; club_assignments(club_id,user_id,role_key)’e ekler
 */
export async function assignClubRole(formData: FormData) {
  const supabase = await createRSCClient();

  const club_id = toStr(formData.get("club_id"));
  const email = toStr(formData.get("email"));
  const role_key = toStr(formData.get("role_key"));
  if (!club_id || !email || !role_key) {
    redirect(`?tab=roles&error=${encodeURIComponent("Zorunlu alan(lar) eksik.")}`);
  }

  const { data: user, error: uerr } = await supabase
    .from("users")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (uerr) redirect(`?tab=roles&error=${encodeURIComponent(uerr.message)}`);
  if (!user) redirect(`?tab=roles&error=${encodeURIComponent("Kullanıcı bulunamadı")}`);

  const { error } = await supabase.from("club_assignments").insert({
    club_id,
    user_id: user.id,
    role_key,
  });
  if (error) redirect(`?tab=roles&error=${encodeURIComponent(error.message)}`);

  revalidatePath(`/panel/kulupler/kulup/${club_id}/settings`);
  redirect(`?tab=roles&ok=1`);
}

/** ================= ROL SİL ================= */
export async function removeClubRole(formData: FormData) {
  const supabase = await createRSCClient();

  const club_id = toStr(formData.get("club_id"));
  const user_id = toStr(formData.get("user_id"));
  const role_key = toStr(formData.get("role_key"));
  if (!club_id || !user_id || !role_key) {
    redirect(`?tab=roles&error=${encodeURIComponent("Geçersiz parametre")}`);
  }

  const { error } = await supabase
    .from("club_assignments")
    .delete()
    .eq("club_id", club_id)
    .eq("user_id", user_id)
    .eq("role_key", role_key);
  if (error) redirect(`?tab=roles&error=${encodeURIComponent(error.message)}`);

  revalidatePath(`/panel/kulupler/kulup/${club_id}/settings`);
  redirect(`?tab=roles&ok=1`);
}

/** ================= (Opsiyonel) İLERİ sekmesi =================
 * Şimdilik tabloya birebir alan yok; gerekirse ek tablo/kolonlara göre genişletilir.
 */
export async function updateClubAdvanced(formData: FormData) {
  const club_id = toStr(formData.get("club_id"));
  if (!club_id) redirect(`?tab=advanced&error=${encodeURIComponent("Geçersiz ID")}`);

  // Buraya ileride eklenecek kolonlar için update koyabiliriz.
  revalidatePath(`/panel/kulupler/kulup/${club_id}/settings`);
  redirect(`?tab=advanced&ok=1`);
}

/** ================= ARŞİVLE =================
 * clubs.status = 'ARCHIVED'
 */
export async function archiveClub(formData: FormData) {
  const supabase = await createRSCClient();

  const club_id = toStr(formData.get("club_id"));
  if (!club_id) redirect(`?tab=advanced&error=${encodeURIComponent("Geçersiz ID")}`);

  const { error } = await supabase
    .from("clubs")
    .update({ status: "ARCHIVED" })
    .eq("id", club_id);
  if (error) redirect(`?tab=advanced&error=${encodeURIComponent(error.message)}`);

  revalidatePath(`/panel/kulupler/kulup/${club_id}/settings`);
  redirect(`?tab=advanced&ok=1`);
}
