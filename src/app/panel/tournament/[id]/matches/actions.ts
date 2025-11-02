// src/app/panel/tournament/[id]/matches/actions.ts
"use server";

import { redirect } from "next/navigation";
import * as XLSX from "xlsx";

import { createRSCClient } from "@/lib/supabase/server";

/* ──────────────────────────────────────────────────────────────
   Helpers
   ────────────────────────────────────────────────────────────── */

const toStr = (v: unknown) => (v == null ? "" : String(v));

const norm = (s: string) =>
  s.replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim().toUpperCase();

/** "AKİF EMRE BUCAK (İST)" → "AKİF EMRE BUCAK" (sadece sondaki (...)) */
function stripNameTags(raw: string) {
  let s = raw ?? "";
  s = s.replace(/\s*\([^)]*\)\s*$/g, "");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

/** "Erkek/Male..." → M ; "Kadın/Women..." → F ; diğerleri → null */
function mapGenderToMF(raw?: string | null): "M" | "F" | null {
  if (!raw) return null;
  const s = norm(raw);
  const M = ["E","ERKEK","ERK","BAY","M","MALE","MAN","MEN","BOY","BOYS","ERKEKLER","ERKEK ÇOCUK"];
  const F = ["K","KADIN","KIZ","BAYAN","F","FEMALE","WOMAN","WOMEN","GIRL","GIRLS","KADINLAR","KIZ ÇOCUK"];
  if (M.includes(s)) return "M";
  if (F.includes(s)) return "F";
  return null;
}

function genderToDivision(g?: "M" | "F" | null): "MEN" | "WOMEN" | "MIXED" | "UNKNOWN" {
  if (g === "M") return "MEN";
  if (g === "F") return "WOMEN";
  return "UNKNOWN";
}

function scoreStrOf(s1?: string, s2?: string) {
  const a = Number.isFinite(Number(s1)) ? String(Number(s1)) : "";
  const b = Number.isFinite(Number(s2)) ? String(Number(s2)) : "";
  if (a === "" && b === "") return null;
  return `${a || 0}-${b || 0}`;
}

function parseNums(a?: string, b?: string): [number, number] | null {
  const x = Number(a);
  const y = Number(b);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return [x, y];
}

/** Başlık alias’ları — kesin eşleşme */
const HEAD_ALIASES = {
  TUR: ["TUR", "ROUND", "TURNUVA TURU"],
  P1: ["1.OYUNCU", "OYUNCU 1", "OYUNCU1", "PLAYER 1", "P1", "SOL OYUNCU", "LEFT"],
  P2: ["2.OYUNCU", "OYUNCU 2", "OYUNCU2", "PLAYER 2", "P2", "SAĞ OYUNCU", "RIGHT"],
  S1: ["SKOR1", "SCORE1", "SET1", "SKOR 1"],
  S2: ["SKOR2", "SCORE2", "SET2", "SKOR 2"],
  G:  ["CİNSİYET", "CINSIYET", "GENDER", "SEX", "KATEGORI"],
} as const;

function findColIdx(headers: string[], aliases: readonly string[]) {
  const H = headers.map(norm);
  for (const a of aliases.map(norm)) {
    const i = H.indexOf(a);
    if (i !== -1) return i;
  }
  return -1;
}

/** DB enum t_stage */
type TStage =
  | "GROUP" | "KNOCKOUT" | "PLAYOFF" | "FINAL"
  | "R64" | "R32" | "R16" | "R8" | "QF" | "SF" | "MAIN";

/** TUR sütununu DB enum'una map et */
function mapStage(raw?: string | null): TStage {
  if (!raw) return "GROUP";
  let s = raw.toString().toUpperCase().trim();
  s = s.replace(/\u00A0/g, " ").replace(/\s+/g, " ");

  // doğrudan enum etiketleri
  const direct = ["GROUP","KNOCKOUT","PLAYOFF","FINAL","R64","R32","R16","R8","QF","SF","MAIN"];
  if (direct.includes(s)) return s as TStage;

  // R64/R32/R16/R8
  if (/^R\s*64$/.test(s) || s === "64") return "R64";
  if (/^R\s*32$/.test(s) || s === "32") return "R32";
  if (/^R\s*16$/.test(s) || s === "16") return "R16";
  if (/^R\s*8$/.test(s)  || s === "8")  return "R8";

  // çeyrek/yarı/final varyantları
  if (["QF","QUARTER","QUARTERFINAL","QUARTER-FINAL","ÇEYREK","CEYREK"].includes(s)) return "QF";
  if (["SF","SEMI","SEMIFINAL","SEMI-FINAL","YARI","YARI FINAL","YARI FİNAL"].includes(s)) return "SF";
  if (["F","FINAL","FINALS"].includes(s)) return "FINAL";

  // grup / ana tablo
  if (["GRUP","GROUPS"].includes(s)) return "GROUP";
  if (["MAIN","MAIN DRAW","ANA","ANA TABLO","ANATABLO","MAIN TABLE"].includes(s)) return "MAIN";

  // eleme turu varyantları → KNOCKOUT
  if (s.includes("ELEME")) return "KNOCKOUT";
  if (["KNOCK OUT","ELIMINATION","ELIM"].includes(s)) return "KNOCKOUT";

  // bilinmeyen → GROUP
  return "GROUP";
}

