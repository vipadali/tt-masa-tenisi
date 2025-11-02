// @ts-nocheck
// supabase/functions/notify-tournament-request/index.ts
// Deno (Supabase Edge Function) — Brevo transactional e-mail sender
// requester_id verilirse auth.users üzerinden alıcı e-postayı service role ile çözer.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type EventKind = "created" | "approved" | "rejected";
type Payload = {
  event: EventKind;
  requester_id?: string;         // Tercih edilen yol: auth.users -> email
  to_email?: string | null;      // Fallback
  to_name?: string | null;
  tournament_name?: string | null;
  request_id?: string | null;
  panel_link?: string | null;
  reason?: string | null;       // 👈 eklendi (rejected için)
  admin_note?: string | null;   // 👈 eklendi (approved için opsiyonel)
};

// ── Env
const SUPABASE_URL               = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY  = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const BREVO_API_KEY              = Deno.env.get("BREVO_API_KEY") || "";
const FROM_EMAIL                 = Deno.env.get("BREVO_FROM_EMAIL") || "";
const FROM_NAME                  = Deno.env.get("BREVO_FROM_NAME") || "TT Masa Tenisi Platformu";

const FN_SECRET                  = Deno.env.get("FUNCTION_SECRET") || "";

// Template IDs
const TPL_CREATED                = Deno.env.get("BREVO_TEMPLATE_CREATED_ID")  || "";
const TPL_APPROVED               = Deno.env.get("BREVO_TEMPLATE_APPROVED_ID") || "";
const TPL_REJECTED               = Deno.env.get("BREVO_TEMPLATE_REJECTED_ID") || "";

// Optional BCC (ör. SuperAdmin)
const ADMIN_NOTIFY               = Deno.env.get("ADMIN_NOTIFY_EMAIL") || "";

// Supabase admin client (auth.users erişimi için)
const admin = (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY)
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  : null;

// requester_id varsa kullanıcı e-postasını çöz, yoksa payload.to_email kullan
async function resolveRecipient(p: Payload): Promise<{ email: string; name?: string }> {
  if (admin && p.requester_id) {
    try {
      const { data, error } = await admin.auth.admin.getUserById(p.requester_id);
      const email = data?.user?.email;
      if (!error && email) return { email, name: p.to_name ?? undefined };
    } catch (e) {
      console.error("[resolveRecipient] requester lookup error:", e);
    }
  }
  if (p.to_email) return { email: p.to_email, name: p.to_name ?? undefined };
  throw new Error("No recipient email could be resolved");
}

serve(async (req) => {
  try {
    // (Opsiyonel) CORS/health
    if (req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" },
      });
    }
    if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

    // Basit shared secret kontrolü
    const secret = req.headers.get("x-function-secret") || "";
    if (!FN_SECRET || secret !== FN_SECRET) return new Response("Forbidden", { status: 403 });

    // Zorunlu env kontrolü
    if (!BREVO_API_KEY || !FROM_EMAIL) return new Response("Server misconfigured (env)", { status: 500 });

    const body = (await req.json()) as Payload;
    const event = body.event;
    if (!["created", "approved", "rejected"].includes(event)) {
      return new Response("Invalid event", { status: 400 });
    }

    // Alıcıyı belirle
    const { email, name } = await resolveRecipient(body);

    // Template seç
    const templateIdMap: Record<EventKind, string> = {
      created: TPL_CREATED,
      approved: TPL_APPROVED,
      rejected: TPL_REJECTED,
    };
    const templateId = templateIdMap[event];
    if (!templateId) return new Response("Template not configured", { status: 500 });

    // Brevo payload
    const brevoPayload = {
      to: [{ email, name }],
      bcc: ADMIN_NOTIFY ? [{ email: ADMIN_NOTIFY }] : undefined,
      templateId: Number(templateId),
      params: {
        to_name: body.to_name ?? "",
        tournament_name: body.tournament_name ?? "",
        request_id: body.request_id ?? "",
        panel_link: body.panel_link ?? "",
        reason:         body.reason ?? "",       // 👈 yeni param (rejected şablonu için)
        admin_note:     body.admin_note ?? "",   // 👈 yeni param (approved şablonu için)
      },
      sender: { email: FROM_EMAIL, name: FROM_NAME },
      headers: { "X-Mail-Tag": `tour_${event}` },
    };

    // Gönder
    const resp = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": BREVO_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify(brevoPayload),
    });

    const text = await resp.text();
    if (!resp.ok) {
      console.error("[brevo error]", resp.status, text);
      return new Response(`brevo error ${resp.status}: ${text}`, { status: 502 });
    }

    return new Response(JSON.stringify({ ok: true, status: "sent" }), {
      headers: {
        "content-type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (e) {
    console.error("[internal error]", e);
    return new Response("Internal error", { status: 500 });
  }
});
