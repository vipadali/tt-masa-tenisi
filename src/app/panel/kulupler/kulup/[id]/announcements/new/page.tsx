// src/app/panel/kulupler/kulup/[id]/announcements/new/page.tsx
import { createAnnouncement } from "../actions";

export const metadata = { title: "Duyuru Ekle - ClubAdmin" };

export default async function NewAnnPage({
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
    <main className="mx-auto max-w-2xl space-y-6 px-6 py-8">
      <h1 className="text-xl font-semibold text-gray-900">Yeni Duyuru Ekle</h1>

      {error && (
        <div className="rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error === "required_title" ? "Başlık zorunludur." : error}
        </div>
      )}

      <form
        action={createAnnouncement}
        className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm text-sm"
      >
        <input type="hidden" name="club_id" value={id} />

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">Başlık *</span>
          <input
            name="title"
            required
            className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
          />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Slug</span>
            <input
              name="slug"
              placeholder="otomatik üretilebilir"
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Durum</span>
            <select
              name="status"
              defaultValue="draft"
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            >
              <option value="draft">Taslak</option>
              <option value="published">Yayında</option>
              <option value="archived">Arşiv</option>
            </select>
          </label>
        </div>

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">Özet</span>
          <textarea
            name="summary"
            rows={2}
            className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
          />
        </label>

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">İçerik</span>
          <textarea
            name="content"
            rows={6}
            className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
          />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Görsel URL</span>
            <input
              name="image_url"
              placeholder="https://…"
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Yayın Zamanı</span>
            <input
              type="datetime-local"
              name="published_at"
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <a
            href={`/panel/kulupler/kulup/${id}/announcements`}
            className="rounded-lg border border-gray-300 px-3 py-2 font-medium text-gray-800 transition hover:bg-gray-50"
          >
            İptal
          </a>
          <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
            Kaydet
          </button>
        </div>
      </form>
    </main>
  );
}
