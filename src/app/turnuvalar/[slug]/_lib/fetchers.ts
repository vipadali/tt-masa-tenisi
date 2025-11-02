import { Tournament, TMatch, TPlayer, TAnnouncement } from "./types";

const BASE_TOURNAMENT = `
  id, slug, name, city, venue, type, status, starts_at, ends_at, poster_url, year,
  venue_address, venue_info, parking_info, entrance_info, emergency_info,
  coordinator_name, coordinator_email, coordinator_phone, map_embed_url
`;

export async function getTournamentBySlugOrId(supabase: any, key: string): Promise<Tournament | null> {
  const bySlug = await supabase
    .from("tournaments")
    .select(BASE_TOURNAMENT)
    .eq("slug", key)
    .limit(1)
    .maybeSingle();                 // ← generic YOK
  if (bySlug.data) return bySlug.data as Tournament;

  const byId = await supabase
    .from("tournaments")
    .select(BASE_TOURNAMENT)
    .eq("id", key)
    .limit(1)
    .maybeSingle();                 // ← generic YOK
  return (byId.data as Tournament) ?? null;
}

export async function fetchOverviewData(supabase: any, tId: string) {
  const annsQ = supabase
    .from("tournament_announcements")
    .select("id, slug, title, summary, image_url, published_at, status")
    .eq("tournament_id", tId)
    .order("published_at", { ascending: false })
    .limit(5);

  const rankW = supabase
    .from("tournament_rankings")
    .select(`id, rank_no, points, division, player:player_id ( full_name, club_name, gender, birth_year )`)
    .eq("tournament_id", tId)
    .eq("division", "WOMEN")
    .order("rank_no")
    .limit(4);

  const rankM = supabase
    .from("tournament_rankings")
    .select(`id, rank_no, points, division, player:player_id ( full_name, club_name, gender, birth_year )`)
    .eq("tournament_id", tId)
    .eq("division", "MEN")
    .order("rank_no")
    .limit(4);

  const matchesW = supabase
    .from("tournament_matches")
    .select("id, left_player_id, right_player_id, winner_player_id, score_str, finished_at, division")
    .eq("tournament_id", tId)
    .eq("division", "WOMEN")
    .eq("status", "COMPLETED")
    .order("finished_at", { ascending: false })
    .limit(6);

  const matchesM = supabase
    .from("tournament_matches")
    .select("id, left_player_id, right_player_id, winner_player_id, score_str, finished_at, division")
    .eq("tournament_id", tId)
    .eq("division", "MEN")
    .eq("status", "COMPLETED")
    .order("finished_at", { ascending: false })
    .limit(6);

  const playersW = supabase
    .from("tournament_players")
    .select("id, full_name, club_name, gender")
    .eq("tournament_id", tId)
    .eq("gender", "F")
    .order("full_name")
    .limit(8);

  const playersM = supabase
    .from("tournament_players")
    .select("id, full_name, club_name, gender")
    .eq("tournament_id", tId)
    .eq("gender", "M")
    .order("full_name")
    .limit(8);

  const [anns, rw, rm, mw, mm, pw, pm] = await Promise.all([
    annsQ, rankW, rankM, matchesW, matchesM, playersW, playersM,
  ]);

  return {
    anns: (anns.data ?? []) as TAnnouncement[],
    rankW: (rw.data ?? []) as any[],
    rankM: (rm.data ?? []) as any[],
    matchesW: (mw.data ?? []) as TMatch[],
    matchesM: (mm.data ?? []) as TMatch[],
    playersW: (pw.data ?? []) as TPlayer[],
    playersM: (pm.data ?? []) as TPlayer[],
  };
}

// === Participants ===
export async function fetchParticipants(
  supabase: any,
  tId: string,
  opts: { q?: string; gender?: string; page?: number; pageSize?: number } = {}
) {
  const q = (opts.q ?? "").trim();
  const gender = (opts.gender ?? "").trim();
  const page = Math.max(1, Number(opts.page ?? 1));
  const pageSize = Math.max(1, Number(opts.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let sel = supabase
    .from("tournament_players")
    .select("id, full_name, gender, birth_year, club_name, status", { count: "exact" })
    .eq("tournament_id", tId)
    .order("full_name", { ascending: true });

  if (q) sel = sel.or(`full_name.ilike.%${q}%,club_name.ilike.%${q}%`);
  if (gender) sel = sel.eq("gender", gender);

  const { data, count, error } = await sel.range(from, to);
  if (error) throw error;

  return {
    rows: (data ?? []) as TPlayer[],
    total: count ?? (data ?? []).length,
    page,
    pageSize,
    from,
  };
}
// === Results ===
export async function fetchResults(
  supabase: any,
  tId: string,
  opts: {
    division?: string; // WOMEN | MEN | MIXED
    stage?: string;
    q?: string;
    page?: number;
    pageSize?: number;
  } = {}
) {
  const { division, stage, q } = opts;
  const page = Math.max(1, Number(opts.page ?? 1));
  const pageSize = Math.max(1, Number(opts.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let sel = supabase
    .from("tournament_matches")
    .select(
      "id, stage, round_no, group_name, match_no, left_player_id, right_player_id, winner_player_id, score_str, finished_at, division, status",
      { count: "exact" }
    )
    .eq("tournament_id", tId)
    .order("finished_at", { ascending: false });

  if (division) sel = sel.eq("division", division);
  if (stage) sel = sel.eq("stage", stage);
  if (q) {
    sel = sel.or(
      `left_player_id.ilike.%${q}%,right_player_id.ilike.%${q}%`
    );
  }

  const { data, count, error } = await sel.range(from, to);
  if (error) throw error;

  return {
    rows: (data ?? []) as TMatch[],
    total: count ?? (data ?? []).length,
    page,
    pageSize,
    from,
  };
}

// === Win-Loss ===
export async function fetchWinLoss(
  supabase: any,
  tId: string,
  opts: { division?: string } = {}
) {
  const div = opts.division ?? "";
  let sel = supabase
    .from("tournament_matches")
    .select(
      "winner_player_id, left_player_id, right_player_id, division, status"
    )
    .eq("tournament_id", tId)
    .eq("status", "COMPLETED");

  if (div) sel = sel.eq("division", div);
  const { data, error } = await sel;
  if (error) throw error;

  const rows = data ?? [];
  const stats: Record<
    string,
    { id: string; wins: number; losses: number; division?: string }
  > = {};
  for (const m of rows) {
    if (m.left_player_id)
      stats[m.left_player_id] ??= { id: m.left_player_id, wins: 0, losses: 0 };
    if (m.right_player_id)
      stats[m.right_player_id] ??= { id: m.right_player_id, wins: 0, losses: 0 };
    if (m.winner_player_id) {
      stats[m.winner_player_id].wins++;
      const loser =
        m.winner_player_id === m.left_player_id
          ? m.right_player_id
          : m.left_player_id;
      if (loser) stats[loser].losses++;
    }
  }
  return Object.values(stats);
}
