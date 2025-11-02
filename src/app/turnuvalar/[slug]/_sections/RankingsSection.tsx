// Sıralama sekmesi – turnuva public sayfası için
// Path: src/app/turnuvalar/[slug]/_sections/RankingsSection.tsx
import { getClient } from "../_lib/supa";

type RankRow = {
  id: string;
  rank_no: number | null;
  points: number | null;
  division: "WOMEN" | "MEN" | "MIXED" | null;
  player:
    | {
        full_name: string;
        club_name: string | null;
        gender: string | null;
        birth_year: number | null;
      }
    | null;
};

type Props = {
  t: { id: string };           // page.tsx içinden geçiyoruz
  sp?: Record<string, unknown>; // gelecekte sayfalama vb. için
};

/* küçük yardımcılar */
const divisionLabelLong = (d?: string | null) =>
  d === "WOMEN" ? "Kızlar" : d === "MEN" ? "Erkekler" : d === "MIXED" ? "Karma" : "—";

const divisionIcon = (d?: string | null) => (
  <span className="text-[13px]">{d === "WOMEN" ? "🚺" : d === "MEN" ? "🚹" : "⚧"}</span>
);

export default async function RankingsSection({ t }: Props) {
  const supabase = await getClient();

  // Veriyi çek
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
    .order("rank_no", { ascending: true });

  const rows = (data ?? []).map((r: any): RankRow => {
    const p = Array.isArray(r.player) ? r.player[0] : r.player;
    return {
      id: r.id,
      rank_no: r.rank_no ?? null,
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
    };
  });

  // Böl ve sırala
  type Div = NonNullable<RankRow["division"]>;
  const byDiv = (div: Div) =>
    rows
      .filter((r) => r.division === div)
      .sort((a, b) => {
        const ra = a.rank_no ?? 9_999;
        const rb = b.rank_no ?? 9_999;
        return ra - rb;
      });

  const women = byDiv("WOMEN");
  const men = byDiv("MEN");
  const mixed = byDiv("MIXED");

  // <- dikkat: burada 'as const' kullanıyoruz ki literal tipler bozulmasın
  const blocks: { key: Div; list: RankRow[] }[] = [
    { key: "WOMEN" as const, list: women },
    { key: "MEN" as const, list: men },
    { key: "MIXED" as const, list: mixed },
  ].filter((b) => b.list.length > 0);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {blocks.length === 0 ? (
        <div className="bg-white rounded-2xl ring-1 ring-gray-200 p-6 text-gray-600">
          Sıralama bulunamadı.
        </div>
      ) : (
        blocks.map(({ key, list }) => {
          const top4 = list.slice(0, 4);
          const rest = list.slice(4);
          const leader = top4[0];
          const next3 = top4.slice(1);

          return (
            <section key={key} className="bg-white rounded-2xl ring-1 ring-gray-200 p-3">
              <header className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                  {divisionIcon(key)} <span>{divisionLabelLong(key)}</span>
                </div>
                <span className="text-xs text-gray-500">Toplam {list.length}</span>
              </header>

              {/* Lider kutusu + 2-3-4 */}
              <div className="mx-auto md:max-w-[92%] max-w-[96%] rounded-2xl bg-gradient-to-b from-red-50/70 to-white ring-1 ring-red-200 p-3 mb-4 shadow-sm">
                {leader && (
                  <div className="rounded-xl bg-white ring-1 ring-red-200 p-3 mb-3 flex items-start justify-between">
                    <div className="min-w-0">
                      <div className="font-bold uppercase tracking-wide text-gray-800 truncate">
                        {leader.player?.full_name ?? "—"}
                      </div>
                      <div className="text-xs text-gray-600 truncate">
                        {leader.player?.club_name ?? "—"}
                      </div>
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
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">
                          {r.rank_no && r.rank_no <= 3 ? (r.rank_no === 2 ? "🥈" : "🥉") : ""} #{r.rank_no}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{r.player?.full_name ?? "—"}</div>
                          <div className="text-[11px] text-gray-500 truncate">
                            {r.player?.club_name ?? "—"}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Diğerleri */}
              <div className="space-y-2">
                {rest.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-full ring-1 ring-gray-200 bg-white px-3 py-2 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200 tabular-nums shrink-0">
                        #{r.rank_no}
                      </span>
                      <div className="flex-1 min-w-0 font-medium truncate">
                        {r.player?.full_name ?? "—"}
                      </div>
                      <div className="text-[11px] text-gray-500 uppercase tracking-wide truncate max-w-[45%] text-right">
                        {r.player?.club_name ?? "—"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
