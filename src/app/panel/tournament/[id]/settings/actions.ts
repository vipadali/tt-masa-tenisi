//src/app/panel/tournament/[id]/settings/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createRSCClient } from "@/lib/supabase/server";

/** GENEL sekmesi – tüm temel + iletişim/tesis alanları */
export async function updateTournamentGeneral(formData: FormData) {
  const supabase = await createRSCClient();

  const id = String(formData.get("tournament_id") || "");
  if (!id) redirect(`?tab=general&error=${encodeURIComponent("Geçersiz ID")}`);

  const payload: Record<string, any> = {
    name: formData.get("name") || null,
    slug: (formData.get("slug") as string) || null,
    city: formData.get("city") || null,
    venue: formData.get("venue") || null,
    type: formData.get("type") || "ozel",
    status: formData.get("status") || "draft",
    poster_url: formData.get("poster_url") || null,
    year: formData.get("year") ? Number(formData.get("year")) : null,
    starts_at: formData.get("starts_at") || null,
    ends_at: formData.get("ends_at") || null,

    // NEW — Contact/Facility
    venue_address: formData.get("venue_address") || null,
    venue_info: formData.get("venue_info") || null,
    parking_info: formData.get("parking_info") || null,
    entrance_info: formData.get("entrance_info") || null,
    emergency_info: formData.get("emergency_info") || null,
    coordinator_name: formData.get("coordinator_name") || null,
    coordinator_email: formData.get("coordinator_email") || null,
    coordinator_phone: formData.get("coordinator_phone") || null,
    map_embed_url: formData.get("map_embed_url") || null,
    // contact_updated_at: Supabase tarafında now() default var; dokunmasak da güncel kalır.
  };

  // Boş stringleri null’a çevir
  for (const k of Object.keys(payload)) {
    if (typeof payload[k] === "string" && payload[k].trim() === "") payload[k] = null;
  }

  const { error } = await supabase.from("tournaments").update(payload).eq("id", id);
  if (error) redirect(`?tab=general&error=${encodeURIComponent(error.message)}`);

  revalidatePath(`/panel/tournament/${id}/settings`);
  redirect(`?tab=general&ok=1`);
}

/** ROL ata */
export async function assignTournamentRole(formData: FormData) {
  const supabase = await createRSCClient();
  const tournament_id = String(formData.get("tournament_id") || "");
  const email = String(formData.get("email") || "");
  const role_key = String(formData.get("role_key") || "");

  const { data: user } = await supabase.from("users").select("id").eq("email", email).maybeSingle();

  if (!user) {
    redirect(`?tab=roles&error=${encodeURIComponent("Kullanıcı bulunamadı")}`);
  }

  const { error } = await supabase.from("tournament_assignments").insert({
    tournament_id,
    user_id: user.id,
    role_key,
  });

  if (error) redirect(`?tab=roles&error=${encodeURIComponent(error.message)}`);

  revalidatePath(`/panel/tournament/${tournament_id}/settings`);
  redirect(`?tab=roles&ok=1`);
}

/** ROL sil */
export async function removeTournamentRole(formData: FormData) {
  const supabase = await createRSCClient();
  const tournament_id = String(formData.get("tournament_id") || "");
  const user_id = String(formData.get("user_id") || "");
  const role_key = String(formData.get("role_key") || "");

  const { error } = await supabase
    .from("tournament_assignments")
    .delete()
    .eq("tournament_id", tournament_id)
    .eq("user_id", user_id)
    .eq("role_key", role_key);

  if (error) redirect(`?tab=roles&error=${encodeURIComponent(error.message)}`);

  revalidatePath(`/panel/tournament/${tournament_id}/settings`);
  redirect(`?tab=roles&ok=1`);
}

/** İLERİ sekmesi (örnek alanlar) */
export async function updateTournamentAdvanced(formData: FormData) {
  const supabase = await createRSCClient();
  const id = String(formData.get("tournament_id") || "");
  if (!id) redirect(`?tab=advanced&error=${encodeURIComponent("Geçersiz ID")}`);

  // Bu alanlar örnek; tablo tarafında karşılığı varsa update eder.
  const payload: Record<string, any> = {
    scoring: formData.get("scoring") || null,
    k_factor: formData.get("k_factor") ? Number(formData.get("k_factor")) : null,
    active: formData.get("active") ? true : false,
  };

  const { error } = await supabase.from("tournaments").update(payload).eq("id", id);
  if (error) redirect(`?tab=advanced&error=${encodeURIComponent(error.message)}`);

  revalidatePath(`/panel/tournament/${id}/settings`);
  redirect(`?tab=advanced&ok=1`);
}

/** Arşivle */
export async function archiveTournament(formData: FormData) {
  const supabase = await createRSCClient();
  const id = String(formData.get("tournament_id") || "");
  if (!id) redirect(`?tab=advanced&error=${encodeURIComponent("Geçersiz ID")}`);

  const { error } = await supabase.from("tournaments").update({ status: "archived" }).eq("id", id);
  if (error) redirect(`?tab=advanced&error=${encodeURIComponent(error.message)}`);

  revalidatePath(`/panel/tournament/${id}/settings`);
  redirect(`?tab=advanced&ok=1`);
}
