//src/app/panel/kulupler/kulup/[id]/coaches/new/page.tsx
import { createCoach } from "../actions";

export const metadata = { title: "Antrenör Ekle - ClubAdmin" };

export default async function NewCoachPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const error =
    typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Antrenör Ekle</h1>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error === "required_full_name" ? "Ad Soyad zorunlu." : error}
        </div>
      )}

      <form action={createCoach} className="space-y-4 rounded-xl border bg-white p-5">
        <input type="hidden" name="club_id" value={id} />

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Ad Soyad *</span>
          <input
            name="full_name"
            required
            className="w-full rounded border px-3 py-2"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Cinsiyet</span>
            <select name="gender" defaultValue="" className="w-full rounded border px-3 py-2">
              <option value="">Seçiniz</option>
              <option value="MALE">Erkek</option>
              <option value="FEMALE">Kadın</option>
            </select>
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Lisans Seviyesi</span>
            <input name="license_level" className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Doğum Yılı</span>
            <input name="birth_year" type="number" className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Tecrübe (yıl)</span>
            <input name="experience_years" type="number" className="w-full rounded border px-3 py-2" />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Telefon</span>
            <input name="phone" className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">E-posta</span>
            <input name="email" type="email" className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Lisans No</span>
            <input name="license_no" className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Fotoğraf URL</span>
            <input name="photo_url" className="w-full rounded border px-3 py-2" />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Durum</span>
          <select name="status" defaultValue="ACTIVE" className="w-full rounded border px-3 py-2">
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Pasif</option>
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Notlar</span>
          <textarea name="notes" rows={3} className="w-full rounded border px-3 py-2" />
        </label>

        <div className="flex justify-end gap-2">
          <a
            href={`/panel/kulupler/kulup/${id}/coaches`}
            className="rounded border px-4 py-2 text-sm"
          >
            İptal
          </a>
          <button className="rounded bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700">
            Kaydet
          </button>
        </div>
      </form>
    </main>
  );
}
