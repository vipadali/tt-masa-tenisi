// src/app/panel/kulupler/kulup/[id]/athletes/page.tsx
import React from "react";

import { importAthletesFromXlsx } from "./actions";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Kulüp Sporcuları" };

type AthleteRow = {
  id: string;
  full_name: string;
  gender: string | null;
  category: string | null;
  birth_year: number | null;
  license_no: string | null;
  rating: number | null;
  status: string | null;
  photo_url: string | null;
  notes: string | null;
  created_at: string;
};

function trGender(g?: string | null) {
  switch ((g || "").toUpperCase()) {
    case "MALE":
      return "Erkek";
    case "FEMALE":
      return "Kadın";
    default:
      return "—";
  }
}
function trStatus(s?: string | null) {
  switch ((s || "").toUpperCase()) {
    case "ACTIVE":
      return "Aktif";
    case "INACTIVE":
      return "Pasif";
    default:
      return "—";
  }
}

export default async function ClubAthletesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id: clubId } = await params;
  const sp = await searchParams;

  // ---- URL parametreleri
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const g = typeof sp.g === "string" ? sp.g.toUpperCase() : ""; // MALE/FEMALE
  const st = typeof sp.st === "string" ? sp.st.toUpperCase() : ""; // ACTIVE/INACTIVE
  const sort = (typeof sp.sort === "string" ? sp.sort : "created_desc") as
    | "created_desc"
    | "created_asc"
    | "name_asc"
    | "name_desc"
    | "rating_desc"
    | "rating_asc"
    | "birth_desc"
    | "birth_asc";
  const page = Math.max(1, parseInt(String(sp.page ?? "1"), 10) || 1);
  const per = Math.min(100, Math.max(5, parseInt(String(sp.per ?? "20"), 10) || 20));

  // ---- Import sonuç mesajları
  const ok = typeof sp.ok === "string" ? Number(sp.ok) : 0;
  const updated = typeof sp.updated === "string" ? Number(sp.updated) : 0;
  const skipped = typeof sp.skipped === "string" ? Number(sp.skipped) : 0;
  const failed = typeof sp.failed === "string" ? Number(sp.failed) : 0;
  const errorMsg = typeof sp.error === "string" ? sp.error : "";

  // ---- Auth + yetki
  const { user } = await getUserOrRedirect();
  if (!(await hasClubAdmin(user.id, clubId))) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          Bu kulüp için erişiminiz yok.
        </div>
      </main>
    );
  }

  const supabase = await createRSCClient();

  // ---- Sorgu
  const from = (page - 1) * per;
  const to = from + per - 1;

  let query = supabase
    .from("club_athletes")
    .select(
      "id, full_name, gender, category, birth_year, license_no, rating, status, photo_url, notes, created_at",
      { count: "exact" },
    )
    .eq("club_id", clubId)
    .range(from, to);

  if (q) {
    const needle = `%${q}%`;
    // isim / lisans / kategori
    query = query.or(`full_name.ilike.${needle},license_no.ilike.${needle},category.ilike.${needle}`);
  }
  if (g === "MALE" || g === "FEMALE") query = query.eq("gender", g);
  if (st === "ACTIVE" || st === "INACTIVE") query = query.eq("status", st);

  if (sort === "name_asc") query = query.order("full_name", { ascending: true, nullsFirst: true });
  else if (sort === "name_desc") query = query.order("full_name", { ascending: false, nullsFirst: false });
  else if (sort === "rating_desc") query = query.order("rating", { ascending: false, nullsFirst: true });
  else if (sort === "rating_asc") query = query.order("rating", { ascending: true, nullsFirst: true });
  else if (sort === "birth_desc") query = query.order("birth_year", { ascending: false, nullsFirst: true });
  else if (sort === "birth_asc") query = query.order("birth_year", { ascending: true, nullsFirst: true });
  else if (sort === "created_asc") query = query.order("created_at", { ascending: true });
  else query = query.order("created_at", { ascending: false });

  const { data: rows, count, error } = await query;

  if (error) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          Hata: {error.message}
        </div>
      </main>
    );
  }

  const total = count ?? 0;
  const hasPrev = page > 1;
  const hasNext = from + (rows?.length ?? 0) < total;

  const qs = (over: Partial<Record<string, string>>) =>
    new URLSearchParams({
      q,
      g,
      st,
      sort,
      per: String(per),
      page: String(page),
      ...over,
    }).toString();

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      {/* Başlık */}
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Sporcular</h1>
        <p className="mt-1 text-sm text-gray-500">
          Kulübe kayıtlı sporcuların listesi, arama, filtre ve içe aktarma.
        </p>
      </header>

      {/* Import flash */}
      {(ok || updated || skipped || failed || errorMsg) && (
        <div
          className={[
            "mb-3 rounded-lg border px-3 py-2 text-sm",
            errorMsg ? "border-rose-300 bg-rose-50 text-rose-700" : "border-green-300 bg-green-50 text-green-700",
          ].join(" ")}
        >
          {errorMsg
            ? `Yükleme hatası: ${decodeURIComponent(errorMsg)}`
            : `İçe aktarıldı: ${ok} yeni, ${updated} güncellendi. Atlanan: ${skipped}. Hatalı: ${failed}.`}
        </div>
      )}

      {/* Excel'den toplu ekleme */}
      <section className="mb-4 rounded-2xl border bg-white p-4 shadow-sm">
        <div className="mb-2 text-xs font-semibold text-red-700">Toplu Sporcu Ekle (XLSX)</div>
        <form
          action={importAthletesFromXlsx as unknown as (fd: FormData) => Promise<void>}
          encType="multipart/form-data"
          className="flex flex-wrap items-center gap-3 text-sm"
        >
          <input type="hidden" name="club_id" value={clubId} />
          <input type="file" name="file" accept=".xlsx" required className="rounded-lg border border-gray-300 px-3 py-2" />
          <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
            Excel’den Yükle
          </button>
          <span className="text-xs text-gray-500">
            Sütunlar: <code>full_name</code>, <code>gender</code> (Erkek/Kadın veya M/F), <code>category</code>,{" "}
            <code>birth_year</code>, <code>license_no</code>, <code>rating</code>, <code>status</code> (ACTIVE/INACTIVE),{" "}
            <code>photo_url</code>, <code>notes</code>
          </span>
        </form>
      </section>

      {/* Arama & Filtre */}
      <form method="get" className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            name="q"
            defaultValue={q}
            placeholder="Ad / lisans no / kategori ara…"
            className="max-sm:w-full w-72 rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500"
          />

          <select
            name="g"
            defaultValue={g}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500"
          >
            <option value="">Cinsiyet (hepsi)</option>
            <option value="MALE">Erkek</option>
            <option value="FEMALE">Kadın</option>
          </select>

          <select
            name="st"
            defaultValue={st}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500"
          >
            <option value="">Durum (hepsi)</option>
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Pasif</option>
          </select>

          <select
            name="sort"
            defaultValue={sort}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500"
          >
            <option value="created_desc">Yeni → Eski</option>
            <option value="created_asc">Eski → Yeni</option>
            <option value="name_asc">Ad (A→Z)</option>
            <option value="name_desc">Ad (Z→A)</option>
            <option value="rating_desc">Rating (↓)</option>
            <option value="rating_asc">Rating (↑)</option>
            <option value="birth_desc">Doğum Yılı (↓)</option>
            <option value="birth_asc">Doğum Yılı (↑)</option>
          </select>

          <select
            name="per"
            defaultValue={String(per)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500"
          >
            {[10, 20, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}/sayfa
              </option>
            ))}
          </select>

          <button className="inline-flex items-center rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
            Uygula
          </button>

          <a
            href={`/panel/kulupler/kulup/${clubId}/athletes`}
            className="inline-flex items-center rounded-lg border border-gray-300 px-3 py-2 font-medium text-gray-800 transition hover:bg-gray-50"
          >
            Temizle
          </a>

          <a
            href={`/panel/kulupler/kulup/${clubId}/athletes/new`}
            className="ml-auto inline-flex items-center rounded-lg border border-red-200 bg-white px-3 py-2 font-medium text-red-700 transition hover:bg-red-50"
          >
            + Yeni Sporcu
          </a>
        </div>
      </form>

      {/* Liste */}
      <section className="rounded-2xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b bg-gray-50/80 text-xs text-gray-500 backdrop-blur">
              <tr>
                <th className="px-4 py-2">Ad Soyad</th>
                <th className="px-4 py-2">Cinsiyet</th>
                <th className="px-4 py-2">Kategori</th>
                <th className="px-4 py-2">Doğum</th>
                <th className="px-4 py-2">Lisans</th>
                <th className="px-4 py-2">Rating</th>
                <th className="px-4 py-2">Durum</th>
                <th className="px-4 py-2">Kayıt</th>
                <th className="w-28 px-4 py-2 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {(rows as AthleteRow[] | null)?.map((r, i) => (
                <tr
                  key={r.id}
                  className={`border-b last:border-0 transition ${
                    i % 2 === 1 ? "bg-gray-50/30" : "bg-white"
                  } hover:bg-gray-50`}
                >
                  <td className="px-4 py-2 font-medium text-gray-900">{r.full_name}</td>
                  <td className="px-4 py-2 text-gray-700">{trGender(r.gender)}</td>
                  <td className="px-4 py-2 text-gray-700">{r.category ?? "—"}</td>
                  <td className="px-4 py-2 text-gray-700">{r.birth_year ?? "—"}</td>
                  <td className="px-4 py-2 text-gray-700">{r.license_no ?? "—"}</td>
                  <td className="px-4 py-2 text-gray-700">{r.rating ?? 0}</td>
                  <td className="px-4 py-2">
                    <span
                      className={[
                        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                        (r.status || "").toUpperCase() === "ACTIVE"
                          ? "bg-green-50 text-green-700 ring-1 ring-green-200"
                          : "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
                      ].join(" ")}
                    >
                      {trStatus(r.status)}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-gray-700">
                    {r.created_at ? new Date(r.created_at).toLocaleString("tr-TR") : "—"}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <a
                      className="text-red-700 underline decoration-red-300 underline-offset-2 hover:text-red-800"
                      href={`/panel/kulupler/kulup/${clubId}/athletes/${r.id}/edit`}
                    >
                      Düzenle
                    </a>
                  </td>
                </tr>
              ))}
              {!rows?.length && (
                <tr>
                  <td className="px-4 py-8 text-center text-gray-500" colSpan={9}>
                    Kayıt yok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sayfalama */}
      <div className="mt-4 flex items-center justify-between text-sm">
        <div className="text-gray-500">
          Toplam <span className="font-medium text-gray-800">{total}</span> kayıt
        </div>
        <div className="flex gap-2">
          <a
            aria-disabled={!hasPrev}
            className={[
              "inline-flex items-center rounded-lg border px-3 py-1.5 transition",
              hasPrev
                ? "border-gray-300 text-gray-800 hover:bg-gray-50"
                : "pointer-events-none border-gray-200 text-gray-400 opacity-60",
            ].join(" ")}
            href={`?${qs({ page: String(page - 1) })}`}
          >
            ← Önceki
          </a>
          <a
            aria-disabled={!hasNext}
            className={[
              "inline-flex items-center rounded-lg border px-3 py-1.5 transition",
              hasNext
                ? "border-gray-300 text-gray-800 hover:bg-gray-50"
                : "pointer-events-none border-gray-200 text-gray-400 opacity-60",
            ].join(" ")}
            href={`?${qs({ page: String(page + 1) })}`}
          >
            Sonraki →
          </a>
        </div>
      </div>
    </main>
  );
}
