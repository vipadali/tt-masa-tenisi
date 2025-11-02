// @ts-nocheck
// supabase/functions/notify-club-request/index.ts
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "http://localhost:3000", // DEV: prod'da kendi domainin
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-function-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function sendMail(data: any) {
  const API_KEY = Deno.env.get("BREVO_API_KEY");
  // hedef adres: SENDEKI İSİM
  const TARGET_EMAIL =
    Deno.env.get("ADMIN_NOTIFY_EMAIL") ||
    Deno.env.get("TARGET_EMAIL") || // opsiyonel alias
    "";
  // gönderici adres: SENDEKI İSİM
  const SENDER_EMAIL =
    Deno.env.get("BREVO_FROM_EMAIL") ||
    Deno.env.get("SENDER_EMAIL") || // opsiyonel alias
    "";

  if (!API_KEY) throw new Error("BREVO_API_KEY not configured.");
  if (!TARGET_EMAIL) throw new Error("ADMIN_NOTIFY_EMAIL not configured.");
  if (!SENDER_EMAIL) throw new Error("BREVO_FROM_EMAIL not configured or not verified.");

  const subject = `Yeni Kulüp Talebi: ${data.club_name ?? "(isim yok)"}`;
  const html = `
    <h2>Yeni Kulüp Talebi</h2>
    <p><b>Kulüp:</b> ${data.club_name ?? "-"}</p>
    <p><b>İsim:</b> ${data.contact_name ?? "-"}</p>
    <p><b>E-posta:</b> ${data.contact_email ?? "-"}</p>
    <p><b>Telefon:</b> ${data.phone ?? "-"}</p>
    <p><b>Açıklama:</b><br>${data.notes ?? "-"}</p>
  `;

  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": API_KEY,
    },
    body: JSON.stringify({
      sender: { name: "Masa Tenisi Platformu", email: SENDER_EMAIL },
      to: [{ email: TARGET_EMAIL }],
      replyTo: data.contact_email ? { email: String(data.contact_email) } : undefined,
      subject,
      htmlContent: html,
    }),
  });

  const text = await r.text();
  console.log("Brevo status:", r.status, "response:", text);
  if (!r.ok) throw new Error(`Brevo send failed: ${r.status} ${text}`);
  try { return JSON.parse(text); } catch { return { raw: text }; }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Opsiyonel: extra secret kontrolü (JWT zaten Supabase tarafından doğrulanır)
  const secret = Deno.env.get("FUNCTION_SECRET");
  const h = req.headers.get("x-function-secret");
  if (secret && h !== secret) {
    return new Response("Forbidden", { status: 403, headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const result = await sendMail(body);
    return new Response(JSON.stringify({ ok: true, data: result }), {
      status: 200,
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: String(err?.message ?? err) }), {
      status: 400,
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }
});
