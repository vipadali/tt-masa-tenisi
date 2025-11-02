// src/app/kulupler/actions.ts
"use server";

import crypto from "node:crypto";

import { createRSCClient } from "@/lib/supabase/server";

/* ------------ Yardımcılar ------------ */

// TR slugify (küçük harf + tire + TR harf dönüşümü)
function trSlugify(input: string) {
  return input
    .toLowerCase()
    .replaceAll("ç", "c")
    .replaceAll("ğ", "g")
    .replaceAll("ı", "i")
    .replaceAll("ö", "o")
    .replaceAll("ş", "s")
    .replaceAll("ü", "u")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// Aynı slug varsa -2, -3... ekleyerek benzersiz yap (clubs + club_requests'ı birlikte kontrol et)
async function ensureUniqueSlug(supabase: any, base: string) {
  let slug = base || "kulup";
  let n = 1;

  // sonsuz döngü ama her seferinde yeni bir slug deneniyor
  // çakışma yoksa break ile döner
  // güvenlik için uzunluk taşarsa kısa random ekleriz
  // (server action Node ortamında çalıştığı için crypto kullanılabilir)
  // tablo adları: clubs.slug ve club_requests.requested_slug
  for (;;) {
    const { data: c1 } = await supabase
      .from("clubs")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();

    const { data: c2 } = await supabase
      .from("club_requests")
      .select("id")
      .eq("requested_slug", slug)
      .maybeSingle();

    if (!c1 && !c2) return slug;

    n += 1;
    slug = `${base}-${n}`;
    if (slug.length > 64) {
      slug = `${base}-${n}-${crypto.randomBytes(2).toString("hex")}`;
    }
  }
}

/* ------------ Action ------------ */

export async function submitClubRequest(formData: FormData) {
  const supabase = await createRSCClient();

  // 0) Kullanıcı (RLS için gerekli)
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) throw new Error("Oturum bulunamadı. Lütfen giriş yapın.");

  // 1) Form verileri
  const requestedName = String(formData.get("requested_name") || "").trim();
  if (!requestedName) throw new Error("Kulüp adı zorunludur.");

  const baseSlug = trSlugify(requestedName);
  const requestedSlug = await ensureUniqueSlug(supabase, baseSlug);

  // 2) DB insert (RLS: requester_id = auth.uid() olmalı)
  const { error: insErr } = await supabase.from("club_requests").insert({
    requester_id: user.id,
    requested_name: requestedName,
    requested_slug: requestedSlug,

    // opsiyonel alanları da varsa kaydedelim
    applicant_full_name: String(formData.get("applicant_full_name") || "") || null,
    applicant_role: String(formData.get("applicant_role") || "") || null,
    email: String(formData.get("email") || "") || null,
    phone: String(formData.get("phone") || "") || null,
    city: String(formData.get("city") || "") || null,
    district: String(formData.get("district") || "") || null,
    about: String(formData.get("about") || "") || null,
    website_url: String(formData.get("website_url") || "") || null,
  });
  if (insErr) throw new Error(`Talep kaydı başarısız: ${insErr.message}`);

  // 3) Edge Function bildirimi (invoke)
  const fnSecret = process.env.FUNCTION_SECRET ?? "";
  const payload = {
    club_name: requestedName,
    contact_name: String(formData.get("applicant_full_name") || "") || undefined,
    contact_email: String(formData.get("email") || "") || undefined,
    phone: String(formData.get("phone") || "") || undefined,
    notes: String(formData.get("about") || "") || undefined,
    requester_id: user.id,
    requested_slug: requestedSlug,
  };

  const { data: fnData, error: fnError } = await supabase.functions.invoke(
    "notify-club-request",
    {
      body: payload,
      headers: fnSecret ? { "x-function-secret": fnSecret } : undefined,
    }
  );

  if (fnError) throw new Error(`Fonksiyon hatası: ${fnError.status} ${fnError.message}`);
  if (!fnData?.ok) throw new Error(fnData?.error ?? "Bildirim gönderilemedi.");

  return { ok: true, requestedSlug, messageId: fnData.data?.messageId ?? null };
}
