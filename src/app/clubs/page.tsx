// src/app/clubs/page.tsx
import Link from "next/link";

import NewClubRequestButton from "./NewClubRequestButton";

import Card from "@/components/public/Card";
import { createRSCClient } from "@/lib/supabase/server";

type Club = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  district: string | null;
  logo_url: string | null;
  status?: string | null; // varsa
};

const TR_STATUS: Record<string, string> = {
  ACTIVE: "Aktif",
  INACTIVE: "Pasif",
  ARCHIVED: "Arşiv",
};

export const metadata = { title: "Kulüpler" };

export default async function ClubsPage({
  // 👇 Next 15: searchParams artık Promise, bu yüzden Promise olarak tipliyoruz
  searchParams,
}: {
  searchParams: Promise<{ q?: string; city?: string; district?: string; status?: string }>;
}) {
  // 👇 önce await et, sonra kullan
  const sp = await searchParams;
  const q = (sp?.q ?? "").toString().trim();
  const city = (sp?.city ?? "").toString().trim();
  const district = (sp?.district ?? "").toString().trim();
  const status = (sp?.status ?? "").toString().trim();

  const supabase = await createRSCClient();

  // Giriş yapan kullanıcı (butonu göstermek için)
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // --- Filtre Seçenekleri (distinct listeler)
  const { data: citiesRaw } = await supabase
    .from("clubs")
    .select("city")
    .not("city", "is", null)
    .order("city", { ascending: true })
    .limit(1000);

  const cities = Array.from(
    new Set((citiesRaw ?? []).map((r) => r.city as string).filter(Boolean))
  );

  // ilçe (seçilen ile göre)
  let districts: string[] = [];
  if (city) {
    const { data: districtsRaw } = await supabase
      .from("clubs")
      .select("district")
      .eq("city", city)
      .not("district", "is", null)
      .order("district", { ascending: true })
      .limit(1000);
    districts = Array.from(
      new Set((districtsRaw ?? []).map((r) => r.district as string).filter(Boolean))
    );
  }

  // --- Asıl sorgu (server-side filtreleme)
  let query = supabase
    .from("clubs")
    .select("id, slug, name, city, district, logo_url, status")
    .order("name", { ascending: true })
    .limit(100);

  if (q) query = query.ilike("name", `%${q}%`);
  if (city) query = query.eq("city", city);
  if (district) query = query.eq("district", district);
  if (status) query = query.eq("status", status);

  const { data, error } = await query;

  if (error) {
    return (
      <div className="rounded-2xl bg-white p-6 ring-1 ring-red-200">
        <p className="font-semibold text-red-700">Kulüpler yüklenemedi.</p>
        <p className="mt-1 text-sm text-red-600">{error.message}</p>
      </div>
    );
  }

  const items = (data ?? []) as Club[];

  return (
    <div className="space-y-6">
      {/* Başlık + (giriş yapmışsa) Yeni Kulüp Talebi butonu */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Kulüpler</h1>
        {user ? <NewClubRequestButton isAuthenticated={true} /> : null}
      </div>

      {/* Filtre Barı */}
      <form
        action="/clubs"
        className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-200 sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            name="q"
            defaultValue={q}
            placeholder="Kulüp adı / etiket"
            className="h-10 w-full rounded-md border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
          />
          <select
            name="city"
            defaultValue={city}
            className="h-10 w-full rounded-md border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="">İl (Tümü)</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            name="district"
            defaultValue={district}
            disabled={!city}
            className="h-10 w-full rounded-md border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
          >
            <option value="">{city ? "İlçe (Tümü)" : "Önce il seçin"}</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            name="status"
            defaultValue={status}
            className="h-10 w-full rounded-md border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="">Durum</option>
            <option value="ACTIVE">{TR_STATUS.ACTIVE}</option>
            <option value="INACTIVE">{TR_STATUS.INACTIVE}</option>
            <option value="ARCHIVED">{TR_STATUS.ARCHIVED}</option>
          </select>
        </div>

        <div className="mt-3 flex gap-2">
          <button className="h-10 rounded-md bg-red-600 px-4 text-white hover:bg-red-700" type="submit">
            Uygula
          </button>
          <Link  href="/clubs" className="inline-flex h-10 items-center rounded-md border px-4 hover:bg-gray-50">
            Sıfırla
          </Link >
        </div>
      </form>

      {/* Liste */}
      {items.length === 0 ? (
        <div className="rounded-2xl bg-white p-6 text-gray-600 ring-1 ring-gray-200">
          Sonuç bulunamadı. Filtreleri daraltmayı deneyin.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((c) => (
            <Card
              key={c.id}
              title={c.name}
              subtitle={[c.city, c.district].filter(Boolean).join(" • ")}
              right={
                c.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.logo_url}
                    alt={c.name}
                    className="h-10 w-10 rounded-md object-cover ring-1 ring-gray-200"
                  />
                ) : null
              }
              href={`/clubs/${c.slug}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
