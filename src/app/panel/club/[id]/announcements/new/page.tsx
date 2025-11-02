//src\app\panel\club\[id]\announcements\new\page.tsx
import Link from "next/link";

import { createAnnouncement } from "../actions";
export const metadata = { title: "Duyuru Ekle - ClubAdmin" };

export default async function NewAnnPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const error = typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Duyuru Ekle</h1>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error === "required_title" ? "Başlık zorunlu." : error}
        </div>
      )}

      <form action={createAnnouncement} className="space-y-4 rounded-xl border bg-white p-5">
        <input type="hidden" name="club_id" value={id} />

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Başlık *</span>
          <input name="title" required className="w-full rounded border px-3 py-2" />
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Slug</span>
            <input name="slug" placeholder="otomatik üretilebilir" className="w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Durum</span>
            <select name="status" defaultValue="draft" className="w-full rounded border px-3 py-2">
              <option value="draft">Taslak</option>
              <option value="published">Yayında</option>
              <option value="archived">Arşiv</option>
            </select>
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Özet</span>
          <textarea name="summary" rows={2} className="w-full rounded border px-3 py-2" />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">İçerik</span>
          <textarea name="content" rows={6} className="w-full rounded border px-3 py-2" />
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Görsel URL</span>
            <input name="image_url" placeholder="https://…" className="w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Yayın Zamanı</span>
            <input type="datetime-local" name="published_at" className="w-full rounded border px-3 py-2" />
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <Link  href={`/panel/club/${id}/announcements`} className="rounded border px-4 py-2 text-sm">İptal</Link >
          <button className="rounded bg-blue-600 px-4 py-2 text-sm text-white">Kaydet</button>
        </div>
      </form>
    </main>
  );
}
