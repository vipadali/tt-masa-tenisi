import { NextResponse } from "next/server";

import { createRSCClient } from "@/lib/supabase/server";

const EDGE_URL =
  "https://ujfpbhukkyskbyblvzym.supabase.co/functions/v1/notify-club-request";

function toStr(v: unknown) {
  if (v == null) return null;
  if (typeof v === "string") return v.trim() || null;
  return String(v).trim() || null;
}

export async function POST(req: Request) {
  try {
    const supabase = await createRSCClient();

    // --- Body'yi türüne göre al (JSON veya FormData) ---
    const ct = req.headers.get("content-type") || "";
    let b: any = {};
    let file: File | null = null;

    if (ct.includes("multipart/form-data")) {
      const fd = await req.formData();
      fd.forEach((v, k) => {
        if (v instanceof File) {
          if (v.size > 0) file = v; // şimdilik sadece al, kaydetmiyoruz
        } else {
          b[k] = v;
        }
      });
    } else if (ct.includes("application/json")) {
      b = await req.json();
    } else {
      // emin olmak için son bir deneme
      try {
        b = await req.json();
      } catch {
        const fd = await req.formData();
        fd.forEach((v, k) => {
          if (!(v instanceof File)) b[k] = v;
        });
      }
    }

    // --- Alanları normalize et (senin şemanla eşleşecek şekilde) ---
    const insertPayload = {
      requested_name: toStr(b.requested_name ?? b.club_name),
      applicant_role: toStr(b.applicant_role),
      website_url: toStr(b.website_url),
      applicant_full_name: toStr(b.applicant_full_name ?? b.contact_name),
      email: toStr(b.email ?? b.contact_email),
      phone: toStr(b.phone),
      city: toStr(b.city),
      district: toStr(b.district),
      about: toStr(b.about ?? b.notes),
      // file varsa ileride Storage'a koymak için kullanabilirsin
    };

    if (!insertPayload.requested_name) {
      return NextResponse.json(
        { ok: false, error: "Kulüp adı zorunlu." },
        { status: 400 }
      );
    }

    // --- DB insert ---
    const { data, error } = await supabase
      .from("club_requests")
      .insert(insertPayload)
      .select("*")
      .single();

    if (error) throw error;

    // --- Mail bildirimi (fire-and-forget; UI beklemesin) ---
    try {
      void fetch(EDGE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          club_name: data.requested_name,
          applicant_role: data.applicant_role,
          contact_name: data.applicant_full_name,
          contact_email: data.email,
          phone: data.phone,
          city: data.city,
          district: data.district,
          website_url: data.website_url,
          notes: data.about,
          created_at: data.created_at,
        }),
      });
    } catch {
      // mail hatası kayıt akışını bozmasın
    }

    return NextResponse.json({ ok: true, id: data.id });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: String(e?.message ?? e) },
      { status: 400 }
    );
  }
}
