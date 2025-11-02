// src/app/turnuvalar/actions.ts
"use server";

import { createRSCClient } from "@/lib/supabase/server";

/* ──────────────────────────────────────────────────────────────
   Helpers
   ────────────────────────────────────────────────────────────── */
function toStr(v: FormDataEntryValue | null): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

/* Edge Function bildirimi (best-effort, iki header ile) */
type NotifyEvent = "approved" | "rejected" | "created";
type NotifyPayload = {
  event: NotifyEvent;
  requester_id?: string;     // ← alıcı e-postayı edge’de userId’den çözeceğiz
  to_email?: string;         // (geriye uyum için; boş bırakılabilir)
  to_name?: string;
  tournament_name?: string;
  request_id?: string;
  panel_link?: string;
};
async function postNotify(payload: NotifyPayload) {
  try {
    const base   = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.FUNCTION_SECRET;
    const anon   = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!base || !secret || !anon) return;

    await fetch(`${base}/functions/v1/notify-tournament-request`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-function-secret": secret,          // edge function secret
        Authorization: `Bearer ${anon}`,      // bazı kurulumlarda zorunlu
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch {
    // intentionally ignore — best-effort
  }
}

/* ──────────────────────────────────────────────────────────────
   Yeni Turnuva Talebi Gönder
   ────────────────────────────────────────────────────────────── */
export async function submitTournamentRequest(fd: FormData) {
  const supabase = await createRSCClient();

  // 1) Kimlik
  const { data: u } = await supabase.auth.getUser();
  const user = u?.user;
  if (!user) throw new Error("Giriş yapmalısınız.");

  // 2) Opsiyonel dosya yükle (5MB limit)
  let proof_object_path: string | null = null;
  const file = fd.get("proof") as File | null;
  if (file && file.size > 0) {
    if (file.size > 5 * 1024 * 1024) throw new Error("Dosya 5MB üzerinde olamaz.");
    const bucket = "tournament_request_proofs";
    const objectPath = `${user.id}/${Date.now()}-${file.name}`;
    const { error: upErr } = await supabase.storage
      .from(bucket)
      .upload(objectPath, file, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });
    if (upErr) throw new Error(upErr.message);
    proof_object_path = objectPath;
  }

  // 3) Payload
  const payload = {
    requested_name: toStr(fd.get("requested_name")),
    requested_slug: (toStr(fd.get("requested_slug")) ?? undefined)
      ? String(fd.get("requested_slug")).toLowerCase()
      : null,
    city: toStr(fd.get("city")),
    venue: toStr(fd.get("venue")),
    starts_at: toStr(fd.get("starts_at")),
    ends_at: toStr(fd.get("ends_at")),
    type: toStr(fd.get("type")) ?? "ozel",

    applicant_full_name: toStr(fd.get("applicant_full_name")),
    applicant_role: toStr(fd.get("applicant_role")),
    email: toStr(fd.get("email")),     // bilgi amaçlı saklıyoruz; gönderimde kullanılmıyor
    phone: toStr(fd.get("phone")),
    website_url: toStr(fd.get("website_url")),
    about: toStr(fd.get("about")),

    requester_id: user.id,             // ← kritik: talebi oluşturan kullanıcı
    status: "PENDING" as const,

    proof_object_path,
  };

  if (!payload.requested_name) throw new Error("Turnuva adı zorunlu.");
  if (!payload.applicant_role) throw new Error("Görev alanı zorunlu.");

  // 4) DB insert
  const { data: ins, error } = await supabase
    .from("tournament_requests")
    .insert(payload)
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  // 5) E-posta bildirimi (“created”) — requester_id ile
  try {
    const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    await postNotify({
      event: "created",
      requester_id: user.id,                         // ← alıcı e-postayı edge çözecek
      to_name: payload.applicant_full_name || "",
      tournament_name: payload.requested_name || "",
      request_id: ins.id,
      panel_link: `${site}/panel/turnuva-basvurulari?status=PENDING`,
    });
  } catch {
    // best-effort
  }

  return true;
}
