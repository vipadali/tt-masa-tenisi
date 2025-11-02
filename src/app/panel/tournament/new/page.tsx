import Link from "next/link";

import { createTournament } from "./actions";

export const metadata = { title: "Yeni Turnuva" };

export default async function NewTournamentPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-xl font-semibold">Yeni Turnuva</h1>

      <form
        action={createTournament as unknown as (formData: FormData) => Promise<void>}
        className="grid gap-3 rounded-2xl border bg-white p-5 md:grid-cols-2"
      >
        <div className="md:col-span-1">
          <label className="mb-1 block text-sm text-gray-500">Ad *</label>
          <input name="name" required className="w-full rounded border px-3 py-2" placeholder="Örn: İstanbul Açık" />
        </div>

        <div className="md:col-span-1">
          <label className="mb-1 block text-sm text-gray-500">Slug (opsiyonel)</label>
          <input name="slug" className="w-full rounded border px-3 py-2" placeholder="istanbul-acik" />
        </div>

        <div>
          <label className="mb-1 block text-sm text-gray-500">Şehir</label>
          <input name="city" className="w-full rounded border px-3 py-2" />
        </div>

        <div>
          <label className="mb-1 block text-sm text-gray-500">Mekan</label>
          <input name="venue" className="w-full rounded border px-3 py-2" />
        </div>

        <div>
          <label className="mb-1 block text-sm text-gray-500">Tür</label>
          <select name="type" defaultValue="ozel" className="w-full rounded border px-3 py-2">
            <option value="ozel">Özel</option>
            <option value="resmi">Resmi</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm text-gray-500">Durum</label>
          <select name="status" defaultValue="draft" className="w-full rounded border px-3 py-2">
            <option value="draft">Taslak</option>
            <option value="published">Yayımlandı</option>
            <option value="completed">Tamamlandı</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm text-gray-500">Başlangıç</label>
          <input name="starts_at" type="datetime-local" className="w-full rounded border px-3 py-2" />
        </div>

        <div>
          <label className="mb-1 block text-sm text-gray-500">Bitiş</label>
          <input name="ends_at" type="datetime-local" className="w-full rounded border px-3 py-2" />
        </div>

        <div className="md:col-span-2 mt-2 flex items-center gap-3">
          <button className="rounded bg-blue-600 px-4 py-2 text-white">Kaydet</button>
          <Link  href="/panel/tournament" className="rounded border px-4 py-2">Listeye dön</Link >
        </div>
      </form>

      <div className="rounded-2xl border bg-white p-4 text-sm text-gray-600">
        Kaydettikten sonra <span className="font-medium">/panel/tournament</span> listesinde gözükecek ve
        otomatik olarak <span className="font-medium">TournamentAdmin</span> yetkisi atanacak.
      </div>
    </main>
  );
}
