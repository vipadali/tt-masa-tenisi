"use server";

import { revalidatePath } from "next/cache";

import { getUserOrRedirect } from "@/lib/authz";
import { toStr } from "@/lib/normalizer";
import { createActionClient } from "@/lib/supabase/server";

function slugifyTR(s: string | null): string | null {
  const v = (s ?? "").trim();
  if (!v) return null;
  return v
    .toLowerCase()
    .replaceAll("ı", "i")
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ş", "s")
    .replaceAll("ö", "o")
    .replaceAll("ç", "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function createTournament(formData: FormData) {
  try {
    const { user } = await getUserOrRedirect();
    const name = toStr(formData.get("name"));
    const slugManual = toStr(formData.get("slug"));
    const city = toStr(formData.get("city"));
    const venue = toStr(formData.get("venue"));
    const type = toStr(formData.get("type")) ?? "ozel";        // 'resmi' | 'ozel'
    const status = toStr(formData.get("status")) ?? "draft";   // 'draft' | 'published' | 'completed'
    const starts_at = toStr(formData.get("starts_at"));
    const ends_at = toStr(formData.get("ends_at"));

    if (!name) return { error: "Ad zorunlu." };
    const slug = slugifyTR(slugManual) ?? slugifyTR(name);
    if (!slug) return { error: "Slug üretilemedi." };

    const supabase = await createActionClient();
    const { data: tRes, error: tErr } = await supabase
      .from("tournaments")
      .insert({
        name,
        slug,
        city,
        venue,
        type,
        status,
        starts_at: starts_at ? new Date(starts_at).toISOString() : null,
        ends_at: ends_at ? new Date(ends_at).toISOString() : null,
      })
      .select("id")
      .single();

    if (tErr) return { error: tErr.message };

    // Kurucuya TournamentAdmin ata
    const { error: rErr } = await supabase.from("user_tournament_roles").insert({
      user_id: user.id,
      tournament_id: tRes.id,
      role_key: "TournamentAdmin",
      granted_by: user.id,
    });
    if (rErr) return { error: rErr.message };

    revalidatePath("/panel/tournament");
    return { ok: true, id: tRes.id };
  } catch (e: any) {
    return { error: e?.message ?? "unknown_error" };
  }
}
