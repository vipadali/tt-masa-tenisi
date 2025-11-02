//
"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { createRSCClient } from "@/lib/supabase/server";

/* ───────── helpers ───────── */
const str = (v: FormDataEntryValue | null) => (v == null ? "" : String(v)).trim();

async function setFlash(type: "success" | "error", text: string) {
  const store = await cookies();
  store.set("flash", JSON.stringify({ type, text }), { path: "/", maxAge: 5 });
}

/** Bildirim POST (best-effort) — iki header gönderiyoruz */
type NotifyEvent = "approved" | "rejected" | "created";
type NotifyPayload = {
  event: NotifyEvent;
  requester_id?: string;       // varsa alıcı e-posta edge’de userId’den çözülecek
  to_email?: string;           // yedek (kayıttaki e-posta)
  to_name?: string;
  tournament_name?: string;
  request_id?: string;
  panel_link?: string;
  // 👇 YENİ
  reason?: string | null;      // reddetme gerekçesi
  admin_note?: string | null;  // onay notu
};

async function postNotify(payload: NotifyPayload) {
  try {
    const base   = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.FUNCTION_SECRET;
    const anon   = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!base || !secret || !anon) return;

    const url = `${base}/functions/v1/notify-tournament-request`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${anon}`,   // 401’e karşı
        "x-function-secret": secret,        // Edge Function içi ek doğrulama
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    if (!res.ok) {
      const txt = await res.text();
      console.error("[notify] non-200", res.status, txt);
    }
  } catch (e) {
    console.error("[notify] exception", e);
  }
}

/** Başvuru satırını getir (requester_id / e-posta alanları dahil) */
async function getRequestById(
  supabase: Awaited<ReturnType<typeof createRSCClient>>,
  id: string
) {
  const { data, error } = await supabase
    .from("tournament_requests")
    .select(
      "id, requested_name, applicant_full_name, contact_name, requester_id, email, contact_email"
    )
    .eq("id", id)
    .single();

  if (error) throw new Error(error.message);

  return data as {
    id: string;
    requested_name: string | null;
    applicant_full_name: string | null;
    contact_name: string | null;
    requester_id?: string | null;
    email?: string | null;
    contact_email?: string | null;
  };
}

/** Onay/Red ortak bildirim gönderen yardımcı */
async function sendDecisionNotification(opts: {
  supabase: Awaited<ReturnType<typeof createRSCClient>>;
  event: "approved" | "rejected";
  requestId: string;
  curStatus: string;
  q: string;
  // 👇 YENİ: iki alan da opsiyonel; event’e göre dolduracağız
  reason?: string | null;
  admin_note?: string | null;
}) {
  const { supabase, event, requestId, curStatus, q, reason, admin_note } = opts;

  const req = await getRequestById(supabase, requestId);

  const requester_id = req.requester_id ?? undefined; // 1. tercih
  const to_email =
    (req.email?.trim() || req.contact_email?.trim() || undefined) ?? undefined; // 2. tercih

  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  const payload: NotifyPayload = {
    event,
    requester_id,
    to_email,
    to_name: req.applicant_full_name || req.contact_name || "",
    tournament_name: req.requested_name || "",
    request_id: requestId,
    panel_link:
      `${site}/panel/turnuva-basvurulari?status=${encodeURIComponent(curStatus)}` +
      (q ? `&q=${encodeURIComponent(q)}` : ""),
    // 👇 YENİ alanlar
    reason: reason ?? null,
    admin_note: admin_note ?? null,
  };

  console.log(`${event.toUpperCase()} → notify payload`, payload);
  await postNotify(payload);
}

/* ───────── ONAY ───────── */
export async function approveRequest(_prev: unknown, formData: FormData) {
  const supabase = await createRSCClient();

  const id = str(formData.get("id"));
  const admin_note = str(formData.get("admin_note")); // formdan gelebilir (opsiyonel)
  const curStatus = str(formData.get("status")) || "PENDING";
  const q = str(formData.get("q"));

  if (!id) throw new Error("İstek kimliği (id) eksik.");

  const { error: rpcErr } = await supabase.rpc("approve_tournament_request", {
    p_request_id: id,
    p_admin_note: admin_note || null,
  });
  if (rpcErr) {
    await setFlash("error", `Onay başarısız: ${rpcErr.message}`);
    throw new Error(rpcErr.message);
  }

  // Mail (best-effort) — admin_note’u gönder
  try {
    await sendDecisionNotification({
      supabase,
      event: "approved",
      requestId: id,
      curStatus,
      q,
      admin_note: admin_note || null,
    });
  } catch (e) {
    console.error("[approve] notify failed:", e);
  }

  await setFlash("success", "Başvuru onaylandı.");
  revalidatePath("/panel/turnuva-basvurulari");
  redirect(
    `/panel/turnuva-basvurulari?status=${encodeURIComponent(curStatus)}${
      q ? `&q=${encodeURIComponent(q)}` : ""
    }`
  );
}

/* ───────── REDDET ───────── */
export async function rejectRequest(_prev: unknown, formData: FormData) {
  const supabase = await createRSCClient();

  const id = str(formData.get("id"));
  const reason = str(formData.get("reason")); // formdan gerekçe
  const curStatus = str(formData.get("status")) || "PENDING";
  const q = str(formData.get("q"));

  if (!id) throw new Error("İstek kimliği (id) eksik.");

  const { error: rpcErr } = await supabase.rpc("reject_tournament_request", {
    p_request_id: id,
    p_reason: reason || null,
  });
  if (rpcErr) {
    await setFlash("error", `Reddetme başarısız: ${rpcErr.message}`);
    throw new Error(rpcErr.message);
  }

  // Mail (best-effort) — reason’ı gönder
  try {
    await sendDecisionNotification({
      supabase,
      event: "rejected",
      requestId: id,
      curStatus,
      q,
      reason: reason || null,
    });
  } catch (e) {
    console.error("[reject] notify failed:", e);
  }

  await setFlash("success", "Başvuru reddedildi.");
  revalidatePath("/panel/turnuva-basvurulari");
  redirect(
    `/panel/turnuva-basvurulari?status=${encodeURIComponent(curStatus)}${
      q ? `&q=${encodeURIComponent(q)}` : ""
    }`
  );
}
