// src/app/panel/kulupler/kulup/[id]/facilities/page.tsx
import { getUserOrRedirect, hasClubAdmin, assertSuperAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Kulüp Tesisleri" };

type FacilityRow = {
  id: string;
  slug: string | null;
  name: string;
  club_id: string | null;
  city: string | null;
  district: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  table_count: number | null;
  status: string | null;
  created_at: string;
};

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
function statusBadgeCls(s?: string | null) {
  const v = (s || "").toUpperCase();
  if (v === "ACTIVE") return "bg-green-50 text-green-700 ring-1 ring-green-200";
  if (v === "INACTIVE") return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
  return "bg-gray-50 text-gray-700 ring-1 ring-gray-200";
}

export default async function ClubFacilitiesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id: clubId } = await params;
  const sp = await searchParams;

  // --- Filtre parametreleri
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const city = typeof sp.city === "string" ? sp.city.trim() : "";
  const st = typeof sp.st === "string" ? sp.st.toUpperCase() : "";
  const sort = (typeof sp.sort === "string" ? sp.sort : "created_desc") as
    | "created_desc"
    | "created_asc"
    | "name_asc"
    | "name_desc"
    | "city_asc"
    | "city_desc"
    | "tables_desc"
    | "tables_asc";
  const page = Math.max(1, parseInt(String(sp.page ?? "1"), 10) || 1);
  const per = Math.min(100, Math.max(5, parseInt(String(sp.per ?? "20"), 10) || 20));

  // --- Auth & SuperAdmin bypass
  const { user } = await getUserOrRedirect();
  let isSuper = false;
  try {
    await assertSuperAdmin(user.id);
    isSuper = true;
  } catch {
    isSuper = false;
  }
  if (!isSuper && !(await hasClubAdmin(user.id, clubId))) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Bu kulüp için erişiminiz yok.
        </div>
      </main>
    );
  }

  const supabase = await createRSCClient();

  // --- Sorgu
  const from = (page - 1) * per;
  const to = from + per - 1;

  let query = supabase
    .from("facilities")
    .select(
      "id,slug,name,club_id,city,district,address,phone,email,table_count,status,created_at",
      { count: "exact" }
    )
    .eq("club_id", clubId)
    .range(from, to);

  // normalizeTr benzeri (arama esnasında Türkçe karakter duyarlılığı azaltıldı)
  if (q) {
    const needle = `%${q.replace(/[ıİ]/g, "[ıiIİ]").replace(/[şŞ]/g, "[şsŞS]").replace(/[ğĞ]/g, "[ğgĞG]").replace(/[öÖ]/g, "[öoÖO]").replace(/[üÜ]/g, "[üuÜU]").replace(/[çÇ]/g, "[çcÇC]")}%`;
    query = query.or(
      [
        `name.ilike.${needle}`,
        `address.ilike.${needle}`,
        `email.ilike.${needle}`,
        `phone.ilike.${needle}`,
        `district.ilike.${needle}`,
      ].join(",")
    );
  }

  if (city) query = query.ilike("city", `%${city}%`);
  if (st === "ACTIVE" || st === "INACTIVE") query = query.eq("status", st);

  // --- Sıralama
  if (sort === "name_asc") query = query.order("name", { ascending: true, nullsFirst: true });
  else if (sort === "name_desc") query = query.order("name", { ascending: false, nullsFirst: false });
  else if (sort === "city_asc") query = query.order("city", { ascending: true, nullsFirst: true });
  else if (sort === "city_desc") query = query.order("city", { ascending: false, nullsFirst: false });
  else if (sort === "tables_asc") query = query.order("table_count", { ascending: true, nullsFirst: true });
  else if (sort === "tables_desc") query = query.order("table_count", { ascending: false, nullsFirst: false });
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
  const hasNext = from + (rows?.length ?? 0) < total;

  const qs = (over: Partial<Record<string, string>>) =>
    new URLSearchParams({
      q,
      city,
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
        <h1 className="text-xl font-semibold text-gray-900">Tesisler</h1>
        <p className="mt-1 text-sm text-gray-500">Kulübe ait tesislerin listesi, arama ve filtreleme araçlarıyla birlikte.</p>
      </header>

      {/* Filtre / Arama */}
      <form method="get" className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            name="q"
            defaultValue={q}
            placeholder="Tesis adı / adres / iletişim ara…"
            className="w-80 max-sm:w-full rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500"
          />

          <input
            name="city"
            defaultValue={city}
            placeholder="Şehir"
            className="w-40 max-sm:w-full rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500"
          />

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
            <option value="created_desc">Kayıt (↓)</option>
            <option value="created_asc">Kayıt (↑)</option>
            <option value="name_asc">Ad (A→Z)</option>
            <option value="name_desc">Ad (Z→A)</option>
            <option value="city_asc">Şehir (A→Z)</option>
            <option value="city_desc">Şehir (Z→A)</option>
            <option value="tables_desc">Masa (↓)</option>
            <option value="tables_asc">Masa (↑)</option>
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
            href={`/panel/kulupler/kulup/${clubId}/facilities`}
            className="inline-flex items-center rounded-lg border border-gray-300 px-3 py-2 font-medium text-gray-800 transition hover:bg-gray-50"
          >
            Temizle
          </a>

          <a
            href={`/panel/kulupler/kulup/${clubId}/facilities/new`}
            className="ml-auto inline-flex items-center rounded-lg border border-red-200 bg-white px-3 py-2 font-medium text-red-700 transition hover:bg-red-50"
          >
            + Yeni Tesis
          </a>
        </div>
      </form>

      {/* Mobil liste */}
      <ul className="mt-4 grid gap-3 md:hidden">
        {(rows as FacilityRow[] | null)?.map((r) => (
          <li key={r.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="truncate font-medium text-gray-900">{r.name}</div>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${statusBadgeCls(
                      r.status
                    )}`}
                  >
                    {trStatus(r.status)}
                  </span>
                </div>
                <div className="mt-1 text-xs text-gray-500">
                  {(r.city ?? "—")}
                  {r.district ? ` / ${r.district}` : ""} · {(r.table_count ?? "—")} masa
                </div>
                <div className="mt-1 text-xs text-gray-400">
                  {new Date(r.created_at).toLocaleString("tr-TR")}
                </div>
              </div>
              <a
                href={`/panel/kulupler/kulup/${clubId}/facilities/${r.id}`}
                className="shrink-0 text-sm font-medium text-red-700 underline decoration-red-300 underline-offset-2 hover:text-red-800"
              >
                Düzenle
              </a>
            </div>
          </li>
        ))}
        {!rows?.length && (
          <li className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-600">
            Kayıt yok.
          </li>
        )}
      </ul>

      {/* Masaüstü liste */}
      <section className="mt-4 hidden rounded-2xl border bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b bg-gray-50/80 text-xs text-gray-500 backdrop-blur">
              <tr>
                <th className="px-4 py-2">Ad</th>
                <th className="px-4 py-2">Şehir / İlçe</th>
                <th className="px-4 py-2">Masa</th>
                <th className="px-4 py-2">Durum</th>
                <th className="px-4 py-2">Kayıt</th>
                <th className="w-28 px-4 py-2 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {(rows as FacilityRow[] | null)?.map((r, i) => (
                <tr
                  key={r.id}
                  className={`border-b last:border-0 transition ${
                    i % 2 === 1 ? "bg-gray-50/30" : "bg-white"
                  } hover:bg-gray-50`}
                >
                  <td className="px-4 py-2 font-medium text-gray-900">{r.name}</td>
                  <td className="px-4 py-2 text-gray-700">
                    {(r.city ?? "—")}
                    {r.district ? ` / ${r.district}` : ""}
                  </td>
                  <td className="px-4 py-2 text-gray-700">{r.table_count ?? "—"}</td>
                  <td className="px-4 py-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeCls(
                        r.status
                      )}`}
                    >
                      {trStatus(r.status)}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-gray-700">
                    {new Date(r.created_at).toLocaleString("tr-TR")}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <a
                      className="text-red-700 underline decoration-red-300 underline-offset-2 hover:text-red-800"
                      href={`/panel/kulupler/kulup/${clubId}/facilities/${r.id}`}
                    >
                      Düzenle
                    </a>
                  </td>
                </tr>
              ))}
              {!rows?.length && (
                <tr>
                  <td className="px-4 py-8 text-center text-gray-500" colSpan={6}>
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
