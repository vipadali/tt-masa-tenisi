// src/app/panel/kulupler/kulup/[id]/announcements/page.tsx
import { importAnnouncementsFromXlsx } from "./actions";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Kulüp Duyuruları" };

type AnnRow = {
  id: string;
  title: string;
  status: string | null;
  published_at: string | null;
  created_at: string;
};

function trStatus(s?: string | null) {
  const v = (s || "").toLowerCase();
  if (["published", "yayinda", "yayında"].includes(v)) return "Yayında";
  if (["draft", "taslak"].includes(v)) return "Taslak";
  if (["archived", "arsiv", "arşiv"].includes(v)) return "Arşiv";
  return "—";
}

export default async function ClubAnnouncementsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id: clubId } = await params;
  const sp = await searchParams;

  // filters
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const st = typeof sp.st === "string" ? sp.st.toLowerCase() : "";
  const sort = (typeof sp.sort === "string" ? sp.sort : "pub_desc") as
    | "pub_desc"
    | "pub_asc"
    | "created_desc"
    | "created_asc"
    | "title_asc"
    | "title_desc"
    | "status_asc"
    | "status_desc";
  const page = Math.max(1, parseInt(String(sp.page ?? "1"), 10) || 1);
  const per = Math.min(100, Math.max(5, parseInt(String(sp.per ?? "20"), 10) || 20));

  // import flash
  const ok = sp.ok ? Number(sp.ok) : 0;
  const updated = sp.updated ? Number(sp.updated) : 0;
  const skipped = sp.skipped ? Number(sp.skipped) : 0;
  const failed = sp.failed ? Number(sp.failed) : 0;
  const errorMsg = typeof sp.error === "string" ? sp.error : "";

  // auth
  const { user } = await getUserOrRedirect();
  if (!(await hasClubAdmin(user.id, clubId))) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Bu kulüp için erişiminiz yok.
        </div>
      </main>
    );
  }

  const supabase = await createRSCClient();

  const from = (page - 1) * per;
  const to = from + per - 1;

  let query = supabase
    .from("club_announcements")
    .select("id,title,status,published_at,created_at", { count: "exact" })
    .eq("club_id", clubId)
    .range(from, to);

  if (q) {
    const needle = `%${q}%`;
    query = query.ilike("title", needle);
  }

  if (st) {
    const group =
      st === "published"
        ? ["published", "yayinda", "yayında"]
        : st === "draft"
        ? ["draft", "taslak"]
        : st === "archived"
        ? ["archived", "arsiv", "arşiv"]
        : [];
    if (group.length) {
      const ors = group.map((g) => `status.ilike.${g}`).join(",");
      query = query.or(ors);
    }
  }

  if (sort === "title_asc") query = query.order("title", { ascending: true, nullsFirst: true });
  else if (sort === "title_desc") query = query.order("title", { ascending: false, nullsFirst: false });
  else if (sort === "status_asc") query = query.order("status", { ascending: true, nullsFirst: true });
  else if (sort === "status_desc") query = query.order("status", { ascending: false, nullsFirst: false });
  else if (sort === "created_asc") query = query.order("created_at", { ascending: true });
  else if (sort === "created_desc") query = query.order("created_at", { ascending: false });
  else if (sort === "pub_asc") query = query.order("published_at", { ascending: true, nullsFirst: true });
  else query = query.order("published_at", { ascending: false, nullsFirst: false });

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
  const hasNext = from + (rows?.length ?? 0) < total;
  const qs = (over: Record<string, string>) =>
    new URLSearchParams({ q, st, sort, per: String(per), page: String(page), ...over }).toString();

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Duyurular</h1>
        <p className="mt-1 text-sm text-gray-500">Kulübe ait duyurular; arama, filtre ve toplu içe aktarma.</p>
      </header>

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
        <div className="mb-2 text-xs font-semibold text-red-700">Toplu Duyuru Ekle (XLSX)</div>
        <form
          action={importAnnouncementsFromXlsx as unknown as (fd: FormData) => Promise<void>}
          encType="multipart/form-data"
          className="flex flex-wrap items-center gap-3 text-sm"
        >
          <input type="hidden" name="club_id" value={clubId} />
          <input type="file" name="file" accept=".xlsx" required className="rounded-lg border border-gray-300 px-3 py-2" />
          <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
            Excel’den Yükle
          </button>
          <span className="text-xs text-gray-500">
            Sütunlar: <code>title</code>, <code>slug</code> (ops.), <code>summary</code> (ops.), <code>content</code> (ops.),{" "}
            <code>image_url</code> (ops.), <code>status</code> (draft/published/archived veya TR),{" "}
            <code>published_at</code> (datetime/Excel seri).
          </span>
        </form>
      </section>

      {/* Arama & Filtre */}
      <form method="get" className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            name="q"
            defaultValue={q}
            placeholder="Başlık ara…"
            className="w-72 rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500 max-sm:w-full"
          />

          <select
            name="st"
            defaultValue={st}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500"
          >
            <option value="">Durum (hepsi)</option>
            <option value="published">Yayında</option>
            <option value="draft">Taslak</option>
            <option value="archived">Arşiv</option>
          </select>

          <select
            name="sort"
            defaultValue={sort}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500"
          >
            <option value="pub_desc">Yayın (↓)</option>
            <option value="pub_asc">Yayın (↑)</option>
            <option value="created_desc">Oluşturma (↓)</option>
            <option value="created_asc">Oluşturma (↑)</option>
            <option value="title_asc">Başlık (A→Z)</option>
            <option value="title_desc">Başlık (Z→A)</option>
            <option value="status_asc">Durum (A→Z)</option>
            <option value="status_desc">Durum (Z→A)</option>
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
            href={`/panel/kulupler/kulup/${clubId}/announcements`}
            className="inline-flex items-center rounded-lg border border-gray-300 px-3 py-2 font-medium text-gray-800 transition hover:bg-gray-50"
          >
            Temizle
          </a>

          <a
            href={`/panel/kulupler/kulup/${clubId}/announcements/new`}
            className="ml-auto inline-flex items-center rounded-lg border border-red-200 bg-white px-3 py-2 font-medium text-red-700 transition hover:bg-red-50"
          >
            + Yeni Duyuru
          </a>
        </div>
      </form>

      {/* Liste */}
      <section className="rounded-2xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b bg-gray-50/80 text-xs text-gray-500 backdrop-blur">
              <tr>
                <th className="px-4 py-2">Başlık</th>
                <th className="px-4 py-2">Durum</th>
                <th className="px-4 py-2">Yayın</th>
                <th className="px-4 py-2">Oluşturma</th>
                <th className="w-28 px-4 py-2 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {(rows as AnnRow[] | null)?.map((r, i) => {
                const statusTxt = trStatus(r.status);
                const statusClass =
                  statusTxt === "Yayında"
                    ? "bg-green-50 text-green-700 ring-1 ring-green-200"
                    : statusTxt === "Taslak"
                    ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                    : "bg-gray-50 text-gray-700 ring-1 ring-gray-200";
                return (
                  <tr
                    key={r.id}
                    className={`border-b last:border-0 transition ${i % 2 === 1 ? "bg-gray-50/30" : "bg-white"} hover:bg-gray-50`}
                  >
                    <td className="px-4 py-2 font-medium text-gray-900">{r.title}</td>
                    <td className="px-4 py-2">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusClass}`}>
                        {statusTxt}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-gray-700">
                      {r.published_at ? new Date(r.published_at).toLocaleString("tr-TR") : "—"}
                    </td>
                    <td className="px-4 py-2 text-gray-700">{new Date(r.created_at).toLocaleString("tr-TR")}</td>
                    <td className="px-4 py-2 text-right">
                      <a
                        className="text-red-700 underline decoration-red-300 underline-offset-2 hover:text-red-800"
                        href={`/panel/kulupler/kulup/${clubId}/announcements/${r.id}`}
                      >
                        Düzenle
                      </a>
                    </td>
                  </tr>
                );
              })}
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
              hasPrev ? "border-gray-300 text-gray-800 hover:bg-gray-50" : "pointer-events-none border-gray-200 text-gray-400 opacity-60",
            ].join(" ")}
            href={`?${qs({ page: String(page - 1) })}`}
          >
            ← Önceki
          </a>
          <a
            aria-disabled={!hasNext}
            className={[
              "inline-flex items-center rounded-lg border px-3 py-1.5 transition",
              hasNext ? "border-gray-300 text-gray-800 hover:bg-gray-50" : "pointer-events-none border-gray-200 text-gray-400 opacity-60",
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
