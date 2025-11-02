// src/app/panel/turnuvalar/turnuva/[id]/players/actions.ts
"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import * as XLSX from "xlsx";

import { createRSCClient } from "@/lib/supabase/server";

/* ──────────────────────────────────────────────────────────────
   ROUTE & FLASH
   ────────────────────────────────────────────────────────────── */
const basePath = (tid: string) => `/panel/turnuvalar/turnuva/${tid}/players`;

async function flash(type: "success" | "error", text: string, path: string) {
  const store = await cookies(); // Next 15: async
  store.set("flash", JSON.stringify({ type, text }), {
    path,
    maxAge: 10,
    httpOnly: false,
  });
}

/* ──────────────────────────────────────────────────────────────
   TYPES & HELPERS
   ────────────────────────────────────────────────────────────── */
type RowIn = Record<string, any>;

type RowPrepared = {
  full_name: string;
  gender: "M" | "F" | null;
  birth_year: number | null;
  club_name: string | null;
  category: string | null;
  notes: string | null;
};

const normStr = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const stripDiacritics = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/İ/g, "I")
    .replace(/ı/g, "i");
const keyify = (s: string) => stripDiacritics(s).toLowerCase().replace(/\s+/g, " ").trim();

// Başlıkları haritalama (TR + EN geri uyumluluk)
function mapColumnKey(k: string): string {
  const kk = keyify(k);
  // Türkçe
  if (/(^| )ad(i|ı)? ve soyad(i|ı)?( |$)/.test(kk)) return "full_name";
  if (/^cinsiyet$/.test(kk)) return "gender";
  if (/dogum( )?tarihi/.test(kk)) return "birth_date_or_year";
  if (/^kul(ü|u)b(ü|u)$/.test(kk)) return "club_name";
  if (/^kategori$/.test(kk)) return "category";
  if (/^ili( )?kisal(t)?ma$/.test(kk)) return "province_short";
  if (/^ili$/.test(kk)) return "province";
  // EN
  if (/^full[_ ]?name$/.test(kk)) return "full_name";
  if (/^gender$/.test(kk)) return "gender";
  if (/^birth[_ ]?year$/.test(kk)) return "birth_year";
  if (/^club[_ ]?name$/.test(kk)) return "club_name";
  if (/^notes?$/.test(kk)) return "notes";
  return kk;
}

function parseGender(v: unknown): "M" | "F" | null {
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return null;

  const femaleTokens = new Set([
    "f",
    "female",
    "k",
    "kadın",
    "kadin",
    "kız",
    "kiz",
    "bayan",
    "woman",
    "women",
    "girl",
    "girls",
    "♀",
    "🚺",
    "w",
  ]);
  const maleTokens = new Set(["m", "male", "e", "erkek", "bay", "man", "men", "boy", "boys", "♂", "🚹"]);

  if (femaleTokens.has(s)) return "F";
  if (maleTokens.has(s)) return "M";
  return null;
}

function guessGenderFromText(v: unknown): "M" | "F" | null {
  const t = String(v ?? "").toLowerCase();
  if (!t) return null;
  if (/(kad[ıi]n|k[ıi]z|women?|girls?|♀|🚺)/.test(t)) return "F";
  if (/(erkek|men|boys?|♂|🚹)/.test(t)) return "M";
  return null;
}

function parseBirthYear(v: unknown): number | null {
  if (v == null || v === "") return null;

  // Excel serial number
  if (typeof v === "number" && isFinite(v)) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const ms = v * 24 * 60 * 60 * 1000;
    const d = new Date(excelEpoch.getTime() + ms);
    const y = d.getUTCFullYear();
    if (y >= 1900 && y <= new Date().getFullYear()) return y;
  }

  // JS Date
  if (v instanceof Date && !isNaN(v.getTime())) {
    return v.getUTCFullYear();
  }

  // Text: "2017-02-13", "2006", ...
  const s = String(v).trim();
  const m = s.match(/(\d{4})/);
  if (m) {
    const y = parseInt(m[1], 10);
    const nowY = new Date().getFullYear();
    if (y >= 1900 && y <= nowY) return y;
  }
  return null;
}

const foldKeyOf = (full_name: string, club_name: string | null) =>
  `${keyify(full_name)}|${club_name ? keyify(club_name) : ""}`;

/* ──────────────────────────────────────────────────────────────
   IMPORT PLAYERS FROM XLSX  (Flash tabanlı, turnuvalar rotası)
   ────────────────────────────────────────────────────────────── */
