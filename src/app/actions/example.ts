"use server";

import { revalidatePath } from "next/cache";

import { toStr } from "@/lib/normalizer";
import { createActionClient } from "@/lib/supabase/server";

/**
 * Server Action kuralı:
 * - Tek try/catch
 * - Hata: return { error }
 * - Başarı: revalidatePath
 * - Geri dönüş: { ok: true } (Form tarafında inline action ile handle edeceğiz)
 */
export async function createAnnouncement(formData: FormData) {
  try {
    const title = toStr(formData.get("title"));
    const content = toStr(formData.get("content"));
    if (!title) return { error: "title_required" };

    const supabase = await createActionClient();
    const { error } = await supabase.from("club_announcements").insert({ title, content });
    if (error) return { error: error.message };

    revalidatePath("/clubs");
    return { ok: true };
  } catch (e: any) {
    return { error: e?.message ?? "unknown_error" };
  }
}
