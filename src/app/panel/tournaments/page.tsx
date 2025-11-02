// src/app/panel/tournaments/page.tsx
import Link from "next/link";

import { getUserOrRedirect, assertSuperAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";


export const metadata = { title: "Turnuvalar - SuperAdmin" };

type TournamentRow = {
  id: string;
  name: string;
  slug: string | null;
  year: number | null;
  created_at: string;
};

export default async function TournamentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // --- URL parametreleri (korundu)
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const sort = (typeof sp.sort === "string" ? sp.sort : "created_desc") as
    | "created_desc" | "created_asc" | "name_asc" | "name_desc" | "year_desc" | "year_asc";
  const page = Math.max(1, parseInt(String(sp.page ?? "1"), 10) || 1);
  const per = Math.min(100, Math.max(5, parseInt(String(sp.per ?? "20"), 10) || 20));

  // --- Auth + RSC client (korundu)
  const { user } = await getUserOrRedirect();
  await assertSuperAdmin(user.id);
  const supabase = await createRSCClient();

  // --- Sorgu (korundu)
  const from = (page - 1) * per;
  const to = from + per - 1;

  let query = supabase
    .from("tournaments")
    .select("id,name,slug,year,created_at", { count: "exact" })
    .range(from, to);

  if (q) {
    const needle = `%${q}%`;
    // Ad, slug ve yıl araması (yıl numerik olduğundan cast için name/slug match yeterli)
    query = query.or(`name.ilike.${needle},slug.ilike.${needle}`);
  }

  // sıralama
  if (sort === "name_asc") query = query.order("name", { ascending: true });
  else if (sort === "name_desc") query = query.order("name", { ascending: false });
  else if (sort === "year_asc") query = query.order("year", { ascending: true, nullsFirst: true });
  else if (sort === "year_desc") query = query.order("year", { ascending: false, nullsFirst: false });
  else if (sort === "created_asc") query = query.order("created_at", { ascending: true });
  else query = query.order("created_at", { ascending: false });

  const { data: rows, count, error } = await query;

  if (error) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Hata: {error.message}
        </div>
      </main>
    );
  }

  const total = count ?? 0;
  const hasPrev = page > 1;
  const hasNext = to + 1 < total;

  const qs = (over: Partial<Record<string, string>>) =>
    new URLSearchParams({
      q,
      sort,
      per: String(per),
      page: String(page),
      ...over,
    }).toString();

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      {/* Başlık */}
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Turnuvalar</h1>
        <p className="mt-1 text-sm text-gray-500">Kayıtlı turnuvaların listesi, arama ve sıralama.</p>
      </header>

      {/* Arama & Filtre */}
      <form method="get" className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            name="q"
            defaultValue={q}
            placeholder="Turnuva adı/slug ara…"
            className="w-72 rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none ring-0 transition focus:border-red-500 max-sm:w-full"
          />

          <select
            name="sort"
            defaultValue={sort}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500"
          >
            <option value="created_desc">Yeni → Eski</option>
            <option value="created_asc">Eski → Yeni</option>
            <option value="name_asc">Ad (A→Z)</option>
            <option value="name_desc">Ad (Z→A)</option>
            <option value="year_desc">Yıl (↓)</option>
            <option value="year_asc">Yıl (↑)</option>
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

          <button
            className="inline-flex items-center rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700"
          >
            Uygula
          </button>

          <Link 
            href="/panel/tournaments"
            className="inline-flex items-center rounded-lg border border-gray-300 px-3 py-2 font-medium text-gray-800 transition hover:bg-gray-50"
          >
            Temizle
          </Link >

          <Link 
            href="/panel/tournament/new"
            className="ml-auto inline-flex items-center rounded-lg border border-red-200 bg-white px-3 py-2 font-medium text-red-700 transition hover:bg-red-50"
          >
            + Yeni Turnuva
          </Link >
        </div>
      </form>

      {/* Liste */}
      <section className="rounded-2xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b bg-gray-50/80 text-xs text-gray-500 backdrop-blur">
              <tr>
                <th className="px-4 py-2">Ad</th>
                <th className="px-4 py-2">Yıl</th>
                <th className="px-4 py-2">Slug</th>
                <th className="px-4 py-2">Oluşturulma</th>
                <th className="w-28 px-4 py-2 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {(rows as TournamentRow[] | null)?.map((r, i) => (
                <tr
                  key={r.id}
                  className={`border-b last:border-0 transition ${
                    i % 2 === 1 ? "bg-gray-50/30" : "bg-white"
                  } hover:bg-gray-50`}
                >
                  <td className="px-4 py-2 font-medium text-gray-900">{r.name}</td>
                  <td className="px-4 py-2 text-gray-700">{r.year ?? "—"}</td>
                  <td className="px-4 py-2 text-gray-700">{r.slug ?? "—"}</td>
                  <td className="px-4 py-2 text-gray-700">
                    {new Date(r.created_at).toLocaleString("tr-TR")}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <a
                      className="text-red-700 underline decoration-red-300 underline-offset-2 hover:text-red-800"
                      href={`/panel/tournament/${r.id}`}
                    >
                      Düzenle
                    </a>
                  </td>
                </tr>
              ))}
              {!rows?.length && (
                <tr>
                  <td className="px-4 py-8 text-center text-gray-500" colSpan={5}>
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
