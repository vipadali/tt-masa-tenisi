import Link from "next/link";

import { createClub } from "../actions";


export const metadata = { title: "Yeni Kulüp - SuperAdmin" };

export default async function NewClubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const error = typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Yeni Kulüp</h1>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error === "required_fields" ? "Ad zorunlu." : error}
        </div>
      )}

      <form action={createClub} className="space-y-4 rounded-xl border bg-white p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Ad *</span>
            <input name="name" required className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Slug (boş bırakılabilir)</span>
            <input name="slug" placeholder="otomatik üretilecek" className="w-full rounded border px-3 py-2 lowercase" />
          </label>

          <label className="block text-sm"><span className="mb-1 block font-medium">Şehir</span>
            <input name="city" className="w-full rounded border px-3 py-2" /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">İlçe</span>
            <input name="district" className="w-full rounded border px-3 py-2" /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">Telefon</span>
            <input name="phone" className="w-full rounded border px-3 py-2" /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">E-posta</span>
            <input name="email" type="email" className="w-full rounded border px-3 py-2" /></label>
        </div>

        <label className="block text-sm"><span className="mb-1 block font-medium">Adres</span>
          <textarea name="address" rows={3} className="w-full rounded border px-3 py-2" /></label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm"><span className="mb-1 block font-medium">Logo URL</span>
            <input name="logo_url" className="w-full rounded border px-3 py-2" /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">Kapak URL</span>
            <input name="cover_url" className="w-full rounded border px-3 py-2" /></label>
        </div>

        <label className="block text-sm"><span className="mb-1 block font-medium">Durum *</span>
          <select name="status" defaultValue="ACTIVE" className="w-full rounded border px-3 py-2">
            <option value="ACTIVE">ACTIVE</option>
            <option value="INACTIVE">INACTIVE</option>
          </select>
        </label>

        <div className="flex justify-end gap-2">
          <Link href="/panel/klupler" className="rounded border px-4 py-2 text-sm">İptal</Link>
          <button className="rounded bg-blue-600 px-4 py-2 text-sm text-white">Kaydet</button>
        </div>
      </form>
    </main>
  );
}
