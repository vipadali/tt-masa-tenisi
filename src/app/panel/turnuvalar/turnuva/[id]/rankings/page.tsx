// src/app/panel/turnuvalar/turnuva/[id]/rankings/page.tsx
import { cookies } from "next/headers";
import React from "react";

import { importRankingsFromXlsx, updateRanking, deleteRanking } from "./actions";

import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Turnuva Sıralaması" };

type Div = "MEN" | "WOMEN" | "MIXED" | "UNKNOWN";
type RankingRow = {
  id: string;
  player_id: string;
  division: Div;
  rank_no: number | null;
  points: number | null;
  created_at: string;
};
type PlayerRow = { id: string; full_name: string; gender: "M" | "F" | null };

const toStr = (v: unknown) => (typeof v === "string" ? v : "");

const trDivision = (d: Div) =>
  d === "MEN" ? "ERKEK" : d === "WOMEN" ? "KADIN" : d === "MIXED" ? "KARMA" : "Bilinmiyor";

export default async function RankingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  const q = toStr(sp.q).trim();
  const division = (toStr(sp.division).toUpperCase() || "ALL") as "ALL" | Div;
  const sort = (toStr(sp.sort) || "rank_asc") as "rank_asc" | "name_az" | "points_desc";
  const editId = toStr(sp.edit) || "";

  const supabase = await createRSCClient();

  // flash mesaj (actions.ts httpOnly:false ile set ediyor)
  const flashCookie = (await cookies()).get("flash")?.value;
  let flash: { type: "success" | "error"; text: string } | null = null;
  try {
    if (flashCookie) flash = JSON.parse(flashCookie);
  } catch {}

  // oyuncular
  const { data: players } = await supabase
    .from("tournament_players")
    .select("id,full_name,gender")
    .eq("tournament_id", id);

  const playersMap = new Map<string, PlayerRow>();
  (players ?? []).forEach((p) => playersMap.set((p as any).id, p as PlayerRow));

  // sıralamalar
  let rQuery = supabase
    .from("tournament_rankings")
    .select("id,player_id,division,rank_no,points,created_at")
    .eq("tournament_id", id);

  if (division !== "ALL") rQuery = rQuery.eq("division", division);

  if (sort === "rank_asc") {
    rQuery = rQuery.order("division", { ascending: true }).order("rank_no", { ascending: true });
  } else {
    rQuery = rQuery.order("created_at", { ascending: false });
  }

  const { data: raw, error } = await rQuery;
  if (error) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-6">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Hata: {error.message}
        </div>
      </main>
    );
  }
  let rows = (raw ?? []) as RankingRow[];

  // arama + ek sıralamalar (client filtreleri)
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((r) => (playersMap.get(r.player_id)?.full_name || "").toLowerCase().includes(needle));
  }
  if (sort === "name_az") {
    rows = rows.sort((a, b) => {
      const na = playersMap.get(a.player_id)?.full_name || "";
      const nb = playersMap.get(b.player_id)?.full_name || "";
      return na.localeCompare(nb, "tr");
    });
  } else if (sort === "points_desc") {
    rows = rows.sort((a, b) => (Number(b.points) || 0) - (Number(a.points) || 0));
  }

  const tabs: { key: "ALL" | Div; label: string }[] = [
    { key: "ALL", label: "Tümü" },
    { key: "MEN", label: "Erkek" },
    { key: "WOMEN", label: "Kadın" },
    { key: "MIXED", label: "Karma" },
    { key: "UNKNOWN", label: "Bilinmiyor" },
  ];

  const qs = (over: Record<string, string>) =>
    new URLSearchParams({ q, division, sort, ...over }).toString();

  return (
    <main className="mx-auto max-w-7xl px-6 py-6">
      {/* Başlık */}
      <header className="mb-4">
        <h1 className="text-xl font-semibold text-gray-900">Sıralama</h1>
        <p className="mt-1 text-sm text-gray-500">
          Division sekmeleri ile filtreleyin, Excel’den toplu içe aktarın veya ada göre arayın.
        </p>
      </header>

      {/* Flash */}
      {flash && (
        <div
          className={`mb-3 rounded-lg border px-3 py-2 text-sm ${
            flash.type === "success"
              ? "border-green-300 bg-green-50 text-green-700"
              : "border-rose-300 bg-rose-50 text-rose-700"
          }`}
        >
          {flash.text}
        </div>
      )}

      {/* Division sekmeleri */}
      <div className="mb-3 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const active = t.key === division;
          const href = new URLSearchParams({ q, division: t.key, sort }).toString();
          return (
            <a
              key={t.key}
              href={`?${href}`}
              className={`rounded-full px-3 py-1 text-sm ring-1 transition ${
                active
                  ? "bg-red-50 text-red-700 ring-red-300"
                  : "bg-white text-gray-700 ring-gray-300 hover:bg-gray-50"
              }`}
            >
              {t.label}
            </a>
          );
        })}
      </div>

      {/* XLSX içe aktarma */}
      <section className="mb-3 rounded-2xl border bg-white p-4 shadow-sm">
        <div className="mb-2 text-xs font-semibold text-red-700">Toplu Sıralama İçe Aktarma (XLSX)</div>
        <form action={importRankingsFromXlsx} className="flex flex-wrap items-center gap-3 text-sm">
          <input type="hidden" name="tournament_id" value={id} />
          <input
            type="file"
            name="file"
            accept=".xlsx,.xls"
            required
            className="rounded-lg border border-gray-300 px-3 py-2"
          />
          <label className="inline-flex items-center gap-2 text-gray-700">
            <input type="checkbox" name="auto_add" value="1" className="h-4 w-4" />
            Eksik oyuncuyu otomatik oluştur
          </label>
          <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
            Excel’den Yükle
          </button>
          <span className="text-xs text-gray-500">
            Sheet: <b>Rankings</b>/<b>Sıralama</b> — Başlıklar: <b>Sıra</b>, <b>Oyuncu</b>, (ops.) <b>Puan</b>, (ops.){" "}
            <b>Kulüp</b>, (ops.) <b>Şehir</b>, (ops.) <b>Cinsiyet</b>.
          </span>
        </form>
      </section>

      {/* Arama & Sıralama */}
      <form method="get" className="mb-3 rounded-2xl border bg-white p-3 shadow-sm">
        <input type="hidden" name="division" value={division} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            name="q"
            defaultValue={q}
            placeholder="Oyuncu adı ara…"
            className="w-72 rounded-lg border border-gray-300 px-3 py-2 outline-none transition focus:border-red-500 max-sm:w-full"
          />
          <select name="sort" defaultValue={sort} className="rounded-lg border border-gray-300 px-3 py-2">
            <option value="rank_asc">Sıra (küçük → büyük)</option>
            <option value="name_az">İsim (A→Z)</option>
            <option value="points_desc">Puan (yüksek → düşük)</option>
          </select>
          <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
            Uygula
          </button>
          <a
            href={`/panel/turnuvalar/turnuva/${id}/rankings`}
            className="rounded-lg border border-gray-300 px-3 py-2 font-medium text-gray-800 transition hover:bg-gray-50"
          >
            Temizle
          </a>
        </div>
      </form>

      {/* Liste */}
      <section className="rounded-2xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b bg-gray-50/80 text-xs text-gray-500 backdrop-blur">
              <tr>
                <th className="w-[8%] px-3 py-2">Sıra</th>
                <th className="px-3 py-2">Oyuncu</th>
                <th className="w-[12%] px-3 py-2">Cinsiyet</th>
                <th className="w-[14%] px-3 py-2">Division</th>
                <th className="w-[14%] px-3 py-2">Puan</th>
                <th className="w-[18%] px-3 py-2">Tarih</th>
                <th className="w-[18%] px-3 py-2 text-right">İşlemler</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((r, i) => {
                const p = playersMap.get(r.player_id);
                const isEditing = editId === r.id;

                const displayRow = (
                  <tr
                    key={r.id}
                    className={`border-b last:border-0 transition ${i % 2 ? "bg-gray-50/30" : "bg-white"} ${
                      isEditing ? "bg-red-50/30" : "hover:bg-gray-50"
                    }`}
                  >
                    <td className="px-3 py-2">{r.rank_no ?? "—"}</td>
                    <td className="px-3 py-2 font-medium text-gray-900">{p?.full_name ?? "—"}</td>
                    <td className="px-3 py-2 text-gray-700">{p?.gender === "M" ? "Erkek" : p?.gender === "F" ? "Kadın" : "—"}</td>
                    <td className="px-3 py-2 text-gray-700">{trDivision(r.division)}</td>
                    <td className="px-3 py-2 text-gray-700">{r.points ?? 0}</td>
                    <td className="px-3 py-2 text-gray-700">
                      {new Date(r.created_at).toLocaleDateString("tr-TR")}{" "}
                      {new Date(r.created_at).toLocaleTimeString("tr-TR")}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-2">
                        {!isEditing ? (
                          <>
                            <a
                              href={`?${qs({ edit: r.id })}`}
                              className="rounded-lg border border-gray-300 px-3 py-2 text-gray-800 transition hover:bg-gray-50"
                            >
                              Düzenle
                            </a>
                            <form action={deleteRanking}>
                              <input type="hidden" name="tournament_id" value={id} />
                              <input type="hidden" name="ranking_id" value={r.id} />
                              <button className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-rose-700 transition hover:bg-rose-100">
                                Sil
                              </button>
                            </form>
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-2 rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-700 ring-1 ring-red-200">
                            Düzenleme modu
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );

                if (!isEditing) return displayRow;

                return (
                  <React.Fragment key={r.id}>
                    {displayRow}
                    <tr>
                      <td colSpan={7} className="px-3 pb-3">
                        <form action={updateRanking} className="rounded-2xl border border-red-200 bg-white p-4 shadow-sm">
                          <input type="hidden" name="tournament_id" value={id} />
                          <input type="hidden" name="ranking_id" value={r.id} />

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <label className="text-xs font-medium text-gray-700">
                              Sıra
                              <input
                                name="rank_no"
                                type="number"
                                defaultValue={r.rank_no ?? undefined}
                                placeholder="Örn. 1"
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 outline-none transition focus:border-red-500"
                              />
                            </label>

                            <label className="text-xs font-medium text-gray-700">
                              Puan
                              <input
                                name="points"
                                type="number"
                                defaultValue={r.points ?? undefined}
                                placeholder="Örn. 120"
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 outline-none transition focus:border-red-500"
                              />
                            </label>

                            <div className="flex items-end justify-start gap-2 sm:justify-end">
                              <button className="rounded-lg bg-red-600 px-3 py-2 text-white shadow-sm transition hover:bg-red-700">
                                Kaydet
                              </button>
                              <a
                                href={`?${qs({ edit: "" })}`}
                                className="rounded-lg border border-gray-300 px-3 py-2 text-gray-800 transition hover:bg-gray-50"
                              >
                                İptal
                              </a>
                              <form action={deleteRanking}>
                                <input type="hidden" name="tournament_id" value={id} />
                                <input type="hidden" name="ranking_id" value={r.id} />
                                <button className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-rose-700 transition hover:bg-rose-100">
                                  Sil
                                </button>
                              </form>
                            </div>
                          </div>

                          <p className="mt-2 text-xs text-gray-500">İpucu: Filtreler korunur.</p>
                        </form>
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-gray-500">
                    Kayıt yok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
