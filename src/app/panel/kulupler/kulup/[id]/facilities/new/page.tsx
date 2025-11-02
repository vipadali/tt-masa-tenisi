import { createFacility } from "../actions";

export const metadata = { title: "Tesis Ekle - ClubAdmin" };

export default async function NewFacilityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const error = typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Tesis Ekle</h1>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error === "required_name" ? "Tesis adı zorunlu." : error}
        </div>
      )}

      <form action={createFacility} className="space-y-4 rounded-xl border bg-white p-5">
        <input type="hidden" name="club_id" value={id} />

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Ad *</span>
          <input
            name="name"
            required
            autoFocus
            placeholder="Örn. İZÜ Spor Salonu"
            className="w-full rounded border px-3 py-2"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Slug (boşsa otomatik)</span>
            <input
              name="slug"
              placeholder="izu-spor-salonu"
              className="w-full rounded border px-3 py-2 lowercase"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Şehir</span>
            <input name="city" placeholder="İstanbul" className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">İlçe</span>
            <input name="district" placeholder="Küçükçekmece" className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Masa Sayısı</span>
            <input
              name="table_count"
              type="number"
              min={0}
              inputMode="numeric"
              placeholder="6"
              className="w-full rounded border px-3 py-2"
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Adres</span>
          <textarea
            name="address"
            rows={3}
            placeholder="Açık adres…"
            className="w-full rounded border px-3 py-2"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Telefon</span>
            <input name="phone" placeholder="+90 212 000 00 00" className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">E-posta</span>
            <input name="email" type="email" placeholder="info@kulup.org" className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Harita (URL)</span>
            <input
              name="map_url"
              placeholder="https://maps.google.com/…"
              className="w-full rounded border px-3 py-2"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Fotoğraf URL</span>
            <input
              name="photo_url"
              placeholder="https://…"
              className="w-full rounded border px-3 py-2"
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Durum</span>
          <select name="status" defaultValue="ACTIVE" className="w-full rounded border px-3 py-2">
            <option value="ACTIVE">ACTIVE</option>
            <option value="INACTIVE">INACTIVE</option>
          </select>
        </label>

        <div className="flex justify-end gap-2">
          <a
            href={`/panel/kulupler/kulup/${id}/facilities`}
            className="rounded border px-4 py-2 text-sm"
          >
            İptal
          </a>
          <button className="rounded bg-blue-600 px-4 py-2 text-sm text-white">Kaydet</button>
        </div>
      </form>
    </main>
  );
}
