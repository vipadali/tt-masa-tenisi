// src/app/tournaments/page.tsx
import Link from "next/link";

import { createRSCClient } from "@/lib/supabase/server";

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
};

function fmtDateRange(s?: string | null, e?: string | null) {
  if (!s && !e) return "";
  const fmt = (d: string) =>
    new Date(d).toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" });
  if (s && e) return `${fmt(s)} — ${fmt(e)}`;
  return s ? fmt(s) : fmt(e!);
}

export const dynamic = "force-dynamic";

type SearchParamsShape = {
  q?: string;
  city?: string;
  type?: string;
  status?: string;
  year?: string;
  from?: string; // YYYY-MM-DD
  to?: string;   // YYYY-MM-DD
  page?: string;
};

export default async function TournamentsPage({
  searchParams,
}: {
  // ⬇️ Next 15: searchParams artık Promise
  searchParams?: Promise<SearchParamsShape>;
}) {
  const sp = (await searchParams) ?? {};
  const supabase = await createRSCClient();

  const q = (sp.q ?? "").trim();
  const city = (sp.city ?? "").trim();
  const type = (sp.type ?? "").trim();
  const status = (sp.status ?? "").trim();
  const year = (sp.year ?? "").trim();
  const from = (sp.from ?? "").trim();
  const to   = (sp.to ?? "").trim();

  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const pageSize = 12;
  const fromRow = (page - 1) * pageSize;
  const toRow = fromRow + pageSize - 1;

  let query = supabase
    .from("tournaments")
    .select(
      "id, slug, name, city, venue, type, status, starts_at, ends_at, poster_url, year",
      { count: "exact" }
    )
    .order("starts_at", { ascending: false });

  if (q) query = query.ilike("name", `%${q}%`);
  if (city) query = query.ilike("city", `%${city}%`);
  if (type) query = query.eq("type", type);
  if (status) query = query.eq("status", status);
  if (year) query = query.eq("year", Number(year));
  if (from) query = query.gte("starts_at", `${from} 00:00:00+00`);
  if (to)   query = query.lte("ends_at",   `${to} 23:59:59+00`);

  const { data, count } = await query.range(fromRow, toRow);
  const list = (data ?? []) as Tournament[];
  const total = count ?? list.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const mk = (p: number) => {
    const usp = new URLSearchParams();
    if (q) usp.set("q", q);
    if (city) usp.set("city", city);
    if (type) usp.set("type", type);
    if (status) usp.set("status", status);
    if (year) usp.set("year", year);
    if (from) usp.set("from", from);
    if (to) usp.set("to", to);
    usp.set("page", String(p));
    return `/tournaments?${usp.toString()}`;
  };

  return (
    <div className="max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Turnuvalar</h1>

      {/* Filtreler */}
      <form className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 mb-4 flex flex-wrap items-center gap-3" action="/tournaments">
        <input name="q" defaultValue={q} placeholder="Turnuva adı" className="border rounded-lg px-3 py-1.5 text-sm w-64" />
        <input name="city" defaultValue={city} placeholder="İl" className="border rounded-lg px-3 py-1.5 text-sm w-40" />
        <select name="type" defaultValue={type} className="border rounded-lg px-2 py-1.5 text-sm">
          <option value="">Tür (Tümü)</option>
          <option value="ozel">Özel</option>
          <option value="resmi">Resmi</option>
        </select>
        <select name="status" defaultValue={status} className="border rounded-lg px-2 py-1.5 text-sm">
          <option value="">Durum (Tümü)</option>
          <option value="draft">Taslak</option>
          <option value="published">Yayında</option>
          <option value="completed">Tamamlandı</option>
        </select>
        <input name="year" defaultValue={year} placeholder="Yıl" className="border rounded-lg px-2 py-1.5 text-sm w-24" />
        <input type="date" name="from" defaultValue={from} className="border rounded-lg px-2 py-1.5 text-sm" />
        <input type="date" name="to"   defaultValue={to}   className="border rounded-lg px-2 py-1.5 text-sm" />
        <div className="ml-auto flex gap-2">
          <button className="h-9 rounded-md bg-red-600 px-4 text-white hover:bg-red-700">Uygula</button>
          <Link  href="/tournaments" className="h-9 inline-flex items-center rounded-md border px-4 hover:bg-gray-50">Sıfırla</Link >
        </div>
      </form>

      {/* Liste */}
      {list.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-6 text-gray-600">Sonuç bulunamadı.</div>
      ) : (
        <div className="grid md:grid-cols-3 gap-4">
          {list.map((t) => {
            const href = `/tournaments/${t.slug ?? t.id}`;
            return (
              <Link
                key={t.id}
                href={href}
                className="group block bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 overflow-hidden hover:shadow-md transition"
              >
                <div className="aspect-[16/9] bg-gray-100 overflow-hidden">
                  { }
                  {t.poster_url ? (
                    <img src={t.poster_url} alt={t.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : null}
                </div>
                <div className="p-4">
                  <div className="text-sm text-gray-500 mb-1">{fmtDateRange(t.starts_at, t.ends_at)}</div>
                  <div className="font-semibold">{t.name}</div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    {t.city ? <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">{t.city}</span> : null}
                    {t.venue ? <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">{t.venue}</span> : null}
                    <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">{t.type}</span>
                    <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">{t.status}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Sayfalama */}
      <div className="mt-6 flex items-center justify-between">
        <a
          href={mk(Math.max(1, page - 1))}
          className={`px-3 h-9 inline-flex items-center rounded-md border ${page <= 1 ? "pointer-events-none opacity-50" : "hover:bg-gray-50"}`}
        >‹ Önceki</a>
        <div className="text-sm text-gray-600">Sayfa {page} / {totalPages}</div>
        <a
          href={mk(Math.min(totalPages, page + 1))}
          className={`px-3 h-9 inline-flex items-center rounded-md border ${page >= totalPages ? "pointer-events-none opacity-50" : "hover:bg-gray-50"}`}
        >Sonraki ›</a>
      </div>
    </div>
  );
}
