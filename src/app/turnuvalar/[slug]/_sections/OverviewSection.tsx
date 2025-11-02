import Link from "next/link";

import VsBadge from "../_components/VsBadge";
import { fetchOverviewData } from "../_lib/fetchers";
import { fmtDate } from "../_lib/format";
import { getClient } from "../_lib/supa";
import { Tournament, TMatch } from "../_lib/types";

export default async function OverviewSection({ t }: { t: Tournament }) {
  const supabase = await getClient();
  const { anns, rankW, rankM, matchesW, matchesM, playersW, playersM } =
    await fetchOverviewData(supabase, t.id);

  // === Maçlardaki oyuncu isim/klüp bilgisi ===
  const gPInfo: Record<string, { name: string; club?: string | null }> = {};
  {
    const ids = new Set<string>();
    const collect = (arr: TMatch[]) => {
      for (const m of arr) {
        if (m.left_player_id) ids.add(m.left_player_id);
        if (m.right_player_id) ids.add(m.right_player_id);
      }
    };
    collect(matchesW);
    collect(matchesM);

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

  return (
    <div className="space-y-5">
      {/* --- Duyurular (son 5) --- */}
      <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Duyurular (Son 5)</h3>
          <Link
            href={`/turnuvalar/${t.slug ?? t.id}?tab=duyurular`}
            className="text-xs text-blue-600 hover:underline"
          >
            Tümünü Gör →
          </Link>
        </div>
        {anns.length === 0 ? (
          <div className="text-sm text-gray-600">Duyuru bulunamadı.</div>
        ) : (
          <div className="grid md:grid-cols-5 gap-3">
            {anns.map((a) => (
              <Link
                key={a.id}
                href={`/turnuvalar/${t.slug ?? t.id}/announcements/${a.slug ?? a.id}`}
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
                  <div className="text-xs text-gray-500">
                    {a.published_at ? fmtDate(a.published_at) : ""}
                  </div>
                  <div className="text-sm font-semibold line-clamp-2">{a.title}</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* --- İlk 4 Sıralama --- */}
      <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">İlk 4 Sıralama</h3>
          <Link
            href={`/turnuvalar/${t.slug ?? t.id}?tab=siralama`}
            className="text-xs text-blue-600 hover:underline"
          >
            Tümünü Gör →
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {[
            { key: "WOMEN" as const, title: "Kız", data: rankW },
            { key: "MEN" as const, title: "Erkek", data: rankM },
          ].map(({ key, title, data }) => (
            <div key={key} className="rounded-2xl ring-1 ring-gray-200 p-3">
              <div className="flex items-center gap-2 text-sm font-semibold mb-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    key === "WOMEN" ? "bg-pink-500" : "bg-sky-500"
                  }`}
                />
                {title}
              </div>

              <div className="space-y-2">
                {data.length === 0 ? (
                  <div className="text-sm text-gray-600">Kayıt yok.</div>
                ) : (
                  data.map((r: any, i: number) => (
                    <div
                      key={r.id}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 ring-1 ${
                        i === 0
                          ? "ring-red-300 bg-red-50/60"
                          : "ring-gray-200 bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">
                          #{r.rank_no}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold">
                            {r.player?.full_name ?? "—"}
                          </div>
                          <div className="text-[11px] text-gray-500 truncate">
                            {r.player?.club_name ?? "—"}
                          </div>
                        </div>
                      </div>
                      {i === 0 && (
                        <span className="text-xs text-red-600 inline-flex items-center gap-1">
                          🥇 <b>#{r.rank_no}</b>
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* --- Maçlar (Kadın/Erkek) --- */}
      <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Maçlar</h3>
          <Link
            href={`/turnuvalar/${t.slug ?? t.id}?tab=sonuclar`}
            className="text-xs text-blue-600 hover:underline"
          >
            Tümünü Gör →
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {[
            { key: "WOMEN" as const, title: "Kız", list: matchesW },
            { key: "MEN" as const, title: "Erkek", list: matchesM },
          ].map(({ key, title, list }) => (
            <div key={key} className="rounded-2xl ring-1 ring-gray-200 p-3">
              <div className="flex items-center gap-2 text-sm font-semibold mb-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    key === "WOMEN" ? "bg-pink-500" : "bg-sky-500"
                  }`}
                />
                {title}
              </div>

              <div className="grid grid-cols-1 gap-2">
                {list.length === 0 ? (
                  <div className="text-sm text-gray-600">Kayıt yok.</div>
                ) : (
                  list.map((m) => {
                    const L = m.left_player_id
                      ? gPInfo[m.left_player_id]?.name ?? "—"
                      : "—";
                    const R = m.right_player_id
                      ? gPInfo[m.right_player_id]?.name ?? "—"
                      : "—";
                    const Lc = m.left_player_id
                      ? gPInfo[m.left_player_id]?.club ?? "—"
                      : "—";
                    const Rc = m.right_player_id
                      ? gPInfo[m.right_player_id]?.club ?? "—"
                      : "—";
                    return (
                      <div
                        key={m.id}
                        className="rounded-xl ring-1 ring-gray-200 bg-white px-3 py-2"
                      >
                        <div className="grid grid-cols-[1fr,28px,1fr,40px] items-center gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-semibold">
                              {L}
                            </div>
                            <div className="text-[11px] text-gray-500 truncate uppercase">
                              {Lc}
                            </div>
                          </div>
                          <div className="flex justify-center">
                            <VsBadge />
                          </div>
                          <div className="min-w-0 text-right">
                            <div className="truncate text-[13px] font-semibold">
                              {R}
                            </div>
                            <div className="text-[11px] text-gray-500 truncate uppercase">
                              {Rc}
                            </div>
                          </div>
                          <div className="text-right tabular-nums font-semibold">
                            {m.score_str ?? "—"}
                          </div>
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

      {/* --- Katılımcılar (ilk 8) --- */}
      <section className="bg-white rounded-2xl ring-1 ring-gray-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Katılımcılar</h3>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {[
            {
              key: "WOMEN" as const,
              title: "Kız",
              list: playersW,
              color: "bg-pink-50 ring-pink-200 text-pink-700",
            },
            {
              key: "MEN" as const,
              title: "Erkek",
              list: playersM,
              color: "bg-sky-50 ring-sky-200 text-sky-700",
            },
          ].map(({ key, title, list, color }) => (
            <div key={key} className="rounded-2xl ring-1 ring-gray-200 p-3">
              <div className="flex items-center gap-2 text-sm font-semibold mb-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    key === "WOMEN" ? "bg-pink-500" : "bg-sky-500"
                  }`}
                />
                {title}
              </div>

              <div className="grid grid-cols-1 gap-2">
                {list.length === 0 ? (
                  <div className="text-sm text-gray-600">Kayıt yok.</div>
                ) : (
                  list.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl ring-1 ring-gray-200 bg-white px-3 py-2 flex items-center justify-between"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{p.full_name}</div>
                        <div className="text-[11px] text-gray-500 truncate">
                          {p.club_name ?? "—"}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] ring-1 ${color}`}
                      >
                        {p.gender === "F" ? "Kız" : "Erkek"}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
