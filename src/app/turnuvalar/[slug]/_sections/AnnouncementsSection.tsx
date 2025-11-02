// src/app/turnuvalar/[slug]/_sections/AnnouncementsSection.tsx
import Link from "next/link";

import { getClient } from "../_lib/supa";
import { Tournament } from "../_lib/types";

// Basit TR tarih formatlayıcı
const fmtDate = (d?: string | null) => {
  if (!d) return "";
  return new Date(d).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

type Ann = {
  id: string;
  slug: string | null;
  title: string;
  summary: string | null;
  image_url: string | null;
  published_at: string | null;
  status: string | null;
};

export default async function AnnouncementsSection({
  t,
  sp,
}: {
  t: Tournament;
  sp: Record<string, unknown>;
}) {
  const supabase = await getClient();

  // --- URL parametreleri ---
  const aq = (sp.aq ?? "").toString().trim();
  const astatus = (sp.astatus ?? "").toString().trim();
  const a_page = Math.max(1, parseInt((sp.apage ?? "1").toString(), 10) || 1);

  const PAGE_SIZE = 10;
  const fromRow = (a_page - 1) * PAGE_SIZE;
  const toRow = fromRow + PAGE_SIZE - 1;

  // --- Sorgu ---
  let q = supabase
    .from("tournament_announcements")
    .select("id, slug, title, summary, image_url, published_at, status", {
      count: "exact",
    })
    .eq("tournament_id", t.id)
    .order("published_at", { ascending: false });

  if (aq) q = q.or(`title.ilike.%${aq}%,summary.ilike.%${aq}%`);
  if (astatus) q = q.ilike("status", astatus);

  const { data, count } = await q.range(fromRow, toRow);
  const anns: Ann[] = (data ?? []) as Ann[];
  const total = count ?? anns.length;

  // --- Sayfalama aracı ---
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const makeHref = (p: number) => {
    const usp = new URLSearchParams();
    usp.set("tab", "duyurular");
    if (aq) usp.set("aq", aq);
    if (astatus) usp.set("astatus", astatus);
    usp.set("apage", String(p));
    return `/turnuvalar/${t.slug ?? t.id}?${usp.toString()}`;
  };

  return (
    <>
      {/* Filtreler */}
      <form
        action={`/turnuvalar/${t.slug ?? t.id}`}
        className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 mb-4 flex flex-wrap items-center gap-3"
      >
        <input
          name="aq"
          defaultValue={aq}
          placeholder="Başlık veya özet ara…"
          className="border rounded-lg px-3 py-1.5 text-sm w-64"
        />
        <select
          name="astatus"
          defaultValue={astatus}
          className="border rounded-lg px-2 py-1.5 text-sm"
        >
          <option value="">Durum (Tümü)</option>
          <option value="published">published</option>
          <option value="draft">draft</option>
          <option value="archived">archived</option>
          {/* Türkçe etiket olasılıkları da desteklensin */}
          <option value="Yayında">Yayında</option>
          <option value="Taslak">Taslak</option>
          <option value="Arşiv">Arşiv</option>
        </select>

        <input type="hidden" name="tab" value="duyurular" />

        <div className="ml-auto flex gap-2">
          <button className="h-9 rounded-md bg-red-600 px-4 text-white hover:bg-red-700">
            Uygula
          </button>
          <a
            className="h-9 inline-flex items-center rounded-md border px-4 hover:bg-gray-50"
            href={`/turnuvalar/${t.slug ?? t.id}?tab=duyurular`}
          >
            Sıfırla
          </a>
        </div>
      </form>

      <div className="text-sm text-gray-600 mb-2">
        Toplam duyuru: {total}
      </div>

      {/* Liste */}
      <div className="grid md:grid-cols-2 gap-6">
        {anns.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-6 text-gray-600">
            Sonuç bulunamadı.
          </div>
        ) : (
          anns.map((a) => (
            <Link
              key={a.id}
              href={`/turnuvalar/${t.slug ?? t.id}/announcements/${encodeURIComponent(
    a.slug ?? a.id
)}`}
              className="group block bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 overflow-hidden hover:shadow-md transition"
            >
              <div className="aspect-[16/9] bg-gray-100 overflow-hidden">
                { }
                {a.image_url ? (
                  <img
                    src={a.image_url}
                    alt={a.title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition"
                    referrerPolicy="no-referrer"
                  />
                ) : null}
              </div>
              <div className="p-5">
                <div className="flex items-center gap-2 text-xs mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">
                    TURNUVA
                  </span>
                  {a.status ? (
                    <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">
                      {a.status}
                    </span>
                  ) : null}
                  <span className="text-gray-500">{fmtDate(a.published_at)}</span>
                </div>
                <div className="font-semibold line-clamp-2">{a.title}</div>
                {a.summary ? (
                  <p className="text-sm text-gray-700 mt-2 line-clamp-2">
                    {a.summary}
                  </p>
                ) : null}
              </div>
            </Link>
          ))
        )}
      </div>

      {/* Pager */}
      <div className="mt-4 flex items-center justify-center gap-2">
        <a
          href={makeHref(Math.max(1, a_page - 1))}
          className={`px-3 h-9 inline-flex items-center rounded-md border text-sm ${
            a_page <= 1
              ? "pointer-events-none opacity-50"
              : "hover:bg-red-50/50 border-gray-200"
          }`}
        >
          ‹ Önceki
        </a>
        <span className="text-sm text-gray-700">
          {a_page} / {totalPages}
        </span>
        <a
          href={makeHref(Math.min(totalPages, a_page + 1))}
          className={`px-3 h-9 inline-flex items-center rounded-md border text-sm ${
            a_page >= totalPages
              ? "pointer-events-none opacity-50"
              : "hover:bg-red-50/50 border-gray-200"
          }`}
        >
          Sonraki ›
        </a>
      </div>
    </>
  );
}
