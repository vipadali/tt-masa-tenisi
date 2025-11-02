// src/app/panel/turnuvalar/turnuva/[id]/rankings/actions.ts
"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import * as XLSX from "xlsx";

import { createRSCClient } from "@/lib/supabase/server";

/* ───────── Types & helpers ───────── */

type Div = "MEN" | "WOMEN" | "MIXED" | "UNKNOWN";
type Gender = "M" | "F" | null;

const norm = (v: unknown) => String(v ?? "").trim();
const ascii = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/İ/g, "I").replace(/ı/g, "i");
const keyify = (s: string) => ascii(s).toLowerCase().replace(/\s+/g, " ").trim();

/** "AKİF EMRE BUCAK (İST)" -> "AKİF EMRE BUCAK" */
function cleanFullName(name: string): string {
  return name
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s*\[[^\]]*]\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Excel başlığı -> alan adı (senin şablona göre + esnek TR/EN varyantlar) */
function mapCol(k: string): string {
  const kk = keyify(k);

  // Senin şablon
  if (/^(siralama|sıralama|sira|sıra|rank|position)$/.test(kk)) return "rank_no";
  if (/^(ad(ı|i)? ve soyad(ı|i)?|adsoyad|adısoyadı|adi soyadi|oyuncu|full[_ ]?name|isim)$/.test(kk))
    return "full_name";
  if (/^(kul(u|ü)p(ü)?|kulubu|kulubu|klup|kulup|club)$/.test(kk)) return "club_name";
  if (/^(il(i)?|şehir|sehir|city)$/.test(kk)) return "city";
  if (/^(cinsiyet|gender|kategori|division)$/.test(kk)) return "division";

  // Opsiyoneller (varsa al)
  if (/^(puan|points?)$/.test(kk)) return "points";
  if (/^(onay|dogruland[ıi]|doğruland[ıi]|verified)$/.test(kk)) return "verified";

  return kk;
}

function parseIntOrNull(v: unknown): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}
function parseNumberOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function mapDivision(v: unknown): Div {
  const s = keyify(String(v ?? ""));
  if (!s) return "UNKNOWN";
  if (/(erkek|e|m|men|boys?)/.test(s)) return "MEN";
  if (/(kad[ıi]n|k[ıi]z|k|f|women?|girls?)/.test(s)) return "WOMEN";
  if (/(karma|mixed)/.test(s)) return "MIXED";
  return "UNKNOWN";
}
const genderFromDivision = (d: Div): Gender => (d === "MEN" ? "M" : d === "WOMEN" ? "F" : null);

async function setFlash(type: "success" | "error", text: string, path = "/") {
  const store = await cookies(); // Next 15: cookies() async
  store.set("flash", JSON.stringify({ type, text }), {
    path,
    maxAge: 10,
    httpOnly: false,
  });
}

/* ───────── IMPORT EXCEL ───────── */

