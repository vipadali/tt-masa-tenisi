// src/app/panel/turnuvalar/turnuva/[id]/matches/page.tsx
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";

import { importMatchesFromXlsx } from "./actions";

import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Maçlar" };

/* ──────────────────────────────────────────────────────────────
   HELPERS
   ────────────────────────────────────────────────────────────── */
function scoreStrOf(s1?: string, s2?: string) {
  const a = Number.isFinite(Number(s1)) ? String(Number(s1)) : "";
  const b = Number.isFinite(Number(s2)) ? String(Number(s2)) : "";
  if (a === "" && b === "") return null;
  return `${a || 0}-${b || 0}`;
}
function winnerFromScore(score: string | null, leftId: string | null, rightId: string | null) {
  if (!score) return null;
  const [a, b] = score.split("-").map((x) => parseInt(x, 10));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (a > b) return leftId;
  if (b > a) return rightId;
  return null;
}
const matchesBase = (tid: string) => `/panel/turnuvalar/turnuva/${tid}/matches`;
function safeRedirect(target: string | null | undefined, fallback: string) {
  try {
    if (!target) return fallback;
    if (target.startsWith("/")) return target;                 // absolute path
    if (target.startsWith("?")) return `${fallback.split("?")[0]}${target}`; // keep current path + qs
    return fallback;
  } catch {
    return fallback;
  }
}

/* ──────────────────────────────────────────────────────────────
   SERVER ACTIONS (tekil ekle / güncelle / sil) — export YOK
   ────────────────────────────────────────────────────────────── */

// Maç ekle -> ok=created
async function createMatchLocal(formData: FormData) {
  "use server";
  const tournament_id = String(formData.get("tournament_id") || "");
  const left_player_id = String(formData.get("left_player_id") || "") || null;
  const right_player_id = String(formData.get("right_player_id") || "") || null;
  const return_to_raw = String(formData.get("return_to") || "");

  const base = matchesBase(tournament_id);

  if (!tournament_id || !left_player_id || !right_player_id) {
    redirect(`${base}?err=${encodeURIComponent("Zorunlu alanlar eksik")}`);
  }
  if (left_player_id === right_player_id) {
    redirect(`${base}?err=${encodeURIComponent("Aynı oyuncu karşı karşıya gelemez")}`);
  }

  const stage = (String(formData.get("stage") || "GROUP").toUpperCase()) as
    | "GROUP" | "KNOCKOUT" | "PLAYOFF" | "FINAL" | "R64" | "R32" | "R16" | "QF" | "SF";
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
  const winner_player_id = status === "COMPLETED"
    ? winnerFromScore(score_str, left_player_id, right_player_id)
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

  const target = safeRedirect(return_to_raw, `${base}?ok=created`);
  revalidatePath(base);

  if (error) {
    redirect(`${base}?err=${encodeURIComponent(error.message)}`);
  }
  redirect(target);
}

// Maç güncelle -> ok=updated
async function updateMatchLocal(formData: FormData) {
  "use server";
  const tournament_id = String(formData.get("tournament_id") || "");
  const id = String(formData.get("match_id") || "");
  const left_player_id = String(formData.get("left_player_id") || "") || null;
  const right_player_id = String(formData.get("right_player_id") || "") || null;
  const return_to_raw = String(formData.get("return_to") || "");

  const base = matchesBase(tournament_id);

  if (!tournament_id || !id || !left_player_id || !right_player_id) {
    redirect(`${base}?err=${encodeURIComponent("Zorunlu alanlar eksik")}`);
  }
  if (left_player_id === right_player_id) {
    redirect(`${base}?err=${encodeURIComponent("Aynı oyuncu karşı karşıya gelemez")}`);
  }

  const stage = (String(formData.get("stage") || "GROUP").toUpperCase()) as
    | "GROUP" | "KNOCKOUT" | "PLAYOFF" | "FINAL" | "R32" | "R16" | "QF" | "SF";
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
  const winner_player_id = status === "COMPLETED"
    ? winnerFromScore(score_str, left_player_id, right_player_id)
    : null;

  const supabase = await createRSCClient();
  const { data: upd, error } = await supabase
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
    .eq("tournament_id", tournament_id)
    .select("id"); // etkilenmeyen satırı yakalamak için

  const target = safeRedirect(return_to_raw, `${base}?ok=updated`);
  revalidatePath(base);

  if (error) {
    redirect(`${base}?err=${encodeURIComponent(error.message)}`);
  }
  if (!upd || upd.length === 0) {
    redirect(`${base}?err=${encodeURIComponent("Kayıt bulunamadı veya yetkiniz yok (RLS).")}`);
  }
  redirect(target);
}

