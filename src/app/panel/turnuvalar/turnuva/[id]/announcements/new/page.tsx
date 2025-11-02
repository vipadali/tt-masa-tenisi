// src/app/panel/turnuvalar/turnuva/[id]/announcements/new/page.tsx
import { cookies } from "next/headers";

import { createAnnouncement } from "../actions";

import { getUserOrRedirect, hasTournamentAdmin } from "@/lib/authz";

export const metadata = { title: "Duyuru Ekle - Turnuva Yöneticisi" };

export default async function NewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Yetki kontrolü (edit sayfasıyla aynı standart)
  const { user } = await getUserOrRedirect();
  const isAdmin = await hasTournamentAdmin(user.id, id);
  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-6">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Erişim yok.
        </div>
      </main>
    );
  }

  // Flash mesaj (actions.ts httpOnly:false ile set ediliyor)
  const store = await cookies();
  const flashCookie = store.get("flash")?.value;
  let flash: { type: "success" | "error"; text: string } | null = null;
  try {
    if (flashCookie) flash = JSON.parse(flashCookie);
  } catch {}

  return (
    <main className="mx-auto max-w-2xl px-6 py-6 space-y-4">
      <header>
        <h1 className="text-xl font-semibold text-gray-900">Duyuru Ekle</h1>
        <p className="mt-1 text-sm text-gray-500">
          <b>Başlık</b> zorunlu; diğer alanlar opsiyoneldir. <b>Durum</b> ve{" "}
          <b>Yayın zamanı</b>nı daha sonra da değiştirebilirsiniz.
        </p>
      </header>

      {/* Flash */}
      {flash && (
        <div
          className={`rounded-lg border px-3 py-2 text-sm ${
            flash.type === "success"
              ? "border-green-300 bg-green-50 text-green-700"
              : "border-rose-300 bg-rose-50 text-rose-700"
          }`}
        >
          {flash.text}
        </div>
      )}

      <form
        action={createAnnouncement}
        className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm text-sm"
      >
        <input type="hidden" name="tournament_id" value={id} />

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
              placeholder="otomatik üretmek için boş bırakın"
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
            rows={3}
            placeholder="Liste ve kartlarda kısa açıklama…"
            className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
          />
        </label>

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">İçerik</span>
          <textarea
            name="content"
            rows={8}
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
            href={`/panel/turnuvalar/turnuva/${id}/announcements`}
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