export async function importPlayersFromXlsx(formData: FormData) {
  "use server";

  const tournament_id = String(formData.get("tournament_id") || "");
  const file = formData.get("file") as File | null;
  const nextIn = String(formData.get("next") || "");
  const targetBase = nextIn || basePath(tournament_id);

  if (!tournament_id) {
    await flash("error", "Turnuva bilgisi eksik.", targetBase);
    redirect(targetBase);
  }
  if (!file) {
    await flash("error", "Dosya seçilmedi.", targetBase);
    redirect(targetBase);
  }

  // 1) XLSX oku
  let wb: XLSX.WorkBook;
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    wb = XLSX.read(buf, { type: "buffer" });
  } catch {
    await flash("error", "XLSX okunamadı.", targetBase);
    redirect(targetBase);
  }

  // 2) Sayfa: varsa "Players", yoksa ilk sayfa
  const sheetName = wb.SheetNames.includes("Players") ? "Players" : wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    await flash("error", "Çalışma sayfası bulunamadı.", targetBase);
    redirect(targetBase);
  }

  const rawRows = XLSX.utils.sheet_to_json<RowIn>(ws!, { defval: "", raw: true });

  // 3) Normalize
  const prepared = rawRows
    .map<RowPrepared | null>((row) => {
      const mapped: Record<string, any> = {};
      for (const [k, v] of Object.entries(row)) mapped[mapColumnKey(k)] = v;

      const full_name = normStr(mapped.full_name);
      if (!full_name) return null;

      const club_name = normStr(mapped.club_name) || null;

      const rawGender = mapped["gender"];
      let gender = parseGender(rawGender);
      if (!gender) {
        // Cinsiyet yoksa kategoriden/diğerlerinden tahmin
        gender =
          guessGenderFromText(mapped["category"]) ||
          guessGenderFromText(mapped["kategori"]) ||
          guessGenderFromText(mapped["division"]) ||
          guessGenderFromText(mapped["bracket"]) ||
          guessGenderFromText(mapped["group"]) ||
          null;
      }

      const birth_year =
        mapped.birth_year !== undefined && mapped.birth_year !== ""
          ? parseBirthYear(mapped.birth_year)
          : parseBirthYear(mapped.birth_date_or_year);

      const category = (normStr(mapped.category) || null) as string | null;

      const province = normStr(mapped.province);
      const province_short = normStr(mapped.province_short);
      const extraNotes: string[] = [];
      if (province) extraNotes.push(`İl:${province}`);
      if (province_short) extraNotes.push(`İlKod:${province_short}`);
      const notes = extraNotes.length ? extraNotes.join(" | ") : null;

      return { full_name, club_name, gender, birth_year, category, notes };
    })
    .filter(Boolean) as RowPrepared[];

  if (!prepared.length) {
    await flash("error", "Dosyada uygun veri bulunamadı.", targetBase);
    redirect(targetBase);
  }

  // 4) Var olanlar -> set
  const supabase = await createRSCClient();
  const { data: existing, error: exErr } = await supabase
    .from("tournament_players")
    .select("full_name, birth_year, club_name")
    .eq("tournament_id", tournament_id);

  if (exErr) {
    await flash("error", `Oyuncular alınamadı: ${exErr.message}`, targetBase);
    redirect(targetBase);
  }

  const existingSet = new Set<string>();
  for (const r of existing ?? []) {
    existingSet.add(
      foldKeyOf(String((r as any).full_name), (r as any).club_name as string | null) +
        "|" +
        String((r as any).birth_year ?? "")
    );
  }

  // 5) Insert listesi + sayaçlar
  let male = 0,
    female = 0,
    unknown = 0,
    skipped = 0,
    added = 0;
  const toInsert: any[] = [];

  for (const p of prepared) {
    if (p.gender === "M") male++;
    else if (p.gender === "F") female++;
    else unknown++;

    const k = foldKeyOf(p.full_name, p.club_name) + "|" + String(p.birth_year ?? "");
    if (existingSet.has(k)) {
      skipped++;
      continue;
    }
    existingSet.add(k);

    toInsert.push({
      tournament_id,
      full_name: p.full_name,
      gender: p.gender,
      birth_year: p.birth_year,
      club_name: p.club_name,
      category: p.category,
      notes: p.notes,
      status: "REGISTERED",
      source: "PRELIST",
    });
  }

  // 6) Toplu insert
  if (toInsert.length) {
    const { error: insErr, count } = await supabase
      .from("tournament_players")
      .insert(toInsert, { count: "exact" });
    if (insErr) {
      await flash("error", `Ekleme hatası: ${insErr.message}`, targetBase);
      redirect(targetBase);
    }
    added = count ?? toInsert.length;
  }

  // 7) Başarı özeti → flash + redirect
  await flash(
    "success",
    `İçe aktarma tamam. Eklendi: ${added} • Erkek: ${male} • Kadın: ${female} • Belirsiz: ${unknown} • Atlanan (zaten vardı): ${skipped}`,
    targetBase
  );
  redirect(targetBase);
}
