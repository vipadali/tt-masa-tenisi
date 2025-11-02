// src/app/turnuvalar/[slug]/_sections/ResultsSection.tsx
import VsBadge from "../_components/VsBadge";
import { fmtDateShort, foldTR } from "../_lib/format";
import { getClient } from "../_lib/supa";
import { Tournament, TMatch } from "../_lib/types";

/** Tarih gösterimi için: varsa finished/scheduled, yoksa turnuva aralığında id'ye bağlı sabit pseudo-random */
function stableDateMs(m: TMatch, t: Tournament): number {
  const f = m.finished_at ? new Date(m.finished_at) : null;
  const s = m.scheduled_at ? new Date(m.scheduled_at) : null;
  if (f || s) return (f ?? s)!.getTime();

  if (!t.starts_at || !t.ends_at) return 0;
  const start = new Date(t.starts_at).getTime();
  const end = new Date(t.ends_at).getTime();
  if (!(end > start)) return 0;

  const oneDay = 24 * 60 * 60 * 1000;
  const span = end - start + oneDay; // bitiş gününü de dahil et
  const hash = Array.from(m.id).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 0);
  return start + (hash % span);
}

/** Tur sırası: FINAL → SF → QF → R8 → R16 → R32 → R64 → PLAYOFF → MAIN → KNOCKOUT → GROUP */
function stageRank(stage?: string | null): number {
  switch ((stage ?? "").toUpperCase()) {
    case "FINAL": return 1;
    case "SF": return 2;
    case "QF": return 3;
    case "R8": return 4;
    case "R16": return 5;
    case "R32": return 6;
    case "R64": return 7;
    case "PLAYOFF": return 8;
    case "MAIN": return 9;
    case "KNOCKOUT": return 10;
    case "GROUP": return 11;
    default: return 50; // bilmediğimiz turlar en sona
  }
}

