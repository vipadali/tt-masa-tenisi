// src/app/turnuvalar/page.tsx
import Link from "next/link";

import NewTournamentRequestButton from "./NewTournamentRequestButton";
import { fmtDateRange } from "./[slug]/_lib/format";
import { getClient } from "./[slug]/_lib/supa";


type TournamentRow = {
  id: string;
  slug: string | null;
  name: string;
  city: string | null;
  venue: string | null;
  type: string | null;    // 'ozel' | 'resmi' | 'lig' | ...
  status: string | null;  // 'draft' | 'published' | 'completed' | ...
  starts_at: string | null;
  ends_at: string | null;
  poster_url: string | null;
  year: number | null;
};

export const dynamic = "force-dynamic";

/** Auth hatalarında (refresh_token_already_used vb.) sessizce null döner */
async function safeGetUser() {
  try {
    const supabase = await getClient();
    const { data, error } = await supabase.auth.getUser();
    if (error) return { user: null };
    return { user: data.user ?? null };
  } catch {
    return { user: null };
  }
}

export default async function TurnuvalarPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    city?: string;
    type?: string;
    status?: string;
    year?: string;
    from?: string; // YYYY-MM-DD
    to?: string;   // YYYY-MM-DD
    page?: string;
  }>;
}) {
  const supabase = await getClient();

  // ---- Auth (sadece buton görünürlüğü için)
  const { user } = await safeGetUser();
  const isAuthenticated = !!user;

  // ---- Query params (await ZORUNLU)
  const sp = await searchParams;
  const q      = (sp.q ?? "").toString().trim();
  const city   = (sp.city ?? "").toString().trim();
  const type   = (sp.type ?? "").toString().trim();
  const status = (sp.status ?? "").toString().trim();
  const year   = (sp.year ?? "").toString().trim();
  const from   = (sp.from ?? "").toString().trim();
  const to     = (sp.to ?? "").toString().trim();

  const page = Math.max(1, parseInt((sp.page ?? "1").toString(), 10) || 1);
  const PAGE_SIZE = 12;
  const fromRow = (page - 1) * PAGE_SIZE;
  const toRow = fromRow + PAGE_SIZE - 1;

  // ---- Sorgu
  let query = supabase
    .from("tournaments")
    .select(
      "id, slug, name, city, venue, type, status, starts_at, ends_at, poster_url, year",
      { count: "exact" }
    )
    .order("starts_at", { ascending: false });

  if (q)      query = query.ilike("name", `%${q}%`);
  if (city)   query = query.ilike("city", `%${city}%`);
  if (type)   query = query.eq("type", type);
  if (status) query = query.eq("status", status);
  if (year)   query = query.eq("year", Number(year));
  if (from)   query = query.gte("starts_at", `${from} 00:00:00+00`);
  if (to)     query = query.lte("ends_at",   `${to} 23:59:59+00`);

  const { data, count, error } = await query.range(fromRow, toRow);
  if (error) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-6">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Hata: {error.message}
        </div>
      </main>
    );
  }

  const list = (data ?? []) as TournamentRow[];
  const total = count ?? list.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const mkHref = (p: number) => {
    const usp = new URLSearchParams();
    if (q) usp.set("q", q);
    if (city) usp.set("city", city);
    if (type) usp.set("type", type);
    if (status) usp.set("status", status);
    if (year) usp.set("year", year);
    if (from) usp.set("from", from);
    if (to) usp.set("to", to);
    usp.set("page", String(p));
    return `/turnuvalar?${usp.toString()}`;
  };

  return (
    <main className="max-w-6xl mx-auto px-4 py-6">
      {/* Başlık + Başvuru butonu */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Turnuvalar</h1>
        <NewTournamentRequestButton isAuthenticated={isAuthenticated} />
      </div>

      {/* Filtreler */}
      <form
        action="/turnuvalar"
        className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 mb-4 flex flex-wrap items-center gap-3"
      >
        <input name="q" defaultValue={q} placeholder="Turnuva adı" className="border rounded-lg px-3 py-1.5 text-sm w-64" />
        <input name="city" defaultValue={city} placeholder="İl" className="border rounded-lg px-3 py-1.5 text-sm w-40" />
        <select name="type" defaultValue={type} className="border rounded-lg px-2 py-1.5 text-sm">
          <option value="">Tür (Tümü)</option>
          <option value="ozel">Özel</option>
          <option value="resmi">Resmi</option>
          <option value="lig">Lig</option>
        </select>
        <select name="status" defaultValue={status} className="border rounded-lg px-2 py-1.5 text-sm">
          <option value="">Durum (Tümü)</option>
          <option value="draft">Taslak</option>
          <option value="published">Yayında</option>
          <option value="completed">Tamamlandı</option>
        </select>
        <input name="year" defaultValue={year} placeholder="Yıl" className="border rounded-lg px-2 py-1.5 text-sm w-24" />
        <input type="date" name="from" defaultValue={from} className="border rounded-lg px-2 py-1.5 text-sm" />
        <input type="date" name="to" defaultValue={to} className="border rounded-lg px-2 py-1.5 text-sm" />
        <input type="hidden" name="page" value="1" />
        <div className="ml-auto flex gap-2">
          <button className="h-9 rounded-md bg-red-600 px-4 text-white hover:bg-red-700">Uygula</button>
          <Link  href="/turnuvalar" className="h-9 inline-flex items-center rounded-md border px-4 hover:bg-gray-50">Sıfırla</Link >
        </div>
      </form>

      {/* Liste */}
      {list.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-6 text-gray-600">Sonuç bulunamadı.</div>
      ) : (
        <div className="grid md:grid-cols-3 gap-4">
          {list.map((t) => {
            const href = `/turnuvalar/${t.slug ?? t.id}`;
            return (
              <Link
                key={t.id}
                href={href}
                className="group block bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 overflow-hidden hover:shadow-md transition"
              >
                <div className="aspect-[16/9] bg-gray-100 overflow-hidden">
                  { }
                  {t.poster_url ? (
                    <img
                      src={t.poster_url}
                      alt={t.name}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition"
                      referrerPolicy="no-referrer"
                    />
                  ) : null}
                </div>
                <div className="p-4">
                  <div className="text-sm text-gray-500 mb-1">{fmtDateRange(t.starts_at, t.ends_at)}</div>
                  <div className="font-semibold">{t.name}</div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    {t.city && <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">{t.city}</span>}
                    {t.venue && <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">{t.venue}</span>}
                    {t.type && <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">{t.type}</span>}
                    {t.status && <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">{t.status}</span>}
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
          href={mkHref(Math.max(1, page - 1))}
          className={`px-3 h-9 inline-flex items-center rounded-md border ${page <= 1 ? "pointer-events-none opacity-50" : "hover:bg-gray-50"}`}
        >
          ‹ Önceki
        </a>
        <div className="text-sm text-gray-600">Sayfa {page} / {totalPages}</div>
        <a
          href={mkHref(Math.min(totalPages, page + 1))}
          className={`px-3 h-9 inline-flex items-center rounded-md border ${page >= totalPages ? "pointer-events-none opacity-50" : "hover:bg-gray-50"}`}
        >
          Sonraki ›
        </a>
      </div>

      {/* Bilgi */}
      {isAuthenticated ? (
        <p className="mt-3 text-xs text-gray-500">Yeni bir organizasyon planlıyorsanız “Yeni Turnuva Talebi” ile başvuru oluşturabilirsiniz.</p>
      ) : (
        <p className="mt-3 text-xs text-gray-500">Turnuva başvurusu yapabilmek için giriş yapın.</p>
      )}
    </main>
  );
}
