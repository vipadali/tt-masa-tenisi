// src/app/turnuvalar/[slug]/_sections/WinLossSection.tsx
import { foldTR } from "../_lib/format";
import { getClient } from "../_lib/supa";
import { Tournament } from "../_lib/types";

/* Win/Loss hesaplama yardımcıları */
type WLRow = { player_id: string; wins: number; losses: number };
const parseScore = (s?: string | null): { a: number; b: number } | null => {
  if (!s) return null;
  const m = s.match(/^\s*(\d+)\s*[-:]\s*(\d+)\s*$/);
  if (!m) return null;
  return { a: +m[1], b: +m[2] };
};

export default async function WinLossSection({
  t,
  sp,
}: {
  t: Tournament;
  sp: { [k: string]: string | string[] | undefined };
}) {
  const supabase = await getClient();

  const wq = (sp.wq ?? sp.mq ?? "").toString().trim();       // isim/klüp arama
  const wgender = (sp.wgender ?? "").toString().trim();       // "F" | "M" | ""
  const wpage = Math.max(1, parseInt((sp.wpage ?? "1").toString(), 10) || 1);
  const PAGE_SIZE = 30;

  // 1) Oyuncular (tek sorgu – sözlük)
  type P = { id: string; full_name: string; club_name: string | null; gender: "F" | "M" | null };
  const { data: pl } = await supabase
    .from("tournament_players")
    .select("id, full_name, club_name, gender")
    .eq("tournament_id", t.id);
  const players: Record<string, P> = {};
  (pl ?? []).forEach((p) => (players[p.id] = p as P));

  // 2) Tamamlanan maçlar → WL istatistiği
  const { data: ms } = await supabase
    .from("tournament_matches")
    .select("left_player_id, right_player_id, winner_player_id, score_str, status")
    .eq("tournament_id", t.id)
    .eq("status", "COMPLETED");

  const stat = new Map<string, WLRow>();
  const add = (pid?: string | null, w = 0, l = 0) => {
    if (!pid) return;
    if (!stat.has(pid)) stat.set(pid, { player_id: pid, wins: 0, losses: 0 });
    const r = stat.get(pid)!;
    r.wins += w;
    r.losses += l;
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
    const sc = parseScore(m.score_str);
    if (sc) {
      if (sc.a > sc.b) {
        add(L, 1, 0);
        add(R, 0, 1);
      } else if (sc.b > sc.a) {
        add(R, 1, 0);
        add(L, 0, 1);
      }
    }
  });

  let rows = Array.from(stat.values());

  // 3) Filtreler (Türkçe-insensitive arama + cinsiyet)
  if (wgender === "F" || wgender === "M") {
    rows = rows.filter((r) => players[r.player_id]?.gender === wgender);
  }
  if (wq) {
    const f = foldTR(wq);
    rows = rows.filter((r) => {
      const p = players[r.player_id];
      if (!p) return false;
      return foldTR(p.full_name).includes(f) || foldTR(p.club_name ?? "").includes(f);
    });
  }

  // 4) Sıralama (wins desc, losses asc, isim)
  rows.sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (a.losses !== b.losses) return a.losses - b.losses;
    const pa = players[a.player_id]?.full_name ?? "";
    const pb = players[b.player_id]?.full_name ?? "";
    return pa.localeCompare(pb, "tr");
  });

  // 5) Sayfalama
  const total = rows.length;
  const from = (wpage - 1) * PAGE_SIZE;
  const pageRows = rows.slice(from, from + PAGE_SIZE);

  const makeHref = (p: number) => {
    const usp = new URLSearchParams();
    usp.set("tab", "winloss");
    if (wq) usp.set("wq", wq);
    if (wgender) usp.set("wgender", wgender);
    usp.set("wpage", String(p));
    return `/turnuvalar/${t.slug ?? t.id}?${usp.toString()}`;
  };

  return (
    <div className="grid md:grid-cols-[320px,1fr] gap-6">
      {/* Filtre paneli */}
      <form
        action={`/turnuvalar/${t.slug ?? t.id}`}
        className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 h-fit"
      >
        <h3 className="font-semibold mb-3">Filtreler</h3>

        <label className="text-sm text-gray-600">İsim / Kulüp</label>
        <input
          name="wq"
          defaultValue={wq}
          placeholder="Oyuncu adı veya kulüp"
          className="mt-1 mb-3 w-full border rounded-lg px-3 py-2 text-sm"
        />

        <label className="text-sm text-gray-600">Cinsiyet</label>
        <select
          name="wgender"
          defaultValue={wgender}
          className="mt-1 mb-4 w-full border rounded-lg px-2 py-2 text-sm"
        >
          <option value="">Tümü</option>
          <option value="F">Kadın</option>
          <option value="M">Erkek</option>
        </select>

        <input type="hidden" name="tab" value="winloss" />
        <input type="hidden" name="wpage" value="1" />

        <div className="flex gap-2">
          <button className="h-9 flex-1 rounded-md bg-red-600 px-4 text-white hover:bg-red-700">
            Uygula
          </button>
          <a
            href={`/turnuvalar/${t.slug ?? t.id}?tab=winloss`}
            className="h-9 flex-1 inline-flex items-center justify-center rounded-md border px-4 hover:bg-gray-50"
          >
            Temizle
          </a>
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
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-600">
                  Kayıt bulunamadı.
                </td>
              </tr>
            ) : (
              pageRows.map((r, i) => {
                const idx = from + i + 1;
                const p = players[r.player_id];
                return (
                  <tr key={r.player_id} className="border-b border-gray-200 hover:bg-red-50/40 transition-colors">
                    <td className="px-4 py-3 tabular-nums">{idx}</td>
                    <td className="px-4 py-3 font-semibold text-gray-900">{p?.full_name ?? "—"}</td>
                    <td className="px-4 py-3 text-gray-700">{p?.club_name ?? "—"}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">{r.wins}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{r.losses}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Alt bar: toplam + pager */}
        {(() => {
          const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
          const cur = Math.max(1, wpage);
          const pages: number[] = [];
          const start = Math.max(1, cur - 2);
          const end = Math.min(totalPages, start + 4);
          for (let i = start; i <= end; i++) pages.push(i);
          return (
            <div className="flex items-center justify-between px-4 py-3 border-t text-sm">
              <div className="text-gray-600">Toplam: {total}</div>
              <div className="flex items-center gap-1">
                <a
                  href={makeHref(Math.max(1, cur - 1))}
                  className={`px-3 h-8 inline-flex items-center rounded-md border ${
                    cur <= 1 ? "pointer-events-none opacity-50" : "hover:bg-red-50/50 border-gray-200"
                  }`}
                >
                  ‹ Önceki
                </a>
                {pages.map((p) => (
                  <a
                    key={p}
                    href={makeHref(p)}
                    className={`px-3 h-8 inline-flex items-center rounded-md border ${
                      p === cur ? "bg-red-600 text-white border-red-600" : "hover:bg-red-50/50 border-gray-200"
                    }`}
                  >
                    {p}
                  </a>
                ))}
                <a
                  href={makeHref(Math.min(totalPages, cur + 1))}
                  className={`px-3 h-8 inline-flex items-center rounded-md border ${
                    cur >= totalPages ? "pointer-events-none opacity-50" : "hover:bg-red-50/50 border-gray-200"
                  }`}
                >
                  Sonraki ›
                </a>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