export async function importRankingsFromXlsx(formData: FormData) {
  "use server";

  const tournament_id = String(formData.get("tournament_id") || "");
  const file = formData.get("file") as File | null;
  const autoAdd = formData.get("auto_add") ? true : false;
  const next = `/panel/turnuvalar/turnuva/${tournament_id}/rankings`;

  if (!tournament_id || !file) {
    await setFlash("error", "Turnuva ya da dosya bilgisi eksik.", next);
    redirect(next);
  }

  // 1) XLSX oku
  let wb: XLSX.WorkBook;
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    wb = XLSX.read(buf, { type: "buffer" });
  } catch {
    await setFlash("error", "XLSX okunamadı.", next);
    redirect(next);
  }

  // 2) Uygun sayfa (Rankings / Sıralama gibi) yoksa ilk sayfa
  const preferred =
    wb.SheetNames.find((s) => /rank|s[ıi]ralama/i.test(s)) || wb.SheetNames[0];
  const ws = wb.Sheets[preferred];
  if (!ws) {
    await setFlash("error", "Çalışma sayfası bulunamadı.", next);
    redirect(next);
  }

  const raw = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: "", raw: true });
  if (!raw.length) {
    await setFlash("error", "Excel’de satır bulunamadı.", next);
    redirect(next);
  }

  // 3) Oyuncuları çek: cleanFullName(key) -> id, gender
  const supabase = await createRSCClient();
  const { data: players, error: pErr } = await supabase
    .from("tournament_players")
    .select("id, full_name, gender")
    .eq("tournament_id", tournament_id);

  if (pErr) {
    await setFlash("error", `Oyuncular alınamadı: ${pErr.message}`, next);
    redirect(next);
  }

  const nameToId = new Map<string, { id: string; gender: Gender }>();
  (players ?? []).forEach((p: any) =>
    nameToId.set(keyify(cleanFullName(p.full_name)), { id: p.id, gender: p.gender as Gender })
  );

  type Prepared = {
    full_name: string;
    player_id: string | null;
    rank_no: number;
    points: number | null;
    club_name: string | null;
    city: string | null;
    division: Div;
    verified: boolean;
  };

  const prepared: Prepared[] = [];
  const missingNameRows: number[] = [];
  const missingRankRows: number[] = [];

  // 4) Satırları normalize et
  raw.forEach((r0, idx) => {
    const r: Record<string, any> = {};
    for (const [k, v] of Object.entries(r0)) r[mapCol(k)] = v;

    const full_name_raw = cleanFullName(norm(r.full_name));
    const rank_no = parseIntOrNull(r.rank_no);
    const points = parseNumberOrNull(r.points);
    const club_name = (norm(r.club_name) || null) as string | null;
    const city = (norm(r.city) || null) as string | null;
    const division = r.division ? mapDivision(r.division) : "UNKNOWN";
    const verified = r.verified ? /^(1|true|evet|ok)$/i.test(String(r.verified)) : false;

    if (!full_name_raw) {
      missingNameRows.push(idx + 2);
      return;
    }
    if (rank_no == null) {
      missingRankRows.push(idx + 2);
      return;
    }

    const hit = nameToId.get(keyify(full_name_raw)) || null;

    prepared.push({
      full_name: full_name_raw,
      player_id: hit?.id ?? null,
      rank_no,
      points,
      club_name,
      city,
      division,
      verified,
    });
  });

  if (!prepared.length) {
    await setFlash("error", "Geçerli satır bulunamadı.", next);
    redirect(next);
  }
  if (missingNameRows.length || missingRankRows.length) {
    const msg = [
      missingNameRows.length ? `İsim eksik satırlar: ${missingNameRows.join(", ")}` : "",
      missingRankRows.length ? `Sıra eksik satırlar: ${missingRankRows.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join(" — ");
    await setFlash("error", msg || "Zorunlu alanlar eksik.", next);
    redirect(next);
  }

  // 5) Eksik oyuncular -> opsiyonel oluştur (gender'ı division'dan yaz)
  if (prepared.some((p) => !p.player_id)) {
    if (!autoAdd) {
      const countMissing = prepared.filter((p) => !p.player_id).length;
      await setFlash(
        "error",
        `Listede ${countMissing} oyuncu bulunamadı. "Eksik oyuncuyu otomatik oluştur" seçeneğini işaretleyin ya da isimleri düzeltin.`,
        next
      );
      redirect(next);
    }

    // İsim -> istenen gender (division'a göre)
    const desiredGenderByName = new Map<string, Gender>();
    prepared.forEach((p) => {
      if (!p.player_id) {
        const k = keyify(cleanFullName(p.full_name));
        const g = genderFromDivision(p.division);
        if (g && !desiredGenderByName.has(k)) desiredGenderByName.set(k, g);
      }
    });

    // Unique isim seti
    const toCreate = Array.from(
      new Map(
        prepared
          .filter((p) => !p.player_id)
          .map((x) => [keyify(cleanFullName(x.full_name)), { full_name: x.full_name }])
      ).values()
    );

    if (toCreate.length) {
      const { data: created, error: cErr } = await supabase
        .from("tournament_players")
        .insert(
          toCreate.map((x) => ({
            tournament_id,
            full_name: cleanFullName(x.full_name),
            gender: desiredGenderByName.get(keyify(cleanFullName(x.full_name))) ?? null,
            source: "PRELIST",
            status: "REGISTERED",
          }))
        )
        .select("id, full_name, gender");

      if (cErr) {
        await setFlash("error", `Oyuncu oluşturma hatası: ${cErr.message}`, next);
        redirect(next);
      }
      (created ?? []).forEach((p: any) =>
        nameToId.set(keyify(cleanFullName(p.full_name)), { id: p.id, gender: p.gender as Gender })
      );
      // player_id'leri doldur
      prepared.forEach((x) => {
        if (!x.player_id) x.player_id = nameToId.get(keyify(cleanFullName(x.full_name)))?.id ?? null;
      });
    }
  }

  // 6) Mevcut oyuncularda gender NULL ise, division'dan set et (MEN→M, WOMEN→F)
  const playerGenderById = new Map<string, Gender>();
  (players ?? []).forEach((p: any) => playerGenderById.set(p.id, (p.gender ?? null) as Gender));

  const maleIds = new Set<string>();
  const femaleIds = new Set<string>();

  prepared.forEach((p) => {
    if (!p.player_id) return;
    const want = genderFromDivision(p.division);
    if (!want) return;
    const current = playerGenderById.get(p.player_id) ?? null;
    if (current == null) {
      if (want === "M") maleIds.add(p.player_id);
      else if (want === "F") femaleIds.add(p.player_id);
    }
  });

  if (maleIds.size) {
    await supabase.from("tournament_players").update({ gender: "M" }).in("id", Array.from(maleIds));
  }
  if (femaleIds.size) {
    await supabase.from("tournament_players").update({ gender: "F" }).in("id", Array.from(femaleIds));
  }

  // 7) UPSERT (uniq: tournament_id, player_id, division)
  const upserts = prepared.map((p) => ({
    tournament_id,
    player_id: p.player_id!,
    division: p.division,
    rank_no: p.rank_no,
    points: p.points,
    club_name: p.club_name,
    city: p.city,
    verified: p.verified,
  }));

  const { error: uErr, count } = await supabase
    .from("tournament_rankings")
    .upsert(upserts, {
      onConflict: "tournament_id,player_id,division",
      ignoreDuplicates: false,
      count: "exact",
    });

  if (uErr) {
    await setFlash("error", `Kayıt işlemi başarısız: ${uErr.message}`, next);
    redirect(next);
  }

  await setFlash("success", `Excel içe aktarma tamam: ${count ?? upserts.length} satır işlendi.`, next);
  redirect(next);
}

/* ───────── Tekil güncelle/sil ───────── */

export async function updateRanking(formData: FormData) {
  "use server";
  const tournament_id = String(formData.get("tournament_id") || "");
  const ranking_id = String(formData.get("ranking_id") || "");
  const rank_no = parseIntOrNull(formData.get("rank_no"));
  const points = parseNumberOrNull(formData.get("points"));

  const next = `/panel/turnuvalar/turnuva/${tournament_id}/rankings`;
  if (!tournament_id || !ranking_id) {
    await setFlash("error", "Parametre eksik.", next);
    redirect(next);
  }

  const supabase = await createRSCClient();
  const { error } = await supabase
    .from("tournament_rankings")
    .update({ rank_no, points })
    .eq("id", ranking_id)
    .eq("tournament_id", tournament_id);

  if (error) {
    await setFlash("error", `Güncelleme hatası: ${error.message}`, next);
    redirect(next);
  }
  await setFlash("success", "Kayıt güncellendi.", next);
  redirect(next);
}

export async function deleteRanking(formData: FormData) {
  "use server";
  const tournament_id = String(formData.get("tournament_id") || "");
  const ranking_id = String(formData.get("ranking_id") || "");
  const next = `/panel/turnuvalar/turnuva/${tournament_id}/rankings`;
  if (!tournament_id || !ranking_id) {
    await setFlash("error", "Parametre eksik.", next);
    redirect(next);
  }

  const supabase = await createRSCClient();
  const { error } = await supabase
    .from("tournament_rankings")
    .delete()
    .eq("id", ranking_id)
    .eq("tournament_id", tournament_id);

  if (error) {
    await setFlash("error", `Silme hatası: ${error.message}`, next);
    redirect(next);
  }
  await setFlash("success", "Kayıt silindi.", next);
  redirect(next);
}
