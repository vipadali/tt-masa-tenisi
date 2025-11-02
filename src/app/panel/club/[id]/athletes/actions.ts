//src\app\panel\club\[id]\athletes\actions.ts
"use server";

import { redirect } from "next/navigation";
import * as XLSX from "xlsx";

import { createRSCClient } from "@/lib/supabase/server";

/* ---------------- helpers ---------------- */
const S = (v: any): string => (typeof v === "string" ? v.trim() : String(v ?? "").trim());
const I = (v: any): number | null => {
  const s = S(v).replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.trunc(n) : null;
};
// actions.ts içindeki helper'ı şu şekilde değiştir
function toGender(v: any): "MALE" | "FEMALE" | null {
  const raw = (typeof v === "string" ? v : String(v ?? "")).trim().toLowerCase();
  if (!raw) return null;
  const t = raw.replace(/\s+/g, "").replace(/ı/g, "i"); // kadın -> kadin
  if (t === "m" || t === "male" || t.startsWith("erkek")) return "MALE";
  if (t === "f" || t === "female" || t.startsWith("kadin") || t.startsWith("kadın")) return "FEMALE";
  return null; // tanımıyorsak boş bırak
}

const toStatus = (v: any): string => {
  const t = S(v).toLowerCase();
  if (!t) return "ACTIVE";
  if (t.startsWith("p") || t.startsWith("inac") || t === "pasif" || t === "inactive") return "INACTIVE";
  return "ACTIVE";
};
const pick = (r: any, keys: string[]) => {
  for (const k of keys) {
    const v = r[k] ?? r[k.toLowerCase()] ?? r[k.toUpperCase()];
    if (v !== undefined && v !== null && String(v).trim() !== "") return v;
  }
  return "";
};

/* ============ CREATE (Yeni Sporcu) ============ */
export async function createAthlete(fd: FormData) {
  const club_id = S(fd.get("club_id"));
  const full_name = S(fd.get("full_name"));
  if (!club_id) redirect("/panel");
  if (!full_name) {
    redirect(`/panel/club/${club_id}/athletes/new?error=${encodeURIComponent("Ad Soyad zorunludur.")}`);
  }

  const supabase = await createRSCClient();
  const payload = {
    club_id,
    full_name,
    gender: toGender(fd.get("gender")),
    category: S(fd.get("category")) || null,
    birth_year: I(fd.get("birth_year")),
    license_no: S(fd.get("license_no")) || null,
    rating: I(fd.get("rating")) ?? 0,
    status: toStatus(fd.get("status")),
    photo_url: S(fd.get("photo_url")) || null,
    notes: S(fd.get("notes")) || null,
  };

  const { data, error } = await supabase.from("club_athletes").insert(payload).select("id").single();
  if (error) {
    redirect(`/panel/club/${club_id}/athletes/new?error=${encodeURIComponent(error.message)}`);
  }
  redirect(`/panel/club/${club_id}/athletes/${data!.id}/edit?ok=1`);
}

/* ============ UPDATE (Düzenle) ============ */
export async function updateAthlete(fd: FormData) {
  const id = S(fd.get("id"));
  const club_id = S(fd.get("club_id"));
  if (!id || !club_id) redirect("/panel");

  const supabase = await createRSCClient();
  const payload = {
    full_name: S(fd.get("full_name")),
    gender: toGender(fd.get("gender")),
    category: S(fd.get("category")) || null,
    birth_year: I(fd.get("birth_year")),
    license_no: S(fd.get("license_no")) || null,
    rating: I(fd.get("rating")) ?? 0,
    status: toStatus(fd.get("status")),
    photo_url: S(fd.get("photo_url")) || null,
    notes: S(fd.get("notes")) || null,
    updated_at: new Date().toISOString(),
  };

  if (!payload.full_name) {
    redirect(`/panel/club/${club_id}/athletes/${id}/edit?error=${encodeURIComponent("Ad Soyad zorunludur.")}`);
  }

  const { error } = await supabase.from("club_athletes").update(payload).eq("id", id).eq("club_id", club_id);
  if (error) {
    redirect(`/panel/club/${club_id}/athletes/${id}/edit?error=${encodeURIComponent(error.message)}`);
  }
  redirect(`/panel/club/${club_id}/athletes/${id}/edit?ok=1`);
}

