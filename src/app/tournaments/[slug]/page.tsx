// src/app/tournaments/[slug]/page.tsx
import Link from "next/link";
import { notFound } from "next/navigation";

import { createRSCClient } from "@/lib/supabase/server";

/* ---------------- Types ---------------- */
type Tournament = {
  id: string;
  slug: string | null;
  name: string;
  city: string | null;
  venue: string | null;
  type: string;
  status: string;
  starts_at: string | null;
  ends_at: string | null;
  poster_url: string | null;
  year: number | null;

  // İLETİŞİM ALANLARI (yeni)
  venue_address?: string | null;
  venue_info?: string | null;
  parking_info?: string | null;
  entrance_info?: string | null;
  emergency_info?: string | null;
  coordinator_name?: string | null;
  coordinator_email?: string | null;
  coordinator_phone?: string | null;
  map_embed_url?: string | null;
};

// === Sonuçlar filtresi yardımcıları ===
type StageFilter = "ALL" | "GROUP" | "R64" | "R32" | "R16" | "QF" | "SF" | "FINAL";
const PAGE_SIZE_RESULTS = 25;

function mapStageToWhere(sf: StageFilter) {
  switch (sf) {
    case "GROUP": return { stage: "GROUP" as const, round: null };
    case "FINAL": return { stage: "FINAL" as const, round: null };
    case "R64":   return { stage: "KNOCKOUT" as const, round: 64 };
    case "R32":   return { stage: "KNOCKOUT" as const, round: 32 };
    case "R16":   return { stage: "KNOCKOUT" as const, round: 16 };
    case "QF":    return { stage: "KNOCKOUT" as const, round: 8 };
    case "SF":    return { stage: "KNOCKOUT" as const, round: 4 };
    default:      return { stage: null, round: null };
  }
}

type TAnnouncement = {
  id: string;
  slug: string | null;
  title: string;
  summary: string | null;
  image_url: string | null;
  published_at: string | null;
  status: string | null;
};

type TPlayer = {
  id: string;
  full_name: string;
  gender: "F" | "M" | null;
  birth_year: number | null;
  club_name: string | null;
  status: string | null;
};

type TRanking = {
  id: string;
  rank_no: number;
  points: number | null;
  division: string | null;
  player:
    | {
        full_name: string;
        club_name: string | null;
        gender: string | null;
        birth_year: number | null;
      }
    | null;
};

type TMatch = {
  id: string;
  stage: string;
  round_no: number | null;
  group_name: string | null;
  match_no: number | null;
  left_player_id: string | null;
  right_player_id: string | null;
  table_no: number | null;
  scheduled_at: string | null;
  started_at?: string | null;
  finished_at: string | null;
  status: string;
  winner_player_id: string | null;
  score_str: string | null;
  division: string | null;
};

/** V1 standardı: yuvarlak VS rozeti */
function VsBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={
        "inline-flex items-center justify-center rounded-full ring-1 ring-gray-300 bg-white text-[10px] leading-none w-6 h-6 font-semibold text-gray-600 " +
        className
      }
      aria-label="VS"
      title="VS"
    >
      VS
    </span>
  );
}

/* ---------------- Helpers ---------------- */
function chip(txt: string) {
  return <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200 text-xs">{txt}</span>;
}
function fmtDate(d?: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" });
}
function fmtDateShort(d?: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("tr-TR");
}
function fmtDateRange(s?: string | null, e?: string | null) {
  if (!s && !e) return "";
  const f = (x: string) => new Date(x).toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" });
  if (s && e) return `${f(s)} — ${f(e)}`;
  return s ? f(s) : f(e!);
}
const divisionLabel = (d?: string | null) => (d === "WOMEN" ? "Kız" : d === "MEN" ? "Erkek" : d === "MIXED" ? "Karma" : "—");
const divisionLabelLong = (d?: string | null) =>
  d === "WOMEN" ? "Kızlar" : d === "MEN" ? "Erkekler" : d === "MIXED" ? "Karma" : "—";
const divisionIcon = (d?: string | null) => <span className="text-[13px]">{d === "WOMEN" ? "🚺" : d === "MEN" ? "🚹" : "⚧"}</span>;

// Win-Loss yardımcıları
type WLRow = { player_id: string; wins: number; losses: number };
const wlParseScore = (s?: string | null): { a: number; b: number } | null => {
  if (!s) return null;
  const m = s.match(/^\s*(\d+)\s*[-:]\s*(\d+)\s*$/);
  if (!m) return null;
  return { a: +m[1], b: +m[2] };
};
const foldTR = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

export const dynamic = "force-dynamic";