type PlayerRow = { id: string; full_name: string; gender: "M" | "F" | null };

/* ──────────────────────────────────────────────────────────────
   Tekil server actions (UI formları)
   ────────────────────────────────────────────────────────────── */

export async function createMatchLocal(formData: FormData) {
  const tournament_id = String(formData.get("tournament_id") || "");
  const left_player_id = String(formData.get("left_player_id") || "") || null;
  const right_player_id = String(formData.get("right_player_id") || "") || null;

  if (!tournament_id || !left_player_id || !right_player_id) {
    redirect(`/panel/tournament/${tournament_id}/matches?err=${encodeURIComponent("Zorunlu alanlar eksik")}`);
  }
  if (left_player_id === right_player_id) {
    redirect(`/panel/tournament/${tournament_id}/matches?err=${encodeURIComponent("Aynı oyuncu karşı karşıya gelemez")}`);
  }

  const stage = mapStage(String(formData.get("stage") || "GROUP"));
  const round_no = formData.get("round_no") ? Number(formData.get("round_no")) : null;
  const group_name = String(formData.get("group_name") || "").trim() || null;
  const match_no = formData.get("match_no") ? Number(formData.get("match_no")) : null;
  const table_no = formData.get("table_no") ? Number(formData.get("table_no")) : null;
  const scheduled_at_raw = String(formData.get("scheduled_at") || "").trim();
  const scheduled_at = scheduled_at_raw ? new Date(scheduled_at_raw).toISOString() : null;

  const division = (String(formData.get("division") || "UNKNOWN").toUpperCase()) as
    | "MEN" | "WOMEN" | "MIXED" | "UNKNOWN";
  const status = (String(formData.get("status") || "SCHEDULED").toUpperCase()) as
    | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "WALKOVER" | "CANCELLED";

  const s1 = String(formData.get("score1") || "").trim();
  const s2 = String(formData.get("score2") || "").trim();
  const score_str = scoreStrOf(s1, s2);
  const winner_player_id =
    status === "COMPLETED"
      ? (() => {
          if (!score_str) return null;
          const [a, b] = score_str.split("-").map((x) => parseInt(x, 10));
          if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
          return a > b ? left_player_id : b > a ? right_player_id : null;
        })()
      : null;

  const supabase = await createRSCClient();
  const { error } = await supabase.from("tournament_matches").insert({
    tournament_id,
    stage,
    round_no,
    group_name,
    match_no,
    left_player_id,
    right_player_id,
    table_no,
    scheduled_at,
    division,
    status,
    score_str,
    winner_player_id,
  });

  if (error) {
    redirect(`/panel/tournament/${tournament_id}/matches?err=${encodeURIComponent(error.message)}`);
  }
  redirect(`/panel/tournament/${tournament_id}/matches?ok=created`);
}

export async function updateMatchLocal(formData: FormData) {
  const tournament_id = String(formData.get("tournament_id") || "");
  const id = String(formData.get("match_id") || "");
  const left_player_id = String(formData.get("left_player_id") || "") || null;
  const right_player_id = String(formData.get("right_player_id") || "") || null;

  if (!tournament_id || !id || !left_player_id || !right_player_id) {
    redirect(`/panel/tournament/${tournament_id}/matches?err=${encodeURIComponent("Zorunlu alanlar eksik")}`);
  }
  if (left_player_id === right_player_id) {
    redirect(`/panel/tournament/${tournament_id}/matches?err=${encodeURIComponent("Aynı oyuncu karşı karşıya gelemez")}`);
  }

  const stage = mapStage(String(formData.get("stage") || "GROUP"));
  const round_no = formData.get("round_no") ? Number(formData.get("round_no")) : null;
  const group_name = String(formData.get("group_name") || "").trim() || null;
  const match_no = formData.get("match_no") ? Number(formData.get("match_no")) : null;
  const table_no = formData.get("table_no") ? Number(formData.get("table_no")) : null;
  const scheduled_at_raw = String(formData.get("scheduled_at") || "").trim();
  const scheduled_at = scheduled_at_raw ? new Date(scheduled_at_raw).toISOString() : null;

  const division = (String(formData.get("division") || "UNKNOWN").toUpperCase()) as
    | "MEN" | "WOMEN" | "MIXED" | "UNKNOWN";
  const status = (String(formData.get("status") || "SCHEDULED").toUpperCase()) as
    | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "WALKOVER" | "CANCELLED";

  const s1 = String(formData.get("score1") || "").trim();
  const s2 = String(formData.get("score2") || "").trim();
  const score_str = scoreStrOf(s1, s2);
  const winner_player_id =
    status === "COMPLETED"
      ? (() => {
          if (!score_str) return null;
          const [a, b] = score_str.split("-").map((x) => parseInt(x, 10));
          if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
          return a > b ? left_player_id : b > a ? right_player_id : null;
        })()
      : null;

  const supabase = await createRSCClient();
  const { error } = await supabase
    .from("tournament_matches")
    .update({
      stage,
      round_no,
      group_name,
      match_no,
      left_player_id,
      right_player_id,
      table_no,
      scheduled_at,
      division,
      status,
      score_str,
      winner_player_id,
    })
    .eq("id", id)
    .eq("tournament_id", tournament_id);

  if (error) {
    redirect(`/panel/tournament/${tournament_id}/matches?err=${encodeURIComponent(error.message)}`);
  }
  redirect(`/panel/tournament/${tournament_id}/matches?ok=updated`);
}