/* ============ DELETE (Sil) ============ */
export async function deleteAthlete(fd: FormData) {
  const id = S(fd.get("id"));
  const club_id = S(fd.get("club_id"));
  if (!id || !club_id) redirect("/panel");

  const supabase = await createRSCClient();
  const { error } = await supabase.from("club_athletes").delete().eq("id", id).eq("club_id", club_id);
  if (error) {
    redirect(`/panel/club/${club_id}/athletes/${id}/edit?error=${encodeURIComponent(error.message)}`);
  }
  redirect(`/panel/club/${club_id}/athletes?ok=1`);
}

/* ============ IMPORT (Excel) ============ */
export async function importAthletesFromXlsx(formData: FormData) {
  const club_id = S(formData.get("club_id"));
  const file = formData.get("file") as File | null;

  if (!club_id) redirect("/panel");
  if (!file) redirect(`/panel/club/${club_id}/athletes?error=${encodeURIComponent("Dosya seçilmedi.")}`);

  // Excel'i oku (ilk sheet)
  let rows: any[] = [];
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buf, { type: "buffer" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(ws, { defval: "" }) as any[];
  } catch (e: any) {
    redirect(
      `/panel/club/${club_id}/athletes?error=${encodeURIComponent("Excel okunamadı: " + (e?.message || e))}`,
    );
  }
  if (!rows.length) {
    redirect(`/panel/club/${club_id}/athletes?error=${encodeURIComponent("Excel dosyasında satır yok.")}`);
  }

  const supabase = await createRSCClient();

  let ok = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;

  for (const r of rows) {
    const full_name = S(pick(r, ["full_name", "name", "ad soyad", "ad", "fullname"]));
    if (!full_name) {
      skipped++;
      continue;
    }

    const license_no = S(pick(r, ["license_no", "licence", "lisans", "lisans no"])) || null;
    const payload: Record<string, any> = {
      club_id,
      full_name,
      gender: toGender(pick(r, ["gender", "cinsiyet"])) ?? null,
      category: S(pick(r, ["category", "kategori"])) || null,
      birth_year: I(pick(r, ["birth_year", "dogum", "doğum yılı"])),
      license_no,
      rating: I(pick(r, ["rating", "puan"])) ?? 0,
      status: toStatus(pick(r, ["status", "durum"])),
      photo_url: S(pick(r, ["photo_url", "foto url"])) || null,
      notes: S(pick(r, ["notes", "not", "aciklama", "açıklama"])) || null,
    };

    try {
      if (license_no) {
        // Aynı kulüp + lisans varsa UPDATE, yoksa INSERT
        const { data: existing, error: findErr } = await supabase
          .from("club_athletes")
          .select("id")
          .eq("club_id", club_id)
          .eq("license_no", license_no)
          .maybeSingle();

        if (findErr) {
          failed++;
          continue;
        }

        if (existing?.id) {
          const { error: upErr } = await supabase
            .from("club_athletes")
            .update({
              full_name: payload.full_name,
              gender: payload.gender,
              category: payload.category,
              birth_year: payload.birth_year,
              rating: payload.rating,
              status: payload.status,
              photo_url: payload.photo_url,
              notes: payload.notes,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existing.id);
          if (upErr) failed++;
          else updated++;
          continue;
        }
      }

      // Insert (lisans yoksa ya da eşleşme bulunamadıysa)
      const { error } = await supabase.from("club_athletes").insert(payload);
      if (error) failed++;
      else ok++;
    } catch {
      failed++;
    }
  }

  redirect(`/panel/club/${club_id}/athletes?ok=${ok}&updated=${updated}&skipped=${skipped}&failed=${failed}`);
}