// Maç sil -> ok=deleted
async function deleteMatchLocal(formData: FormData) {
  "use server";
  const tournament_id = String(formData.get("tournament_id") || "");
  const id = String(formData.get("match_id") || "");
  const return_to_raw = String(formData.get("return_to") || "");

  const base = matchesBase(tournament_id);

  if (!tournament_id || !id) {
    redirect(`${base}?err=${encodeURIComponent("Parametre eksik")}`);
  }
  const supabase = await createRSCClient();
  const { data: deld, error } = await supabase
    .from("tournament_matches")
    .delete()
    .eq("id", id)
    .eq("tournament_id", tournament_id)
    .select("id"); // etkilenmeyen satırı yakalamak için

  const target = safeRedirect(return_to_raw, `${base}?ok=deleted`);
  revalidatePath(base);

  if (error) {
    redirect(`${base}?err=${encodeURIComponent(error.message)}`);
  }
  if (!deld || deld.length === 0) {
    redirect(`${base}?err=${encodeURIComponent("Silinecek kayıt bulunamadı veya yetki yok (RLS).")}`);
  }
  redirect(target);
}

/* ────────────────────────────────────────────────────────────── */
type MatchRow = {
  id: string;
  tournament_id: string;
  left_player_id: string | null;
  right_player_id: string | null;
  score_str: string | null;
  division: "MEN" | "WOMEN" | "MIXED" | "UNKNOWN";
  stage: "GROUP" | "KNOCKOUT" | "PLAYOFF" | "FINAL" | "R64" | "R32" | "R16" | "QF" | "SF" | null;
  status: "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "WALKOVER" | "CANCELLED";
  round_no: number | null;
  group_name: string | null;
  match_no: number | null;
  table_no: number | null;
  scheduled_at: string | null;
  created_at: string;
};
type PlayerRow = { id: string; full_name: string; gender: "M" | "F" | null };

const toStr = (v: unknown) => (typeof v === "string" ? v : "");
const trDivision = (d: MatchRow["division"]) =>
  d === "MEN" ? "Erkek" : d === "WOMEN" ? "Kadın" : d === "MIXED" ? "Karma" : "Bilinmiyor";

function badgeCls(kind:
  | "division"
  | "status-completed"
  | "status-progress"
  | "status-scheduled"
  | "status-walkover"
  | "status-cancelled"
) {
  switch (kind) {
    case "division":
      return "bg-red-50 text-red-700 ring-1 ring-red-200";
    case "status-completed":
      return "bg-green-50 text-green-700 ring-1 ring-green-200";
    case "status-progress":
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
    case "status-scheduled":
      return "bg-gray-50 text-gray-700 ring-1 ring-gray-200";
    case "status-walkover":
      return "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200";
    case "status-cancelled":
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200";
  }
}
function statusBadge(s: MatchRow["status"]) {
  const u = s?.toUpperCase();
  if (u === "COMPLETED") return { text: "Tamamlandı", cls: badgeCls("status-completed") };
  if (u === "IN_PROGRESS") return { text: "Devam Ediyor", cls: badgeCls("status-progress") };
  if (u === "SCHEDULED") return { text: "Planlandı", cls: badgeCls("status-scheduled") };
  if (u === "WALKOVER") return { text: "Hükmen", cls: badgeCls("status-walkover") };
  if (u === "CANCELLED") return { text: "İptal", cls: badgeCls("status-cancelled") };
  return { text: s, cls: badgeCls("status-scheduled") };
}