export async function deleteMatchLocal(formData: FormData) {
  const tournament_id = String(formData.get("tournament_id") || "");
  const id = String(formData.get("match_id") || "");
  if (!tournament_id || !id) {
    redirect(`/panel/tournament/${tournament_id}/matches?err=${encodeURIComponent("Parametre eksik")}`);
  }
  const supabase = await createRSCClient();
  const { error } = await supabase
    .from("tournament_matches")
    .delete()
    .eq("id", id)
    .eq("tournament_id", tournament_id);

  if (error) {
    redirect(`/panel/tournament/${tournament_id}/matches?err=${encodeURIComponent(error.message)}`);
  }
  redirect(`/panel/tournament/${tournament_id}/matches?ok=deleted`);
}

/* ──────────────────────────────────────────────────────────────
   EXCEL: Toplu içe aktarma — Hızlı + winner_player_id + stage mapping
   ────────────────────────────────────────────────────────────── */

export async function importMatchesFromXlsx(formData: FormData) {
  const tournament_id = String(formData.get("tournament_id") || "");
  const next = String(formData.get("next") || `/panel/tournament/${tournament_id}/matches`);
  const autoAdd = toStr(formData.get("auto_add")) === "1";

  try {
    const file = formData.get("file") as File | null;
    if (!file) throw new Error("Excel dosyası seçilmedi.");

    const buf = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buf, { type: "buffer" });
    const sheetName = wb.SheetNames[0];
    const ws = wb.Sheets[sheetName];
    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true }) as any[][];

    if (!rows.length) throw new Error("Excel boş görünüyor.");
    const header = (rows[0] as string[]).map((h) => toStr(h));

    const ci = {
      tur: findColIdx(header, HEAD_ALIASES.TUR),
      p1:  findColIdx(header, HEAD_ALIASES.P1),
      p2:  findColIdx(header, HEAD_ALIASES.P2),
      s1:  findColIdx(header, HEAD_ALIASES.S1),
      s2:  findColIdx(header, HEAD_ALIASES.S2),
      g:   findColIdx(header, HEAD_ALIASES.G),
    };
    if (ci.p1 < 0 || ci.p2 < 0) {
      throw new Error("Excel başlıkları bulunamadı: 1.OYUNCU ve 2.OYUNCU zorunlu.");
    }

    // 1) RAM’de parse + normalize
    const samePlayerRows: number[] = [];
    const cleanNamePairs: Array<{
      line: number; left: string; right: string; s1: string; s2: string; g: "M"|"F"|null; stageTxt: string;
    }> = [];
    const uniqueNames = new Set<string>();

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] || [];
      const lineNo = i + 1;

      const raw1 = toStr(r[ci.p1]).trim();
      const raw2 = toStr(r[ci.p2]).trim();
      const left = stripNameTags(raw1);
      const right = stripNameTags(raw2);

      const s1 = ci.s1 >= 0 ? toStr(r[ci.s1]).trim() : "";
      const s2 = ci.s2 >= 0 ? toStr(r[ci.s2]).trim() : "";
      const g  = ci.g  >= 0 ? mapGenderToMF(toStr(r[ci.g]).trim()) : null;
      const stageTxt = ci.tur >= 0 ? toStr(r[ci.tur]).trim() : "";

      if (!left || !right) continue;
      if (norm(left) === norm(right)) { samePlayerRows.push(lineNo); continue; }

      cleanNamePairs.push({ line: lineNo, left, right, s1, s2, g, stageTxt });
      uniqueNames.add(norm(left));
      uniqueNames.add(norm(right));
    }

    if (samePlayerRows.length) {
      throw new Error(`Aynı maçta sol ve sağ oyuncu aynı kişi olamaz (satırlar: ${summarizeRows(samePlayerRows)}).`);
    }
    if (!cleanNamePairs.length) {
      throw new Error("Geçerli satır bulunamadı.");
    }

    const supabase = await createRSCClient();

    // 2) Mevcut oyuncuları tek sorguda çek
    const { data: existingPlayersRaw, error: qErr } = await supabase
      .from("tournament_players")
      .select("id, full_name, gender")
      .eq("tournament_id", tournament_id);
    if (qErr) throw qErr;

    // 3) isim → player map
    const playerMap = new Map<string, PlayerRow>(); // key = norm(full_name temiz)
    (existingPlayersRaw ?? []).forEach((p: any) => {
      playerMap.set(norm(stripNameTags(String(p.full_name || ""))), { id: p.id, full_name: p.full_name, gender: p.gender });
    });

    // 4) Eksik isimleri belirle
    const missingNorms: string[] = [];
    uniqueNames.forEach((keyNorm) => {
      if (!playerMap.has(keyNorm)) missingNorms.push(keyNorm);
    });

    // 5) autoAdd ise eksikleri toplu insert
    if (missingNorms.length && autoAdd) {
      const normToClean = new Map<string, string>();
      for (const { left, right } of cleanNamePairs) {
        const ln = norm(left), rn = norm(right);
        if (!normToClean.has(ln)) normToClean.set(ln, left);
        if (!normToClean.has(rn)) normToClean.set(rn, right);
      }

      const bulkRows = missingNorms.map((n) => ({
        tournament_id,
        full_name: normToClean.get(n) || n,
        status: "REGISTERED",
      }));

      const { data: inserted, error: insErr } = await supabase
        .from("tournament_players")
        .insert(bulkRows)
        .select("id, full_name, gender");
      if (insErr) throw insErr;

      (inserted ?? []).forEach((p: any) => {
        playerMap.set(norm(stripNameTags(String(p.full_name || ""))), { id: p.id, full_name: p.full_name, gender: p.gender });
      });
    }

    // autoAdd kapalıysa hâlâ eksik olanlar varsa satırlara bakıp hata ver
    if (missingNorms.length && !autoAdd) {
      const missLines: number[] = [];
      cleanNamePairs.forEach(({ line, left, right }) => {
        if (!playerMap.has(norm(left)) || !playerMap.has(norm(right))) missLines.push(line);
      });
      throw new Error(`Oyuncu bulunamadı (satırlar: ${summarizeRows(missLines)}). “Eksik oyuncuyu otomatik oluştur”u işaretleyin veya oyuncuları önce ekleyin.`);
    }

    // 6) Maç payload’u (kazanan hesaplı + stage mapping)
    const payload: any[] = [];
    for (const { left, right, s1, s2, g, stageTxt } of cleanNamePairs) {
      const L = playerMap.get(norm(left));
      const R = playerMap.get(norm(right));
      if (!L || !R) continue;

      const division = genderToDivision(g);
      const stage = mapStage(stageTxt);
      const score_str = scoreStrOf(s1, s2);

      let status: "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "WALKOVER" | "CANCELLED" = "SCHEDULED";
      let winner_player_id: string | null = null;

      const nums = parseNums(s1, s2);
      if (nums && nums[0] !== nums[1]) {
        status = "COMPLETED";
        winner_player_id = nums[0] > nums[1] ? L.id : R.id;
      } else {
        status = "SCHEDULED";
        winner_player_id = null;
      }

      payload.push({
        tournament_id,
        left_player_id: L.id,
        right_player_id: R.id,
        division,
        stage,
        status,
        score_str,
        winner_player_id,
      });
    }

    if (!payload.length) throw new Error("Kayıt oluşturulamadı: eşleşen oyuncu bulunamadı.");

    // 7) Toplu insert
    const { error: mErr } = await supabase.from("tournament_matches").insert(payload);
    if (mErr) throw mErr;

    const okMsg = `Yüklendi: ${payload.length} maç`;
    redirect(`${next}?ok=${encodeURIComponent(okMsg)}`);
  } catch (e: any) {
    // Next.js redirect istisnasını swallow etmeyelim
    const digest = e?.digest || e?.message;
    if (typeof digest === "string" && digest.includes("NEXT_REDIRECT")) {
      throw e;
    }
    const msg = e?.message || "Bilinmeyen hata";
    redirect(`${next}?err=${encodeURIComponent(msg)}`);
  }
}

function summarizeRows(arr: number[], max = 25) {
  const a = [...arr].sort((x, y) => x - y);
  if (a.length <= max) return a.join(", ");
  return `${a.slice(0, max).join(", ")} +${a.length - max} daha`;
}