export default async function TournamentPublicPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{
    tab?: string;

    // Katılımcılar
    pq?: string;
    pgender?: string;
    ppage?: string;

    // Sonuçlar
    mq?: string;
    mstage?: string;
    mdiv?: string;
    mstatus?: string;
    mgender?: string;
    mpage?: string;

    // Sıralama
    rdiv?: string;
    rpage?: string;

    // Duyurular
    aq?: string;
    astatus?: string;
    apage?: string;

    // Win-Loss
    wgender?: string;
    wname?: string;
    wclub?: string;
    wpage?: string;
  }>;
}) {
  const supabase = await createRSCClient();

  // Next 15: params/searchParams Promise!
  const { slug } = await params;
  const sp = (await searchParams) ?? {};
  const key = decodeURIComponent(slug);
  const tab = (sp.tab ?? "genel").toLowerCase();

  /* ---------------- Turnuva ---------------- */
  let t: Tournament | null = null;
  {
    const { data } = await supabase
      .from("tournaments")
      .select(
        "id, slug, name, city, venue, type, status, starts_at, ends_at, poster_url, year, " +
          "venue_address, venue_info, parking_info, entrance_info, emergency_info, " +
          "coordinator_name, coordinator_email, coordinator_phone, map_embed_url"
      )
      .eq("slug", key)
      .limit(1)
      .maybeSingle<Tournament>();
    if (data) t = data;
  }
  if (!t) {
    const { data } = await supabase
      .from("tournaments")
      .select(
        "id, slug, name, city, venue, type, status, starts_at, ends_at, poster_url, year, " +
          "venue_address, venue_info, parking_info, entrance_info, emergency_info, " +
          "coordinator_name, coordinator_email, coordinator_phone, map_embed_url"
      )
      .eq("id", key)
      .limit(1)
      .maybeSingle<Tournament>();
    if (data) t = data;
  }
  if (!t) return notFound();

  /* ---------------- GENEL (overview) ---------------- */
  let g_anns: TAnnouncement[] = [];
  let g_rank_women: TRanking[] = [];
  let g_rank_men: TRanking[] = [];
  let g_matches_women: TMatch[] = [];
  let g_matches_men: TMatch[] = [];
  let g_players_women: TPlayer[] = [];
  let g_players_men: TPlayer[] = [];
  const gPInfo: Record<string, { name: string; club?: string | null }> = {};

  if (tab === "genel") {
    // Duyurular (son 5)
    {
      const { data } = await supabase
        .from("tournament_announcements")
        .select("id, slug, title, summary, image_url, published_at, status")
        .eq("tournament_id", t.id)
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(5);
      g_anns = (data ?? []) as TAnnouncement[];
    }

    // Sıralama ilk 4 (Kadın/Erkek)
    {
      const { data: rw } = await supabase
        .from("tournament_rankings")
        .select(
          `id, rank_no, points, division,
           player:player_id ( full_name, club_name, gender, birth_year )`
        )
        .eq("tournament_id", t.id)
        .eq("division", "WOMEN")
        .order("rank_no", { ascending: true })
        .limit(4);
      g_rank_women = ((rw ?? []) as any[]).map((r) => {
        const p = Array.isArray(r.player) ? r.player[0] : r.player;
        return {
          id: r.id,
          rank_no: r.rank_no,
          points: r.points ?? null,
          division: r.division ?? null,
          player: p
            ? {
                full_name: p.full_name,
                club_name: p.club_name ?? null,
                gender: p.gender ?? null,
                birth_year: p.birth_year ?? null,
              }
            : null,
        } as TRanking;
      });

      const { data: rm } = await supabase
        .from("tournament_rankings")
        .select(
          `id, rank_no, points, division,
           player:player_id ( full_name, club_name, gender, birth_year )`
        )
        .eq("tournament_id", t.id)
        .eq("division", "MEN")
        .order("rank_no", { ascending: true })
        .limit(4);
      g_rank_men = ((rm ?? []) as any[]).map((r) => {
        const p = Array.isArray(r.player) ? r.player[0] : r.player;
        return {
          id: r.id,
          rank_no: r.rank_no,
          points: r.points ?? null,
          division: r.division ?? null,
          player: p
            ? {
                full_name: p.full_name,
                club_name: p.club_name ?? null,
                gender: p.gender ?? null,
                birth_year: p.birth_year ?? null,
              }
            : null,
        } as TRanking;
      });
    }

    // Maçlar (COMPLETED, son X; WOMEN/MEN)
    {
      const LIMIT = 6;
      const { data: mw } = await supabase
        .from("tournament_matches")
        .select("id, left_player_id, right_player_id, winner_player_id, score_str, finished_at, division")
        .eq("tournament_id", t.id)
        .eq("division", "WOMEN")
        .eq("status", "COMPLETED")
        .order("finished_at", { ascending: false, nullsFirst: false })
        .limit(LIMIT);
      const { data: mm } = await supabase
        .from("tournament_matches")
        .select("id, left_player_id, right_player_id, winner_player_id, score_str, finished_at, division")
        .eq("tournament_id", t.id)
        .eq("division", "MEN")
        .eq("status", "COMPLETED")
        .order("finished_at", { ascending: false, nullsFirst: false })
        .limit(LIMIT);

      g_matches_women = (mw ?? []) as TMatch[];
      g_matches_men = (mm ?? []) as TMatch[];

      const ids = new Set<string>();
      for (const m of [...g_matches_women, ...g_matches_men]) {
        if (m.left_player_id) ids.add(m.left_player_id);
        if (m.right_player_id) ids.add(m.right_player_id);
      }
      if (ids.size) {
        const { data: ppl } = await supabase
          .from("tournament_players")
          .select("id, full_name, club_name")
          .eq("tournament_id", t.id)
          .in("id", Array.from(ids));
        (ppl ?? []).forEach((p) => {
          gPInfo[p.id] = { name: p.full_name, club: p.club_name };
        });
      }
    }

    // Katılımcılar (ilk 8)
    {
      const LIMIT = 8;
      const { data: pw } = await supabase
        .from("tournament_players")
        .select("id, full_name, club_name, gender")
        .eq("tournament_id", t.id)
        .eq("gender", "F")
        .order("full_name", { ascending: true })
        .limit(LIMIT);
      const { data: pm } = await supabase
        .from("tournament_players")
        .select("id, full_name, club_name, gender")
        .eq("tournament_id", t.id)
        .eq("gender", "M")
        .order("full_name", { ascending: true })
        .limit(LIMIT);
      g_players_women = (pw ?? []) as TPlayer[];
      g_players_men = (pm ?? []) as TPlayer[];
    }
  }

  /* ---------------- Katılımcılar ---------------- */
  let players: TPlayer[] = [];
  let totalPlayers = 0;
  let p_fromRow = 0;
  let p_page = 1;
  {
    if (tab === "katilimcilar") {
      const pq = (sp.pq ?? "").trim();
      const pgender = (sp.pgender ?? "").trim();
      p_page = Math.max(1, parseInt(sp.ppage ?? "1", 10) || 1);
      const pageSize = 20;
      p_fromRow = (p_page - 1) * pageSize;
      const toRow = p_fromRow + pageSize - 1;

      let q = supabase
        .from("tournament_players")
        .select("id, full_name, gender, birth_year, club_name, status", { count: "exact" })
        .eq("tournament_id", t.id)
        .order("full_name", { ascending: true });

      if (pq) q = q.or(`full_name.ilike.%${pq}%,club_name.ilike.%${pq}%`);
      if (pgender) q = q.eq("gender", pgender);

      const { data, count } = await q.range(p_fromRow, toRow);
      players = (data ?? []) as TPlayer[];
      totalPlayers = count ?? players.length;
    }
  }

  /* ---------------- Sonuçlar (Maçlar) ---------------- */
  let matches: TMatch[] = [];
  let totalMatches = 0;
  let m_page = 1;

  const pInfo: Record<string, { name: string; club?: string | null; gender?: string | null }> = {};

  {
    if (tab === "sonuclar") {
      const mq = (sp.mq ?? "").trim();
      const mstage = (sp.mstage ?? "").trim();
      const mdiv = (sp.mdiv ?? "").trim();
      const mstatus = (sp.mstatus ?? "").trim();
      const mgender = (sp.mgender ?? "").trim();
      m_page = Math.max(1, parseInt(sp.mpage ?? "1", 10) || 1);

      const pageSize = 20;
      const fromRow = (m_page - 1) * pageSize;
      const toRow = fromRow + pageSize - 1;

      let q = supabase
        .from("tournament_matches")
        .select(
          "id, stage, round_no, group_name, match_no, left_player_id, right_player_id, table_no, scheduled_at, finished_at, status, winner_player_id, score_str, division",
          { count: "exact" }
        )
        .eq("tournament_id", t.id)
        .order("stage", { ascending: true })
        .order("round_no", { ascending: true, nullsFirst: true })
        .order("match_no", { ascending: true, nullsFirst: true });

      if (mstage) q = q.eq("stage", mstage);
      if (mdiv) q = q.eq("division", mdiv);
      if (mstatus) q = q.eq("status", mstatus);

      const { data, count } = await q.range(fromRow, toRow);
      matches = (data ?? []) as TMatch[];
      totalMatches = count ?? matches.length;

      const ids = new Set<string>();
      for (const m of matches) {
        if (m.left_player_id) ids.add(m.left_player_id);
        if (m.right_player_id) ids.add(m.right_player_id);
        if (m.winner_player_id) ids.add(m.winner_player_id);
      }

      if (ids.size > 0) {
        let psel = supabase
          .from("tournament_players")
          .select("id, full_name, club_name, gender")
          .eq("tournament_id", t.id)
          .in("id", Array.from(ids));
        if (mq) psel = psel.or(`full_name.ilike.%${mq}%,club_name.ilike.%${mq}%`);
        const { data: pl } = await psel;
        (pl ?? []).forEach((p) => {
          pInfo[p.id] = { name: p.full_name, club: p.club_name, gender: p.gender };
        });
      }

      const needClub = Object.entries(pInfo)
        .filter(([, v]) => !v.club)
        .map(([id]) => id);
      if (needClub.length > 0) {
        const { data: rs } = await supabase
          .from("tournament_rankings")
          .select("player_id, club_name")
          .eq("tournament_id", t.id)
          .in("player_id", needClub);
        (rs ?? []).forEach((r: any) => {
          const cur = pInfo[r.player_id];
          if (cur && !cur.club) cur.club = r.club_name ?? null;
        });
      }

      if (mq) {
        const mqLower = mq.toLowerCase();
        matches = matches.filter((m) => {
          const L = m.left_player_id ? pInfo[m.left_player_id]?.name ?? "" : "";
          const R = m.right_player_id ? pInfo[m.right_player_id]?.name ?? "" : "";
          const Lc = m.left_player_id ? pInfo[m.left_player_id]?.club ?? "" : "";
          const Rc = m.right_player_id ? pInfo[m.right_player_id]?.club ?? "" : "";
          return (
            L.toLowerCase().includes(mqLower) ||
            R.toLowerCase().includes(mqLower) ||
            Lc.toLowerCase().includes(mqLower) ||
            Rc.toLowerCase().includes(mqLower)
          );
        });
        totalMatches = matches.length;
      }

      if (mgender === "F" || mgender === "M") {
        matches = matches.filter((m) => {
          const lg = m.left_player_id ? pInfo[m.left_player_id]?.gender : undefined;
          const rg = m.right_player_id ? pInfo[m.right_player_id]?.gender : undefined;
          return lg === mgender && rg === mgender;
        });
        totalMatches = matches.length;
      }
    }
  }

  /* ---------------- Sıralama ---------------- */
  let rankings: TRanking[] = [];
  {
    if (tab === "siralama") {
      const r_page = Math.max(1, parseInt(sp.rpage ?? "1", 10) || 1);
      const pageSize = 50;
      const fromRow = (r_page - 1) * pageSize;
      const toRow = fromRow + pageSize - 1;

      const { data } = await supabase
        .from("tournament_rankings")
        .select(
          `
        id, rank_no, points, division,
        player:player_id ( full_name, club_name, gender, birth_year )
      `
        )
        .eq("tournament_id", t.id)
        .order("division", { ascending: true })
        .order("rank_no", { ascending: true })
        .range(fromRow, toRow);

      const raw = (data ?? []) as any[];
      rankings = raw.map((r) => {
        const p = Array.isArray(r.player) ? r.player[0] : r.player;
        return {
          id: r.id,
          rank_no: r.rank_no,
          points: r.points ?? null,
          division: r.division ?? null,
          player: p
            ? {
                full_name: p.full_name,
                club_name: p.club_name ?? null,
                gender: p.gender ?? null,
                birth_year: p.birth_year ?? null,
              }
            : null,
        } as TRanking;
      });
    }
  }

  /* ---------------- Duyurular ---------------- */
  let anns: TAnnouncement[] = [];
  let totalAnns = 0;
  {
    if (tab === "duyurular") {
      const aq = (sp.aq ?? "").trim();
      const astatus = (sp.astatus ?? "").trim();
      const a_page = Math.max(1, parseInt(sp.apage ?? "1", 10) || 1);
      const pageSize = 10;
      const fromRow = (a_page - 1) * pageSize;
      const toRow = fromRow + pageSize - 1;

      let q = supabase
        .from("tournament_announcements")
        .select("id, slug, title, summary, image_url, published_at, status", { count: "exact" })
        .eq("tournament_id", t.id)
        .order("published_at", { ascending: false });

      if (aq) q = q.or(`title.ilike.%${aq}%,summary.ilike.%${aq}%`);
      if (astatus) q = q.ilike("status", astatus);

      const { data, count } = await q.range(fromRow, toRow);
      anns = (data ?? []) as TAnnouncement[];
      totalAnns = count ?? anns.length;
    }
  }

  /* ---------------- Win-Loss ---------------- */
  let wlRows: WLRow[] = [];
  const wlPlayer: Record<string, { name: string; club?: string | null; gender?: "F" | "M" | null }> = {};
  let wlTotal = 0;

  {
    if (tab === "winloss") {
      const wgender = (sp.wgender ?? "").trim();
      const wnameQ = (sp.wname ?? "").toString().trim();
      const wclubQ = (sp.wclub ?? "").toString().trim();
      const wpage = Math.max(1, parseInt(sp.wpage ?? "1", 10) || 1);
      const PAGE_SIZE = 30;

      const { data: pl } = await supabase
        .from("tournament_players")
        .select("id, full_name, club_name, gender")
        .eq("tournament_id", t.id);
      (pl ?? []).forEach((p) => {
        wlPlayer[p.id] = { name: p.full_name, club: p.club_name, gender: (p.gender as "F" | "M" | null) ?? null };
      });

      const { data: ms } = await supabase
        .from("tournament_matches")
        .select("left_player_id, right_player_id, winner_player_id, score_str, status")
        .eq("tournament_id", t.id)
        .eq("status", "COMPLETED");
      const stat = new Map<string, WLRow>();
      const add = (pid: string, winDelta: number, lossDelta: number) => {
        if (!pid) return;
        if (!stat.has(pid)) stat.set(pid, { player_id: pid, wins: 0, losses: 0 });
        const row = stat.get(pid)!;
        row.wins += winDelta;
        row.losses += lossDelta;
      };

      (ms ?? []).forEach((m) => {
        const L = m.left_player_id;
        const R = m.right_player_id;
        if (!L || !R) return;

        if (m.winner_player_id) {
          const W = m.winner_player_id;
          const isLeft = W === L;
          add(W, 1, 0);
          add(isLeft ? R : L, 0, 1);
          return;
        }

        const sc = wlParseScore(m.score_str);
        if (sc) {
          if (sc.a > sc.b) { add(L, 1, 0); add(R, 0, 1); }
          else if (sc.b > sc.a) { add(R, 1, 0); add(L, 0, 1); }
        }
      });

      wlRows = Array.from(stat.values());

      const nf = wnameQ ? foldTR(wnameQ) : "";
      const cf = wclubQ ? foldTR(wclubQ) : "";
      wlRows = wlRows.filter((row) => {
        const p = wlPlayer[row.player_id];
        if (!p) return false;
        if ((wgender === "F" || wgender === "M") && p.gender !== wgender) return false;
        if (nf && !foldTR(p.name).includes(nf)) return false;
        if (cf && !foldTR(p.club ?? "").includes(cf)) return false;
        return true;
      });

      wlRows.sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (a.losses !== b.losses) return a.losses - b.losses;
        const pa = wlPlayer[a.player_id]?.name ?? "";
        const pb = wlPlayer[b.player_id]?.name ?? "";
        return pa.localeCompare(pb, "tr");
      });

      wlTotal = wlRows.length;
      const from = (wpage - 1) * PAGE_SIZE;
      wlRows = wlRows.slice(from, from + PAGE_SIZE);
    }
  }

  const mkTab = (name: string) => `/tournaments/${t.slug ?? t.id}?tab=${name}`;

  /* ---------------- Render ---------------- */
  return (
    <div className="max-w-6xl mx-auto">
      {/* BANNER */}
      <section className="mb-6 rounded-2xl overflow-hidden shadow-sm ring-1 ring-gray-200">
        <div className="aspect-[16/5] bg-gray-100">
          {t.poster_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={t.poster_url} alt={t.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          ) : null}
        </div>
        <div className="bg-white p-5">
          <h1 className="text-2xl font-bold">{t.name}</h1>
          <div className="mt-2 flex flex-wrap gap-2 text-sm text-gray-700">
            {t.city ? chip(t.city) : null}
            {t.venue ? chip(t.venue) : null}
            {chip(t.type)}
            {chip(t.status)}
            <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">
              {fmtDateRange(t.starts_at, t.ends_at)}
            </span>
            {t.year ? chip(String(t.year)) : null}
          </div>
        </div>
      </section>

      {/* Sekmeler */}
      <div className="flex gap-2 mb-6 overflow-x-auto">
        <Link href={mkTab("genel")} className={`px-3 py-1.5 rounded-full text-sm ${tab === "genel" ? "bg-red-600 text-white" : "bg-white border hover:bg-gray-50"}`}>Genel</Link>
        <Link href={mkTab("katilimcilar")} className={`px-3 py-1.5 rounded-full text-sm ${tab === "katilimcilar" ? "bg-red-600 text-white" : "bg-white border hover:bg-gray-50"}`}>Katılımcılar</Link>
        <Link href={mkTab("sonuclar")} className={`px-3 py-1.5 rounded-full text-sm ${tab === "sonuclar" ? "bg-red-600 text-white" : "bg-white border hover:bg-gray-50"}`}>Sonuçlar</Link>
        <Link href={mkTab("winloss")} className={`px-3 py-1.5 rounded-full text-sm ${tab === "winloss" ? "bg-red-600 text-white" : "bg-white border hover:bg-gray-50"}`}>Win-Loss</Link>
        <Link href={mkTab("siralama")} className={`px-3 py-1.5 rounded-full text-sm ${tab === "siralama" ? "bg-red-600 text-white" : "bg-white border hover:bg-gray-50"}`}>Sıralama</Link>
        <Link href={mkTab("duyurular")} className={`px-3 py-1.5 rounded-full text-sm ${tab === "duyurular" ? "bg-red-600 text-white" : "bg-white border hover:bg-gray-50"}`}>Duyurular</Link>
        <Link href={mkTab("iletisim")} className={`px-3 py-1.5 rounded-full text-sm ${tab === "iletisim" ? "bg-red-600 text-white" : "bg-white border hover:bg-gray-50"}`}>İletişim</Link>
      </div>

      {/* --- GENEL --- */}
      {tab === "genel" && (
        <div className="space-y-5">
          {/* Duyurular (son 5) */}
          <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Duyurular (Son 5)</h3>
              <Link href={mkTab("duyurular")} className="text-xs text-blue-600 hover:underline">Tümünü Gör →</Link>
            </div>
            {g_anns.length === 0 ? (
              <div className="text-sm text-gray-600">Duyuru bulunamadı.</div>
            ) : (
              <div className="grid md:grid-cols-5 gap-3">
                {g_anns.map((a) => (
                  <Link
                    key={a.id}
                    href={`/tournaments/${t.slug ?? t.id}/announcements/${a.slug ?? a.id}`}
                    className="group rounded-xl ring-1 ring-gray-200 overflow-hidden hover:shadow-sm transition"
                  >
                    <div className="aspect-[16/9] bg-gray-100 overflow-hidden">
                      {a.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={a.image_url}
                          alt={a.title}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition"
                        />
                      ) : null}
                    </div>
                    <div className="p-2">
                      <div className="text-xs text-gray-500">{a.published_at ? fmtDate(a.published_at) : ""}</div>
                      <div className="text-sm font-semibold line-clamp-2">{a.title}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* İlk 4 Sıralama */}
          <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">İlk 4 Sıralama</h3>
              <Link href={mkTab("siralama")} className="text-xs text-blue-600 hover:underline">Tümünü Gör →</Link>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {[
                { key: "WOMEN" as const, title: "Kız", data: g_rank_women },
                { key: "MEN" as const, title: "Erkek", data: g_rank_men },
              ].map(({ key, title, data }) => (
                <div key={key} className="rounded-2xl ring-1 ring-gray-200 p-3">
                  <div className="flex items-center gap-2 text-sm font-semibold mb-2">
                    <span className={`h-2 w-2 rounded-full ${key === "WOMEN" ? "bg-pink-500" : "bg-sky-500"}`} />
                    {title}
                  </div>

                  <div className="space-y-2">
                    {data.length === 0 ? (
                      <div className="text-sm text-gray-600">Kayıt yok.</div>
                    ) : (
                      data.map((r, i) => (
                        <div
                          key={r.id}
                          className={`flex items-center justify-between rounded-xl px-3 py-2 ring-1 ${
                            i === 0 ? "ring-red-300 bg-red-50/60" : "ring-gray-200 bg-white"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">#{r.rank_no}</span>
                            <div className="min-w-0">
                              <div className="truncate font-semibold">{r.player?.full_name ?? "—"}</div>
                              <div className="text-[11px] text-gray-500 truncate">{r.player?.club_name ?? "—"}</div>
                            </div>
                          </div>
                          {i === 0 && <span className="text-xs text-red-600 inline-flex items-center gap-1">🥇 <b>#{r.rank_no}</b></span>}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Maçlar */}
          <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Maçlar</h3>
              <Link href={mkTab("sonuclar")} className="text-xs text-blue-600 hover:underline">Tümünü Gör →</Link>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {[
                { key: "WOMEN" as const, title: "Kız", list: g_matches_women },
                { key: "MEN" as const, title: "Erkek", list: g_matches_men },
              ].map(({ key, title, list }) => (
                <div key={key} className="rounded-2xl ring-1 ring-gray-200 p-3">
                  <div className="flex items-center gap-2 text-sm font-semibold mb-2">
                    <span className={`h-2 w-2 rounded-full ${key === "WOMEN" ? "bg-pink-500" : "bg-sky-500"}`} />
                    {title}
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {list.length === 0 ? (
                      <div className="text-sm text-gray-600">Kayıt yok.</div>
                    ) : (
                      list.map((m) => {
                        const L = m.left_player_id ? gPInfo[m.left_player_id]?.name ?? "—" : "—";
                        const R = m.right_player_id ? gPInfo[m.right_player_id]?.name ?? "—" : "—";
                        const Lc = m.left_player_id ? gPInfo[m.left_player_id]?.club ?? "—" : "—";
                        const Rc = m.right_player_id ? gPInfo[m.right_player_id]?.club ?? "—" : "—";
                        return (
                          <div key={m.id} className="rounded-xl ring-1 ring-gray-200 bg-white px-3 py-2">
                            <div className="grid grid-cols-[1fr,28px,1fr,40px] items-center gap-2">
                              <div className="min-w-0">
                                <div className="truncate text-[13px] font-semibold">{L}</div>
                                <div className="text-[11px] text-gray-500 truncate uppercase">{Lc}</div>
                              </div>
                              <div className="flex justify-center"><VsBadge /></div>
                              <div className="min-w-0 text-right">
                                <div className="truncate text-[13px] font-semibold">{R}</div>
                                <div className="text-[11px] text-gray-500 truncate uppercase">{Rc}</div>
                              </div>
                              <div className="text-right tabular-nums font-semibold">{m.score_str ?? "—"}</div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* --- Katılımcılar --- */}
      {tab === "katilimcilar" && (
        <div className="grid md:grid-cols-[320px,1fr] gap-6">
          <form action={`/tournaments/${t.slug ?? t.id}`} className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 h-fit">
            <h3 className="font-semibold mb-3">Filtreler</h3>
            <label className="text-sm text-gray-600">İsim / Kulüp</label>
            <input
              name="pq"
              defaultValue={(sp.pq ?? "").trim()}
              placeholder="Ad, soyad veya kulüp"
              className="mt-1 mb-3 w-full border rounded-lg px-3 py-2 text-sm"
            />
            <label className="text-sm text-gray-600">Cinsiyet</label>
            <select
              name="pgender"
              defaultValue={(sp.pgender ?? "").trim()}
              className="mt-1 mb-4 w-full border rounded-lg px-2 py-2 text-sm"
            >
              <option value="">Tümü</option>
              <option value="F">Kadın</option>
              <option value="M">Erkek</option>
            </select>
            <input type="hidden" name="tab" value="katilimcilar" />
            <div className="flex gap-2">
              <button className="h-9 flex-1 rounded-md bg-red-600 px-4 text-white hover:bg-red-700">Uygula</button>
              <Link
                href={`/tournaments/${t.slug ?? t.id}?tab=katilimcilar`}
                className="h-9 flex-1 inline-flex items-center justify-center rounded-md border px-4 hover:bg-gray-50"
              >
                Temizle
              </Link>
            </div>
          </form>

          <div>
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 px-4 py-3 mb-3 flex items-center justify-between">
              <div className="text-sm text-gray-700">Toplam katılımcı: <b>{totalPlayers}</b></div>
              <span className="inline-flex items-center rounded-full bg-red-50 text-red-700 ring-1 ring-red-200 text-xs px-3 py-1">
                {totalPlayers}
              </span>
            </div>

            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 overflow-hidden">
              <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left w-14">#</th>
                      <th className="px-4 py-2 text-left">Oyuncu</th>
                      <th className="px-4 py-2 text-left">Kulüp</th>
                      <th className="px-4 py-2 text-left">Cinsiyet</th>
                    </tr>
                  </thead>
                  <tbody>
                    {players.map((p, i) => (
                      <tr key={p.id} className="border-t">
                        <td className="px-4 py-2">{p_fromRow + i + 1}</td>
                        <td className="px-4 py-2 font-medium">{p.full_name}</td>
                        <td className="px-4 py-2">{p.club_name || "—"}</td>
                        <td className="px-4 py-2">{p.gender === "F" ? "Kadın" : p.gender === "M" ? "Erkek" : "—"}</td>
                      </tr>
                    ))}
                    {players.length === 0 && (
                      <tr>
                        <td className="px-4 py-6 text-center text-gray-600" colSpan={4}>Sonuç yok.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pager */}
              {(() => {
                const current = Math.max(1, Number(p_page ?? 1));
                const pageSize = Math.max(1, (players?.length ?? 0) || 20);
                const totalPages = Math.max(1, Math.ceil(totalPlayers / pageSize));
                const makeHref = (p: number) => {
                  const usp = new URLSearchParams();
                  usp.set("tab", "katilimcilar");
                  if ((sp.pq ?? "").toString().trim()) usp.set("pq", (sp.pq as string).toString());
                  if ((sp.pgender ?? "").toString().trim()) usp.set("pgender", (sp.pgender as string).toString());
                  usp.set("ppage", String(p));
                  return `/tournaments/${t.slug ?? t.id}?${usp.toString()}`;
                };
                const pages: number[] = [];
                const start = Math.max(1, current - 2);
                const end = Math.min(totalPages, start + 4);
                for (let i = start; i <= end; i++) pages.push(i);

                return (
                  <div className="mt-3 flex items-center justify-between rounded-b-2xl border-t px-4 py-3 text-sm">
                    <div className="text-gray-600">Toplam: <b>{totalPlayers}</b> • Sayfa {current}/{totalPages}</div>
                    <div className="flex items-center gap-1">
                      <Link
                        href={makeHref(Math.max(1, current - 1))}
                        className={`px-3 h-8 inline-flex items-center rounded-md border ${
                          current <= 1 ? "pointer-events-none opacity-50" : "hover:bg-red-50/50 border-gray-200"
                        }`}
                      >
                        ‹ Önceki
                      </Link>

                      {pages.map((p) => (
                        <Link
                          key={p}
                          href={makeHref(p)}
                          className={`px-3 h-8 inline-flex items-center rounded-md border ${
                            p === current ? "bg-red-600 text-white border-red-600" : "hover:bg-red-50/50 border-gray-200"
                          }`}
                        >
                          {p}
                        </Link>
                      ))}

                      <Link
                        href={makeHref(Math.min(totalPages, current + 1))}
                        className={`px-3 h-8 inline-flex items-center rounded-md border ${
                          current >= totalPages ? "pointer-events-none opacity-50" : "hover:bg-red-50/50 border-gray-200"
                        }`}
                      >
                        Sonraki ›
                      </Link>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* --- Sonuçlar --- */}
      {tab === "sonuclar" && (
        <div className="grid md:grid-cols-[320px,1fr] gap-6">
          {/* Sol filtre kutusu */}
          <form action={`/tournaments/${t.slug ?? t.id}`} className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 h-fit">
            <h3 className="font-semibold mb-3">Filtreler</h3>

            <label className="text-sm text-gray-600">İsim / Kulüp</label>
            <input name="mq" defaultValue={sp.mq ?? ""} placeholder="Oyuncu adı" className="mt-1 mb-3 w-full border rounded-lg px-3 py-2 text-sm" />

            <label className="text-sm text-gray-600">Cinsiyet</label>
            <select name="mgender" defaultValue={sp.mgender ?? ""} className="mt-1 mb-3 w-full border rounded-lg px-2 py-2 text-sm">
              <option value="">Tümü</option>
              <option value="F">Kadın</option>
              <option value="M">Erkek</option>
            </select>

            <label className="text-sm text-gray-600">Aşama</label>
            <select name="mstage" defaultValue={sp.mstage ?? ""} className="mt-1 mb-3 w-full border rounded-lg px-2 py-2 text-sm">
              <option value="">Tüm aşamalar</option>
              <option value="GROUP">Grup</option>
              <option value="KNOCKOUT">Eleme</option>
            </select>

            <label className="text-sm text-gray-600">Kategori</label>
            <select name="mdiv" defaultValue={sp.mdiv ?? ""} className="mt-1 mb-3 w-full border rounded-lg px-2 py-2 text-sm">
              <option value="">Tüm kategoriler</option>
              <option value="MEN">Erkek</option>
              <option value="WOMEN">Kadın</option>
              <option value="MIXED">Karma</option>
            </select>

            <label className="text-sm text-gray-600">Durum</label>
            <select name="mstatus" defaultValue={sp.mstatus ?? ""} className="mt-1 mb-5 w-full border rounded-lg px-2 py-2 text-sm">
              <option value="">Tüm durumlar</option>
              <option value="COMPLETED">Bitti</option>
              <option value="SCHEDULED">Planlı</option>
              <option value="LIVE">Canlı</option>
            </select>

            <input type="hidden" name="tab" value="sonuclar" />
            <div className="flex gap-2">
              <button className="h-9 flex-1 rounded-md bg-red-600 px-4 text-white hover:bg-red-700">Uygula</button>
              <Link
                href={`/tournaments/${t.slug ?? t.id}?tab=sonuclar`}
                className="h-9 flex-1 inline-flex items-center justify-center rounded-md border px-4 hover:bg-gray-50"
              >
                Temizle
              </Link>
            </div>
          </form>

          {/* Sağ: liste */}
          <div className="bg-white rounded-2xl ring-1 ring-gray-200 overflow-hidden">
            <div className="hidden md:grid grid-cols-[140px,1.2fr,86px,1.2fr,90px,100px] items-center text-[13px] font-semibold text-gray-50 uppercase tracking-wide bg-red-600 px-4 py-2 border-b">
              <div>TUR</div><div>OYUNCU A</div><div className="text-center" /><div>OYUNCU B</div><div className="text-center">SKOR</div><div className="text-right">TARİH</div>
            </div>

            <div className="divide-y">
              {matches.length === 0 ? (
                <div className="p-6 text-gray-600">Sonuç yok.</div>
              ) : (
                matches.map((m, index) => {
                  const L = m.left_player_id ? pInfo[m.left_player_id]?.name ?? "—" : "—";
                  const R = m.right_player_id ? pInfo[m.right_player_id]?.name ?? "—" : "—";
                  const Lclub = m.left_player_id ? pInfo[m.left_player_id]?.club ?? "—" : "—";
                  const Rclub = m.right_player_id ? pInfo[m.right_player_id]?.club ?? "—" : "—";

                  const roundTag = m.round_no ? `R${m.round_no}` : m.group_name ? m.group_name : (m.stage ?? "").toString();
                  const leftWins = m.winner_player_id && m.left_player_id && m.winner_player_id === m.left_player_id;
                  const rightWins = m.winner_player_id && m.right_player_id && m.winner_player_id === m.right_player_id;

                  // ✅ Deterministik tarih: random/Date.now() yok
                  const rawDate = m.finished_at ?? m.scheduled_at ?? t.starts_at ?? t.ends_at;
                  const dateStr = rawDate ? fmtDateShort(rawDate) : "";

                  return (
                    <div key={m.id} className={`px-4 py-3 ${index % 2 === 0 ? "bg-white" : "bg-red-50/30"} transition-colors`}>
                      {/* Masaüstü */}
                      <div className="hidden md:grid grid-cols-[96px,1.2fr,56px,1.2fr,80px,92px] items-center gap-x-3">
                        <div>
                          <span className="inline-flex items-center rounded-full bg-red-50 text-red-700 ring-1 ring-red-200 text-[11px] px-2 py-0.5">
                            {roundTag || "—"}
                          </span>
                        </div>

                        <div className="min-w-0 flex items-start gap-2">
                          {leftWins ? <span className="mt-0.5">🏆</span> : <span className="w-4" />}
                          <div className="min-w-0">
                            <div className={leftWins ? "truncate font-semibold" : "truncate"}>{L}</div>
                            <div className="text-[11px] text-gray-500 uppercase tracking-wide truncate">{Lclub}</div>
                          </div>
                        </div>

                        <div className="flex items-center justify-center"><VsBadge /></div>

                        <div className="min-w-0 flex items-start gap-2">
                          {rightWins ? <span className="mt-0.5">🏆</span> : <span className="w-4" />}
                          <div className="min-w-0">
                            <div className={rightWins ? "truncate font-semibold" : "truncate"}>{R}</div>
                            <div className="text-[11px] text-gray-500 uppercase tracking-wide truncate">{Rclub}</div>
                          </div>
                        </div>

                        <div className="text-center font-semibold tabular-nums">{m.score_str || "—"}</div>
                        <div className="text-right text-sm text-gray-700 tabular-nums">{dateStr || "—"}</div>
                      </div>

                      {/* Mobil */}
                      <div className="md:hidden">
                        <div className="flex items-start justify-between gap-3">
                          <span className="inline-flex items-center rounded-full bg-red-50 text-red-700 ring-1 ring-red-200 text-[11px] px-2 py-0.5">
                            {roundTag || "—"}
                          </span>
                          <div className="text-sm font-semibold tabular-nums">{m.score_str || "—"}</div>
                        </div>

                        <div className="mt-2 grid grid-cols-[1fr,24px,1fr] items-start gap-3">
                          <div className="min-w-0">
                            <div className={leftWins ? "font-semibold truncate" : "truncate"}>{L}</div>
                            <div className="text-[11px] text-gray-500 uppercase tracking-wide truncate">{Lclub}</div>
                          </div>
                          <div className="flex justify-center"><VsBadge /></div>
                          <div className="min-w-0 text-right">
                            <div className={rightWins ? "font-semibold truncate" : "truncate"}>{R}</div>
                            <div className="text-[11px] text-gray-500 uppercase tracking-wide truncate">{Rclub}</div>
                          </div>
                        </div>

                        <div className="mt-1 text-xs text-gray-600 tabular-nums">{dateStr || "—"}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- Sıralama (kısaltılmış blok) --- */}
      {tab === "siralama" && (
        <div className="bg-transparent">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(["WOMEN", "MEN", "MIXED"] as const).map((key) => {
              const list = rankings.filter((r) => r.division === key).sort((a, b) => (a.rank_no ?? 9999) - (b.rank_no ?? 9999));
              if (list.length === 0) return null;

              const top4 = list.slice(0, 4);
              const rest = list.slice(4);
              const leader = top4[0];
              const next3 = top4.slice(1);

              return (
                <section key={key} className="bg-white rounded-2xl ring-1 ring-gray-200 p-3">
                  <header className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                      {divisionIcon(key)}
                      <span>{divisionLabelLong(key)}</span>
                    </div>
                    <span className="text-xs text-gray-500">Toplam {list.length}</span>
                  </header>

                  <div className="mx-auto md:max-w-[92%] max-w-[96%] rounded-2xl bg-gradient-to-b from-red-50/70 to-white ring-1 ring-red-200 p-3 mb-4 shadow-sm">
                    {leader && (
                      <div className="rounded-xl bg-white ring-1 ring-red-200 p-3 mb-3 flex items-start justify-between">
                        <div className="min-w-0">
                          <div className="font-bold uppercase tracking-wide text-gray-800 truncate">
                            {leader.player?.full_name ?? "—"}
                          </div>
                          <div className="text-xs text-gray-600 truncate">{leader.player?.club_name ?? "—"}</div>
                        </div>
                        <div className="text-right">
                          <div className="inline-flex items-center gap-1 rounded-full bg-red-50 ring-1 ring-red-200 px-2 py-0.5 text-red-700 text-xs">
                            🥇 <span>#{leader.rank_no}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      {next3.map((r) => (
                        <div key={r.id} className="flex items-center justify-between rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2 hover:bg-gray-50 transition-colors">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">
                              {r.rank_no <= 3 ? (r.rank_no === 2 ? "🥈" : "🥉") : ""} #{r.rank_no}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate font-semibold">{r.player?.full_name ?? "—"}</div>
                              <div className="text-[11px] text-gray-500 truncate">{r.player?.club_name ?? "—"}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {rest.map((r) => (
                      <div key={r.id} className="rounded-full ring-1 ring-gray-200 bg-white px-3 py-2 hover:bg-gray-50 transition-colors">
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200 tabular-nums shrink-0">#{r.rank_no}</span>
                          <div className="flex-1 min-w-0 font-medium truncate">{r.player?.full_name ?? "—"}</div>
                          <div className="text-[11px] text-gray-500 uppercase tracking-wide truncate max-w-[45%] text-right">
                            {r.player?.club_name ?? "—"}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}

            {rankings.length === 0 && (
              <div className="bg-white rounded-2xl ring-1 ring-gray-200 p-6 text-gray-600">Sıralama bulunamadı.</div>
            )}
          </div>
        </div>
      )}

      {/* --- Win-Loss --- */}
      {tab === "winloss" && (
        <div className="grid md:grid-cols-[320px,1fr] gap-6">
          {/* Filtre paneli */}
          <form action={`/tournaments/${t.slug ?? t.id}`} className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 h-fit">
            <h3 className="font-semibold mb-3">Filtreler</h3>

            <label className="text-sm text-gray-600">Cinsiyet</label>
            <select name="wgender" defaultValue={(sp.wgender ?? "").toString()} className="mt-1 mb-3 w-full border rounded-lg px-2 py-2 text-sm">
              <option value="">Tümü</option>
              <option value="F">Kadın</option>
              <option value="M">Erkek</option>
            </select>

            <label className="text-sm text-gray-600">İsim</label>
            <input name="wname" defaultValue={(sp.wname ?? "").toString()} placeholder="Ad veya soyad" className="mt-1 mb-3 w-full border rounded-lg px-3 py-2 text-sm" />

            <label className="text-sm text-gray-600">Kulüp</label>
            <input name="wclub" defaultValue={(sp.wclub ?? "").toString()} placeholder="Kulüp adı" className="mt-1 mb-4 w-full border rounded-lg px-3 py-2 text-sm" />

            <input type="hidden" name="tab" value="winloss" />
            <input type="hidden" name="wpage" value="1" />

            <div className="flex gap-2">
              <button className="h-9 flex-1 rounded-md bg-red-600 px-4 text-white hover:bg-red-700">Uygula</button>
              <Link
                href={`/tournaments/${t.slug ?? t.id}?tab=winloss`}
                className="h-9 flex-1 inline-flex items-center justify-center rounded-md border px-4 hover:bg-gray-50"
              >
                Temizle
              </Link>
            </div>
          </form>

          {/* Liste */}
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 overflow-hidden">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-red-600 text-white text-[13px] font-semibold uppercase tracking-wide">
                  <th className="px-4 py-3 text-left w-16">Sıra</th>
                  <th className="px-4 py-3 text-left">Oyuncu</th>
                  <th className="px-4 py-3 text-left">Kulüp</th>
                  <th className="px-4 py-3 text-right w-20">Gal.</th>
                  <th className="px-4 py-3 text-right w-20">Mağ.</th>
                </tr>
              </thead>

              <tbody>
                {wlRows.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-600">Kayıt bulunamadı.</td></tr>
                ) : (
                  wlRows.map((row, i) => {
                    const pageNo = Math.max(1, parseInt((sp.wpage ?? "1").toString(), 10) || 1);
                    const globalIndex = (pageNo - 1) * 30 + i + 1;
                    const p = wlPlayer[row.player_id];
                    return (
                      <tr key={row.player_id} className="border-b border-gray-200 hover:bg-red-50/40 transition-colors">
                        <td className="px-4 py-3 tabular-nums">{globalIndex}</td>
                        <td className="px-4 py-3 font-semibold text-gray-900">{p?.name ?? "—"}</td>
                        <td className="px-4 py-3 text-gray-700">{p?.club ?? "—"}</td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold">{row.wins}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{row.losses}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {/* Alt çubuk: toplam + sayfa kontrolü */}
            {(() => {
              const PAGE_SIZE = 30;
              const totalPages = Math.max(1, Math.ceil(wlTotal / PAGE_SIZE));
              const cur = Math.max(1, parseInt((sp.wpage ?? "1").toString(), 10) || 1);
              const mk = (p: number) => {
                const usp = new URLSearchParams();
                usp.set("tab", "winloss");
                if (sp.wgender) usp.set("wgender", (sp.wgender as string).toString());
                if (sp.wname) usp.set("wname", (sp.wname as string).toString());
                if (sp.wclub) usp.set("wclub", (sp.wclub as string).toString());
                usp.set("wpage", String(p));
                return `/tournaments/${t.slug ?? t.id}?${usp.toString()}`;
              };
              return (
                <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200">
                  <div className="text-sm text-gray-600">Toplam: {wlTotal}</div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={mk(Math.max(1, cur - 1))}
                      className={`px-3 h-8 inline-flex items-center rounded-md border text-sm ${
                        cur <= 1 ? "pointer-events-none opacity-50" : "hover:bg-red-50/50 border-gray-200"
                      }`}
                    >
                      ‹ Önceki
                    </Link>
                    <span className="text-sm text-gray-700">Sayfa {cur} / {totalPages}</span>
                    <Link
                      href={mk(Math.min(totalPages, cur + 1))}
                      className={`px-3 h-8 inline-flex items-center rounded-md border text-sm ${
                        cur >= totalPages ? "pointer-events-none opacity-50" : "hover:bg-red-50/50 border-gray-200"
                      }`}
                    >
                      Sonraki ›
                    </Link>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* --- Duyurular --- */}
      {tab === "duyurular" && (
        <>
          <form
            action={`/tournaments/${t.slug ?? t.id}`}
            className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 mb-4 flex flex-wrap items-center gap-3"
          >
            <input name="aq" defaultValue={sp.aq ?? ""} placeholder="Başlık veya özet ara…" className="border rounded-lg px-3 py-1.5 text-sm w-64" />
            <select name="astatus" defaultValue={sp.astatus ?? ""} className="border rounded-lg px-2 py-1.5 text-sm">
              <option value="">Durum (Tümü)</option>
              <option value="published">published</option>
              <option value="draft">draft</option>
              <option value="archived">archived</option>
              <option value="Yayında">Yayında</option>
              <option value="Taslak">Taslak</option>
              <option value="Arşiv">Arşiv</option>
            </select>
            <input type="hidden" name="tab" value="duyurular" />
            <div className="ml-auto flex gap-2">
              <button className="h-9 rounded-md bg-red-600 px-4 text-white hover:bg-red-700">Uygula</button>
              <Link
                className="h-9 inline-flex items-center rounded-md border px-4 hover:bg-gray-50"
                href={`/tournaments/${t.slug ?? t.id}?tab=duyurular`}
              >
                Sıfırla
              </Link>
            </div>
          </form>

          <div className="text-sm text-gray-600 mb-2">Toplam duyuru: {totalAnns}</div>

          <div className="grid md:grid-cols-2 gap-6">
            {anns.length === 0 ? (
              <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-6 text-gray-600">Sonuç bulunamadı.</div>
            ) : (
              anns.map((a) => (
                <Link
                  key={a.id}
                  href={`/tournaments/${t.slug ?? t.id}/announcements/${a.slug ?? a.id}`}
                  className="group block bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 overflow-hidden hover:shadow-md transition"
                >
                  <div className="aspect-[16/9] bg-gray-100 overflow-hidden">
                    {/* görsel */}
                    {a.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={a.image_url}
                        alt={a.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition"
                        referrerPolicy="no-referrer"
                      />
                    ) : null}
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs mb-1">
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">TURNUVA</span>
                      {a.status ? <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">{a.status}</span> : null}
                      <span className="text-gray-500">{a.published_at ? fmtDate(a.published_at) : ""}</span>
                    </div>
                    <div className="font-semibold line-clamp-2">{a.title}</div>
                    {a.summary ? <p className="text-sm text-gray-700 mt-2 line-clamp-2">{a.summary}</p> : null}
                  </div>
                </Link>
              ))
            )}
          </div>
        </>
      )}

      {/* --- İletişim --- */}
      {tab === "iletisim" && (
        <div className="grid md:grid-cols-[1fr,320px] gap-6">
          {/* Sol: Harita + Tesis Bilgileri */}
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 flex flex-col">
            <div className="mb-4 rounded-xl overflow-hidden aspect-[16/9] bg-gray-100">
              {t.map_embed_url ? (
                <iframe
                  src={t.map_embed_url}
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/map-placeholder.png" alt="Harita" className="w-full h-full object-cover" />
              )}
            </div>

            <div className="mt-auto">
              <h3 className="font-semibold text-gray-900 mb-2">Tesis Bilgileri</h3>
              <div className="text-sm text-gray-700 space-y-2">
                {t.venue_address && <p>{t.venue_address}</p>}
                <ul className="list-disc list-inside space-y-1">
                  {t.venue_info && <li>{t.venue_info}</li>}
                  {t.parking_info && <li>{t.parking_info}</li>}
                  {t.entrance_info && <li>{t.entrance_info}</li>}
                </ul>
              </div>
            </div>
          </div>

          {/* Sağ: İletişim + Acil Durum */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-2">İletişim</h3>
              <div className="text-sm text-gray-700 space-y-1">
                {t.coordinator_name && <p>Koordinatör: <span className="font-semibold">{t.coordinator_name}</span></p>}
                {t.coordinator_email && (
                  <p>
                    E-Posta:{" "}
                    <Link href={`mailto:${t.coordinator_email}`} className="text-blue-600 hover:underline">
                      {t.coordinator_email}
                    </Link>
                  </p>
                )}
                {t.coordinator_phone && <p>Telefon: {t.coordinator_phone}</p>}
              </div>
            </div>

            {t.emergency_info && (
              <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
                <h3 className="font-semibold text-gray-900 mb-2">Acil Durum</h3>
                <p className="text-sm text-gray-700">{t.emergency_info}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