const SORTS = [
  { key: "created_desc", label: "Tarih ↓ (yeni)" },
  { key: "created_asc", label: "Tarih ↑ (eski)" },
  { key: "left_az", label: "Sol Oyuncu (A→Z)" },
  { key: "right_az", label: "Sağ Oyuncu (A→Z)" },
  { key: "score_az", label: "Skor (A→Z)" },
] as const;

export default async function MatchesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  const q = toStr(sp.q).trim();
  const ok = toStr(sp.ok);
  const err = toStr(sp.err);
  const edit = toStr(sp.edit);

  const division = (toStr(sp.division).toUpperCase() || "ALL") as
    | "ALL"
    | "MEN"
    | "WOMEN"
    | "MIXED"
    | "UNKNOWN";
  const status = (toStr(sp.status).toUpperCase() || "ALL") as "ALL" | MatchRow["status"];
  const gender = (toStr(sp.gender).toUpperCase() || "ALL") as "ALL" | "M" | "F";
  const sort = (toStr(sp.sort) || "created_desc") as (typeof SORTS)[number]["key"];
  const page = Math.max(1, parseInt(toStr(sp.page) || "1", 10));
  const perPage = Math.min(200, Math.max(10, parseInt(toStr(sp.perPage) || "50", 10)));
  const from = (page - 1) * perPage;
  const to = from + perPage - 1;

  const supabase = await createRSCClient();

  // Oyuncular
  const { data: players } = await supabase
    .from("tournament_players")
    .select("id,full_name,gender")
    .eq("tournament_id", id)
    .order("full_name");
  const playersMap = new Map<string, PlayerRow>();
  (players ?? []).forEach((p) => playersMap.set((p as any).id, p as PlayerRow));

  // Maçlar (liste)
  let qMatches = supabase
    .from("tournament_matches")
    .select(
      "id,tournament_id,left_player_id,right_player_id,score_str,division,stage,status,round_no,group_name,match_no,table_no,scheduled_at,created_at",
      { count: "exact" }
    )
    .eq("tournament_id", id);

  // Filtreler
  if (division !== "ALL") qMatches = qMatches.eq("division", division);
  if (status !== "ALL") qMatches = qMatches.eq("status", status);
  if (gender === "M") qMatches = qMatches.eq("division", "MEN");
  if (gender === "F") qMatches = qMatches.eq("division", "WOMEN");

  // Arama
  if (q) {
    const qVars = Array.from(
      new Set([q, q.toLocaleLowerCase("tr"), q.toLocaleUpperCase("tr"), q.replaceAll("i", "İ"), q.replaceAll("ı", "I")])
    );

    const { data: nameHits } = await supabase
      .from("tournament_players")
      .select("id")
      .eq("tournament_id", id)
      .or(qVars.map((v) => `full_name.ilike.%${v}%`).join(","));

    const hitIds = (nameHits ?? []).map((p: any) => p.id);
    const orParts: string[] = [`score_str.ilike.%${q}%`];
    if (hitIds.length) {
      orParts.push(`left_player_id.in.(${hitIds.join(",")})`);
      orParts.push(`right_player_id.in.(${hitIds.join(",")})`);
    }
    qMatches = qMatches.or(orParts.join(","));
  }

  // Sıralama + sayfalama
  if (sort === "created_asc") qMatches = qMatches.order("created_at", { ascending: true });
  else qMatches = qMatches.order("created_at", { ascending: false });
  qMatches = qMatches.range(from, to);

  const { data: matchesRaw, error, count } = await qMatches;

  if (error) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Hata: {error.message}
        </div>
      </main>
    );
  }

  let matches = (matchesRaw ?? []) as MatchRow[];

  // Ek sıralamalar (client)
  if (sort === "left_az") {
    matches = matches.sort((a, b) => {
      const la = a.left_player_id ? playersMap.get(a.left_player_id)?.full_name || "" : "";
      const lb = b.left_player_id ? playersMap.get(b.left_player_id!)?.full_name || "" : "";
      return la.localeCompare(lb, "tr");
    });
  } else if (sort === "right_az") {
    matches = matches.sort((a, b) => {
      const ra = a.right_player_id ? playersMap.get(a.right_player_id)?.full_name || "" : "";
      const rb = b.right_player_id ? playersMap.get(b.right_player_id!)?.full_name || "" : "";
      return ra.localeCompare(rb, "tr");
    });
  } else if (sort === "score_az") {
    matches = matches.sort((a, b) => (a.score_str || "").localeCompare(b.score_str || "", "tr"));
  }

  const totalDb = typeof count === "number" ? count : matches.length;
  const filteredCount = matches.length;
  const totalPages = Math.max(1, Math.ceil(totalDb / perPage));

  // QS helper
  const qs = (over: Record<string, string>) =>
    new URLSearchParams({
      q,
      division,
      status,
      sort,
      perPage: String(perPage),
      gender,
      page: String(page),
      ...over,
    }).toString();

  const pageHref = (p: number) => `?${qs({ page: String(Math.min(Math.max(1, p), totalPages)) })}`;
  const currentPath = matchesBase(id);

  // Düzenlenecek kayıt
  let editMatch: MatchRow | null = null;
  const editId = edit;
  if (editId) {
    const { data: one } = await supabase
      .from("tournament_matches")
      .select(
        "id,tournament_id,left_player_id,right_player_id,score_str,division,stage,status,round_no,group_name,match_no,table_no,scheduled_at,created_at"
      )
      .eq("tournament_id", id)
      .eq("id", editId)
      .maybeSingle();
    editMatch = (one as MatchRow) ?? null;
  }

  /* UI */
  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <header className="mb-2">
        <h1 className="text-xl font-semibold text-gray-900">Maçlar</h1>
        <p className="mt-1 text-sm text-gray-500">
          Arayın, filtreleyin; Excel’den içe aktarın ya da tek tek ekleyin.
        </p>
      </header>

      {ok && (
        <div className="mb-3 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-700">
          {ok}
        </div>
      )}
      {err && (
        <div className="mb-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Hata: {err}
        </div>
      )}

      {/* Filtre Çubuğu */}
      <section className="mb-4 rounded-2xl border bg-white p-4 shadow-sm">
        <form className="grid grid-cols-12 items-end gap-3" method="GET">
          {/* Arama */}
          <label className="col-span-12 md:col-span-4 md:col-start-1 grid gap-1">
            <span className="text-xs font-medium text-gray-600">Arama</span>
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="Oyuncu adı veya skor…"
              className="h-10 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
            />
          </label>

          {/* Cinsiyet Hız Filtresi */}
          <label className="col-span-6 md:col-span-2 md:col-start-6 grid gap-1">
            <span className="text-xs font-medium text-gray-600">Cinsiyet (kestirme)</span>
            <select
              name="gender"
              defaultValue={gender}
              className="h-10 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
            >
              <option value="ALL">Tümü</option>
              <option value="M">Erkek (division=MEN)</option>
              <option value="F">Kadın (division=WOMEN)</option>
            </select>
          </label>

          {/* Sayfa başına */}
          <label className="col-span-6 md:col-span-2 md:col-start-10 grid gap-1 md:border-l md:pl-4">
            <span className="text-xs font-medium text-gray-600">Sayfa başına</span>
            <select
              name="perPage"
              defaultValue={String(perPage)}
              className="h-10 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
            >
              {[10, 25, 50, 100, 200].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>

          {/* Butonlar */}
          <div className="col-span-12 flex gap-2">
            <button className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-red-700">
              Uygula
            </button>
            <a
              href={`?${new URLSearchParams({}).toString()}`}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-gray-300 bg-white px-4 text-sm text-gray-700 hover:bg-gray-50"
            >
              Temizle
            </a>
            <span className="ml-auto inline-flex items-center rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs text-gray-600">
              Filtrelenmiş: <b className="ml-1 text-gray-900">{filteredCount}</b> / Toplam: <b className="ml-1 text-gray-900">{totalDb}</b>
            </span>
          </div>
        </form>
      </section>

      {/* Excel içe aktarma + Tekil ekle */}
      <section className="mb-4 grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Excel */}
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="mb-2 text-sm font-semibold text-gray-900">Toplu Maç İçe Aktarma (XLSX)</div>
          <form action={importMatchesFromXlsx} className="flex flex-wrap items-center gap-3 text-sm">
            <input type="hidden" name="tournament_id" value={id} />
            <input type="hidden" name="next" value={matchesBase(id)} />
            <input
              type="file"
              name="file"
              accept=".xlsx,.xls"
              required
              className="rounded-lg border border-gray-300 px-3 py-2"
            />
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" name="auto_add" value="1" className="h-4 w-4" />
              Eksik oyuncuyu otomatik oluştur
            </label>
            <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
              Excel’den Yükle
            </button>
            <span className="text-xs text-gray-500">
              Senin şablon: <b>TUR</b>, <b>1.OYUNCU</b>, <b>2.OYUNCU</b>, <b>SKOR1</b>, <b>SKOR2</b>, <b>CİNSİYET</b>.
            </span>
          </form>
        </div>

        {/* Tekil ekle */}
        <div className="rounded-2xl border bg-white p-5 shadow-sm min-w-0 overflow-hidden">
          <div className="mb-3">
            <div className="text-sm font-semibold text-gray-900">Tekil Maç Ekle</div>
            <p className="text-xs text-gray-500">
              Oyuncuları seç, (varsa) skoru gir; tamamlanan maçlarda kazanan otomatik hesaplanır.
            </p>
          </div>

          <form action={createMatchLocal} className="grid gap-4 min-w-0">
            <input type="hidden" name="tournament_id" value={id} />
            <input type="hidden" name="return_to" value={`${matchesBase(id)}?ok=created`} />

            {/* Oyuncular */}
            <div className="grid grid-cols-12 gap-3">
              <label className="col-span-12 md:col-span-6 grid gap-1">
                <span className="text-xs font-medium text-gray-600">Sol Oyuncu</span>
                <select
                  name="left_player_id"
                  required
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                >
                  <option value="">Seçiniz…</option>
                  {(players ?? []).map((p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="col-span-12 md:col-span-6 grid gap-1">
                <span className="text-xs font-medium text-gray-600">Sağ Oyuncu</span>
                <select
                  name="right_player_id"
                  required
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                >
                  <option value="">Seçiniz…</option>
                  {(players ?? []).map((p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* ---- GRUP 1: Skor + Aşama/Tur/Grup/Maç No ---- */}
            <div className="rounded-xl border bg-white/50 p-3 grid grid-cols-12 gap-3 min-w-0">
              <label className="col-span-6 sm:col-span-3 md:col-span-2 grid gap-1 min-w-0">
                <span className="text-xs font-medium text-gray-600">Skor 1</span>
                <input
                  name="score1"
                  inputMode="numeric"
                  placeholder="3"
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                />
              </label>

              <label className="col-span-6 sm:col-span-3 md:col-span-2 grid gap-1 min-w-0">
                <span className="text-xs font-medium text-gray-600">Skor 2</span>
                <input
                  name="score2"
                  inputMode="numeric"
                  placeholder="1"
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                />
              </label>

              <label className="col-span-6 sm:col-span-3 md:col-span-2 grid gap-1 min-w-0">
                <span className="text-xs font-medium text-gray-600">Aşama</span>
                <select
                  name="stage"
                  defaultValue="GROUP"
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                >
                  <option value="GROUP">GRUP</option>
                  <option value="KNOCKOUT">ELEME</option>
                  <option value="R64">R64</option>
                  <option value="R32">R32</option>
                  <option value="R16">R16</option>
                  <option value="QF">ÇEYREK FİNAL</option>
                  <option value="SF">YARI FİNAL</option>
                  <option value="FINAL">FİNAL</option>
                </select>
              </label>

              <label className="col-span-6 sm:col-span-3 md:col-span-2 grid gap-1 min-w-0">
                <span className="text-xs font-medium text-gray-600">Tur</span>
                <input
                  name="round_no"
                  inputMode="numeric"
                  placeholder="1"
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                />
              </label>

              <label className="col-span-6 md:col-span-2 grid gap-1 min-w-0">
                <span className="text-xs font-medium text-gray-600">Grup</span>
                <input
                  name="group_name"
                  placeholder="A / B …"
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                />
              </label>

              <label className="col-span-6 md:col-span-2 grid gap-1 min-w-0">
                <span className="text-xs font-medium text-gray-600">Maç No</span>
                <input
                  name="match_no"
                  inputMode="numeric"
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                />
              </label>
            </div>

            {/* ---- GRUP 2: Masa + Zaman + Kategori + Durum + Ekle ---- */}
            <div className="mt-3 rounded-xl border bg-white/50 p-3 grid grid-cols-12 gap-3 min-w-0">
              <label className="col-span-6 sm:col-span-3 md:col-span-2 grid gap-1 min-w-0">
                <span className="text-xs font-medium text-gray-600">Masa</span>
                <input
                  name="table_no"
                  inputMode="numeric"
                  placeholder="1"
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                />
              </label>

              <label className="col-span-12 sm:col-span-6 md:col-span-5 grid gap-1 min-w-0">
                <span className="text-xs font-medium text-gray-600">Planlanan Zaman</span>
                <input
                  type="datetime-local"
                  name="scheduled_at"
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                />
              </label>

              <label className="col-span-6 sm:col-span-3 md:col-span-3 grid gap-1 min-w-0">
                <span className="text-xs font-medium text-gray-600">Kategori</span>
                <select
                  name="division"
                  defaultValue="UNKNOWN"
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                >
                  <option value="UNKNOWN">Belirsiz</option>
                  <option value="MEN">Erkek</option>
                  <option value="WOMEN">Kadın</option>
                  <option value="MIXED">Karma</option>
                </select>
              </label>

              <label className="col-span-6 sm:col-span-3 md:col-span-2 grid gap-1 min-w-0">
                <span className="text-xs font-medium text-gray-600">Durum</span>
                <select
                  name="status"
                  defaultValue="SCHEDULED"
                  className="h-10 w-full min-w-0 rounded-xl border border-gray-300 px-3 outline-none transition focus:border-red-500"
                >
                  <option value="SCHEDULED">Planlandı</option>
                  <option value="IN_PROGRESS">Devam Ediyor</option>
                  <option value="COMPLETED">Tamamlandı</option>
                  <option value="WALKOVER">Hükmen</option>
                  <option value="CANCELLED">İptal</option>
                </select>
              </label>

              {/* Sağ altta Ekle butonu, kutu içinde hizalı */}
              <div className="col-span-12 md:col-span-12 flex items-end justify-end min-w-0">
                <button
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-red-700"
                >
                  Ekle
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Tablo */}
      <section className="rounded-2xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b bg-gray-50/80 text-xs text-gray-500 backdrop-blur">
              <tr>
                <th className="px-3 py-2">Sol Oyuncu</th>
                <th className="px-3 py-2">Sağ Oyuncu</th>
                <th className="px-3 py-2">Skor</th>
                <th className="px-3 py-2">Kategori</th>
                <th className="px-3 py-2">Aşama/Tur</th>
                <th className="px-3 py-2">Durum</th>
                <th className="w-36 px-3 py-2 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((m, i) => {
                const left = m.left_player_id ? playersMap.get(m.left_player_id)?.full_name : "—";
                const right = m.right_player_id ? playersMap.get(m.right_player_id)?.full_name : "—";
                const sBadge = statusBadge(m.status);
                return (
                  <tr key={m.id} className={`border-b last:border-0 transition ${i % 2 ? "bg-gray-50/30" : "bg-white"} hover:bg-gray-50`}>
                    <td className="px-3 py-2">{left}</td>
                    <td className="px-3 py-2">{right}</td>
                    <td className="px-3 py-2 font-medium text-gray-900">{m.score_str ?? "—"}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${badgeCls("division")}`}>
                        {trDivision(m.division)}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-gray-700">
                      {(m.stage ?? "—")} {m.round_no ? `· ${m.round_no}` : ""}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${sBadge.cls}`}>
                        {sBadge.text}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={`?${qs({ edit: m.id })}`}
                          className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 transition hover:bg-red-50"
                        >
                          Düzenle
                        </a>
                        <form action={deleteMatchLocal}>
                          <input type="hidden" name="tournament_id" value={id} />
                          <input type="hidden" name="match_id" value={m.id} />
                          <input type="hidden" name="return_to" value={`${matchesBase(id)}?ok=deleted`} />
                          <button className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50">
                            Sil
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!matches.length && (
                <tr>
                  <td className="px-3 py-8 text-center text-gray-500" colSpan={7}>
                    Kayıt yok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Sayfalamalar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-2">
          <div className="text-xs text-gray-600">
            Toplam <b className="text-gray-900">{totalDb}</b> kayıt · Sayfa{" "}
            <b className="text-gray-900">{page}</b> / <b className="text-gray-900">{totalPages}</b>
          </div>
          <nav className="flex items-center gap-1">
            <a
              href={pageHref(1)}
              className={`rounded-lg px-3 py-1.5 text-xs ${page === 1 ? "pointer-events-none text-gray-300" : "text-gray-700 hover:bg-gray-100"}`}
              aria-disabled={page === 1}
            >
              « İlk
            </a>
            <a
              href={pageHref(page - 1)}
              className={`rounded-lg px-3 py-1.5 text-xs ${page === 1 ? "pointer-events-none text-gray-300" : "text-gray-700 hover:bg-gray-100"}`}
              aria-disabled={page === 1}
            >
              ‹ Önceki
            </a>

            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => Math.abs(p - page) <= 2 || p === 1 || p === totalPages)
              .reduce<number[]>((acc, p, idx, arr) => {
                if (idx === 0) return [p];
                const prev = arr[idx - 1]!;
                if (p - prev > 1) acc.push(-1);
                acc.push(p);
                return acc;
              }, [])
              .map((p, idx) =>
                p === -1 ? (
                  <span key={`gap-${idx}`} className="px-1 text-xs text-gray-400">…</span>
                ) : (
                  <a
                    key={p}
                    href={pageHref(p)}
                    className={`rounded-lg px-3 py-1.5 text-xs ${p === page ? "bg-red-600 text-white" : "text-gray-700 hover:bg-gray-100"}`}
                  >
                    {p}
                  </a>
                )
              )
            }

            <a
              href={pageHref(page + 1)}
              className={`rounded-lg px-3 py-1.5 text-xs ${page === totalPages ? "pointer-events-none text-gray-300" : "text-gray-700 hover:bg-gray-100"}`}
              aria-disabled={page === totalPages}
            >
              Sonraki ›
            </a>
            <a
              href={pageHref(totalPages)}
              className={`rounded-lg px-3 py-1.5 text-xs ${page === totalPages ? "pointer-events-none text-gray-300" : "text-gray-700 hover:bg-gray-100"}`}
              aria-disabled={page === totalPages}
            >
              Son »
            </a>
          </nav>
        </div>
      </section>

      {/* Düzenleme Drawer'ı */}
      {!!edit && editMatch && (
        <div className="fixed inset-0 z-40">
          <a
            href={`?${qs({ edit: "" })}`}
            className="absolute inset-0 bg-black/30"
            aria-label="Kapat"
          />
          <div className="absolute right-0 top-0 h-full w-full max-w-xl overflow-auto rounded-l-2xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="text-sm font-semibold text-gray-900">Maç Düzenle</div>
              <a
                href={`?${qs({ edit: "" })}`}
                className="rounded px-2 py-1 text-sm text-gray-500 hover:bg-gray-100"
              >
                Kapat ✕
              </a>
            </div>

            <form action={updateMatchLocal} className="grid grid-cols-6 gap-3 text-sm">
              <input type="hidden" name="tournament_id" value={id} />
              <input type="hidden" name="match_id" value={editMatch.id} />
              <input type="hidden" name="return_to" value={`${matchesBase(id)}?${qs({ edit: "", ok: "Güncelleme yapıldı" })}`} />

              <label className="col-span-3 grid gap-1">
                <span className="text-xs text-gray-500">Sol Oyuncu</span>
                <select name="left_player_id" defaultValue={editMatch.left_player_id ?? ""} required className="rounded border px-3 py-2">
                  <option value="">Seçiniz…</option>
                  {(players ?? []).map((p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="col-span-3 grid gap-1">
                <span className="text-xs text-gray-500">Sağ Oyuncu</span>
                <select name="right_player_id" defaultValue={editMatch.right_player_id ?? ""} required className="rounded border px-3 py-2">
                  <option value="">Seçiniz…</option>
                  {(players ?? []).map((p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-500">Skor 1</span>
                <input name="score1" defaultValue={editMatch.score_str?.split("-")[0] ?? ""} className="rounded border px-3 py-2" />
              </label>
              <label className="grid gap-1">
                <span className="text-xs text-gray-500">Skor 2</span>
                <input name="score2" defaultValue={editMatch.score_str?.split("-")[1] ?? ""} className="rounded border px-3 py-2" />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-500">Aşama</span>
                <select name="stage" defaultValue={editMatch.stage ?? "GROUP"} className="rounded border px-3 py-2">
                  <option value="GROUP">GRUP</option>
                  <option value="KNOCKOUT">ELEME</option>
                  <option value="R32">R32</option>
                  <option value="R16">R16</option>
                  <option value="QF">ÇEYREK FİNAL</option>
                  <option value="SF">YARI FİNAL</option>
                  <option value="FINAL">FİNAL</option>
                </select>
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-500">Tur</span>
                <input name="round_no" defaultValue={editMatch.round_no ?? ""} className="rounded border px-3 py-2" />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-500">Grup</span>
                <input name="group_name" defaultValue={editMatch.group_name ?? ""} className="rounded border px-3 py-2" />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-500">Maç No</span>
                <input name="match_no" defaultValue={editMatch.match_no ?? ""} className="rounded border px-3 py-2" />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-500">Masa</span>
                <input name="table_no" defaultValue={editMatch.table_no ?? ""} className="rounded border px-3 py-2" />
              </label>

              <label className="col-span-2 grid gap-1">
                <span className="text-xs text-gray-500">Planlanan Zaman</span>
                <input
                  type="datetime-local"
                  name="scheduled_at"
                  defaultValue={editMatch.scheduled_at ? new Date(editMatch.scheduled_at).toISOString().slice(0, 16) : ""}
                  className="rounded border px-3 py-2"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-500">Kategori</span>
                <select name="division" defaultValue={editMatch.division ?? "UNKNOWN"} className="rounded border px-3 py-2">
                  <option value="UNKNOWN">Belirsiz</option>
                  <option value="MEN">Erkek</option>
                  <option value="WOMEN">Kadın</option>
                  <option value="MIXED">Karma</option>
                </select>
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-500">Durum</span>
                <select name="status" defaultValue={editMatch.status ?? "SCHEDULED"} className="rounded border px-3 py-2">
                  <option value="SCHEDULED">Planlandı</option>
                  <option value="IN_PROGRESS">Devam Ediyor</option>
                  <option value="COMPLETED">Tamamlandı</option>
                  <option value="WALKOVER">Hükmen</option>
                  <option value="CANCELLED">İptal</option>
                </select>
              </label>

              <div className="col-span-6 mt-1 flex justify-end gap-2">
                <Link  href={`?${qs({ edit: "" })}`} className="rounded border px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
                  Vazgeç
                </Link >
                <button className="rounded bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700">
                  Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