export default async function ResultsSection({
  t,
  sp,
}: {
  t: Tournament;
  sp: { [k: string]: string | string[] | undefined };
}) {
  const supabase = await getClient();

  // ---- Filtreler
  const mq = (sp.mq ?? "").toString().trim();           // İsim/Kulüp
  const mgender = (sp.mgender ?? "").toString().trim(); // "F" | "M" | ""
  const mstage = (sp.mstage ?? "").toString().trim();   // GROUP | KNOCKOUT | PLAYOFF | FINAL | R64 | R32 | R16 | R8 | QF | SF | MAIN
  const mpage = Math.max(1, parseInt((sp.mpage ?? "1").toString(), 10) || 1);
  const PAGE_SIZE = 20;

  // ---- Maçlar: turnuva + opsiyonel stage. Range yok; önce filtrele/sırala, sonra sayfala.
  let q = supabase
    .from("tournament_matches")
    .select(
      "id, stage, round_no, group_name, match_no, left_player_id, right_player_id, table_no, scheduled_at, finished_at, status, winner_player_id, score_str, division"
    )
    .eq("tournament_id", t.id)
    // DB tarafı sıralaması kritik değil; asıl sıralamayı client'ta tur önceliğine göre yapacağız
    .order("stage", { ascending: true })
    .order("round_no", { ascending: true, nullsFirst: true })
    .order("match_no", { ascending: true, nullsFirst: true })
    .limit(2000);

  if (mstage) q = q.eq("stage", mstage);

  const { data } = await q;
  let matches = (data ?? []) as TMatch[];

  // ---- Oyuncu sözlüğü: turnuvadaki TÜM oyuncuları tek sorguda çek
  const pInfo: Record<string, { name: string; club?: string | null; gender?: string | null }> = {};
  {
    const { data: pl } = await supabase
      .from("tournament_players")
      .select("id, full_name, club_name, gender")
      .eq("tournament_id", t.id);
    (pl ?? []).forEach((p) => {
      pInfo[p.id] = { name: p.full_name, club: p.club_name, gender: p.gender };
    });
  }

  // ---- İsim/Kulüp arama (Türkçe harf + case-insensitive)
  if (mq) {
    const nf = foldTR(mq);
    matches = matches.filter((m) => {
      const L = m.left_player_id ? pInfo[m.left_player_id]?.name ?? "" : "";
      const R = m.right_player_id ? pInfo[m.right_player_id]?.name ?? "" : "";
      const Lc = m.left_player_id ? pInfo[m.left_player_id]?.club ?? "" : "";
      const Rc = m.right_player_id ? pInfo[m.right_player_id]?.club ?? "" : "";
      return (
        foldTR(L).includes(nf) ||
        foldTR(R).includes(nf) ||
        foldTR(Lc).includes(nf) ||
        foldTR(Rc).includes(nf)
      );
    });
  }

  // ---- Cinsiyet filtresi
  if (mgender === "F" || mgender === "M") {
    matches = matches.filter((m) => {
      const lg = m.left_player_id ? pInfo[m.left_player_id]?.gender : undefined;
      const rg = m.right_player_id ? pInfo[m.right_player_id]?.gender : undefined;
      return lg === mgender && rg === mgender;
    });
  }

  // ---- Tura göre sıralama: FINAL → ... → GROUP
  matches.sort((a, b) => {
    const sa = stageRank(a.stage);
    const sb = stageRank(b.stage);
    if (sa !== sb) return sa - sb;

    // Aynı turdaysa önce GROUP adlarına göre (A, B ...), sonra round_no, sonra match_no
    if ((a.stage ?? "").toUpperCase() === "GROUP" && (b.stage ?? "").toUpperCase() === "GROUP") {
      const ga = (a.group_name ?? "").toString();
      const gb = (b.group_name ?? "").toString();
      if (ga !== gb) return ga.localeCompare(gb, "tr");
    }

    const ar = a.round_no ?? 9999;
    const br = b.round_no ?? 9999;
    if (ar !== br) return ar - br;

    const am = a.match_no ?? 9999;
    const bm = b.match_no ?? 9999;
    return am - bm;
  });

  const totalMatches = matches.length;
  const from = (mpage - 1) * PAGE_SIZE;
  const displayed = matches.slice(from, from + PAGE_SIZE);

  // ---- Pager linkleri
  const makeHref = (p: number) => {
    const usp = new URLSearchParams();
    usp.set("tab", "sonuclar");
    if (mq) usp.set("mq", mq);
    if (mgender) usp.set("mgender", mgender);
    if (mstage) usp.set("mstage", mstage);
    usp.set("mpage", String(p));
    return `/turnuvalar/${t.slug ?? t.id}?${usp.toString()}`;
  };

  return (
    <div className="grid md:grid-cols-[320px,1fr] gap-6">
      {/* Sol filtre paneli */}
      <form
        action={`/turnuvalar/${t.slug ?? t.id}`}
        className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 h-fit"
      >
        <h3 className="font-semibold mb-3">Filtreler</h3>

        <label className="text-sm text-gray-600">İsim / Kulüp</label>
        <input
          name="mq"
          defaultValue={mq}
          placeholder="Oyuncu adı veya kulüp"
          className="mt-1 mb-3 w-full border rounded-lg px-3 py-2 text-sm"
        />

        <label className="text-sm text-gray-600">Cinsiyet</label>
        <select
          name="mgender"
          defaultValue={mgender}
          className="mt-1 mb-3 w-full border rounded-lg px-2 py-2 text-sm"
        >
          <option value="">Tümü</option>
          <option value="F">Kadın</option>
          <option value="M">Erkek</option>
        </select>

        <label className="text-sm text-gray-600">Aşama</label>
        <select
          name="mstage"
          defaultValue={mstage}
          className="mt-1 mb-5 w-full border rounded-lg px-2 py-2 text-sm"
        >
          <option value="">Tüm aşamalar</option>
          <option value="GROUP">GROUP</option>
          <option value="KNOCKOUT">KNOCKOUT</option>
          <option value="PLAYOFF">PLAYOFF</option>
          <option value="FINAL">FINAL</option>
          <option value="R64">R64</option>
          <option value="R32">R32</option>
          <option value="R16">R16</option>
          <option value="R8">R8</option>
          <option value="QF">QF</option>
          <option value="SF">SF</option>
          <option value="MAIN">MAIN</option>
        </select>

        <input type="hidden" name="tab" value="sonuclar" />
        <div className="flex gap-2">
          <button className="h-9 flex-1 rounded-md bg-red-600 px-4 text-white hover:bg-red-700">
            Uygula
          </button>
          <a
            href={`/turnuvalar/${t.slug ?? t.id}?tab=sonuclar`}
            className="h-9 flex-1 inline-flex items-center justify-center rounded-md border px-4 hover:bg-gray-50"
          >
            Temizle
          </a>
        </div>
      </form>

      {/* Sağ: kırmızı başlıklı liste */}
      <div className="bg-white rounded-2xl ring-1 ring-gray-200 overflow-hidden">
        {/* Header */}
        <div className="hidden md:grid grid-cols-[140px,1.2fr,86px,1.2fr,90px,100px] items-center text-[13px] font-semibold text-gray-50 uppercase tracking-wide bg-red-600 px-4 py-2 border-b">
          <div>TUR</div>
          <div>OYUNCU A</div>
          <div className="text-center" />
          <div>OYUNCU B</div>
          <div className="text-center">SKOR</div>
          <div className="text-right">TARİH</div>
        </div>

        <div className="divide-y">
          {displayed.length === 0 ? (
            <div className="p-6 text-gray-600">Sonuç yok.</div>
          ) : (
            displayed.map((m, index) => {
              const L = m.left_player_id ? pInfo[m.left_player_id]?.name ?? "—" : "—";
              const R = m.right_player_id ? pInfo[m.right_player_id]?.name ?? "—" : "—";
              const Lclub = m.left_player_id ? pInfo[m.left_player_id]?.club ?? "—" : "—";
              const Rclub = m.right_player_id ? pInfo[m.right_player_id]?.club ?? "—" : "—";

              const roundTag =
                m.round_no ? `R${m.round_no}` : m.group_name ? m.group_name : (m.stage ?? "").toString();

              const leftWins =
                m.winner_player_id && m.left_player_id && m.winner_player_id === m.left_player_id;
              const rightWins =
                m.winner_player_id && m.right_player_id && m.winner_player_id === m.right_player_id;

              // Tarih: varsa kullan; yoksa stabil fallback
              let dateStr = "";
              const ms = stableDateMs(m, t);
              if (m.finished_at || m.scheduled_at) {
                dateStr = fmtDateShort(m.finished_at ?? m.scheduled_at);
              } else {
                dateStr = ms ? new Date(ms).toLocaleDateString("tr-TR") : "—";
              }

              return (
                <div
                  key={m.id}
                  className={`px-4 py-3 ${index % 2 === 0 ? "bg-white" : "bg-red-50/30"} transition-colors`}
                >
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

                    <div className="flex items-center justify-center">
                      <VsBadge />
                    </div>

                    <div className="min-w-0 flex items-start gap-2">
                      {rightWins ? <span className="mt-0.5">🏆</span> : <span className="w-4" />}
                      <div className="min-w-0">
                        <div className={rightWins ? "truncate font-semibold" : "truncate"}>{R}</div>
                        <div className="text-[11px] text-gray-500 uppercase tracking-wide truncate">{Rclub}</div>
                      </div>
                    </div>

                    <div className="text-center font-semibold tabular-nums">{m.score_str || "—"}</div>
                    <div className="text-right text-sm text-gray-700 tabular-nums">{dateStr}</div>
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
                      <div className="flex justify-center">
                        <VsBadge />
                      </div>
                      <div className="min-w-0 text-right">
                        <div className={rightWins ? "font-semibold truncate" : "truncate"}>{R}</div>
                        <div className="text-[11px] text-gray-500 uppercase tracking-wide truncate">{Rclub}</div>
                      </div>
                    </div>

                    <div className="mt-1 text-xs text-gray-600 tabular-nums">{dateStr}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Sayfalama */}
        {(() => {
          const totalPages = Math.max(1, Math.ceil(totalMatches / PAGE_SIZE));
          const current = Math.max(1, mpage);
          const pages: number[] = [];
          const start = Math.max(1, current - 2);
          const end = Math.min(totalPages, start + 4);
          for (let i = start; i <= end; i++) pages.push(i);

          return (
            <div className="flex items-center justify-between px-4 py-3 border-t text-sm">
              <div className="text-gray-600">
                Toplam: <b>{totalMatches}</b> • Sayfa {current}/{totalPages}
              </div>
              <div className="flex items-center gap-1">
                <a
                  href={makeHref(Math.max(1, current - 1))}
                  className={`px-3 h-8 inline-flex items-center rounded-md border ${
                    current <= 1 ? "pointer-events-none opacity-50" : "hover:bg-red-50/50 border-gray-200"
                  }`}
                >
                  ‹ Önceki
                </a>
                {pages.map((p) => (
                  <a
                    key={p}
                    href={makeHref(p)}
                    className={`px-3 h-8 inline-flex items-center rounded-md border ${
                      p === current ? "bg-red-600 text-white border-red-600" : "hover:bg-red-50/50 border-gray-200"
                    }`}
                  >
                    {p}
                  </a>
                ))}
                <a
                  href={makeHref(Math.min(totalPages, current + 1))}
                  className={`px-3 h-8 inline-flex items-center rounded-md border ${
                    current >= totalPages ? "pointer-events-none opacity-50" : "hover:bg-red-50/50 border-gray-200"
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
