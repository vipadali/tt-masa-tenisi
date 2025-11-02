// src/app/panel/tournament/[id]/announcements/[annId]/edit/page.tsx
import { updateAnnouncement, deleteAnnouncement } from "../../actions";

import { getUserOrRedirect, hasTournamentAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Duyuru Düzenle - TournamentAdmin" };

export default async function EditPage({
  params, searchParams,
}: {
  params: Promise<{ id: string; annId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id, annId } = await params;
  const sp = await searchParams;
  const ok = typeof sp?.ok === "string" ? sp.ok : undefined;
  const error = typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;

  const { user } = await getUserOrRedirect();
  if (!(await hasTournamentAdmin(user.id, id))) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-6">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Erişim yok.
        </div>
      </main>
    );
  }

  const supabase = await createRSCClient();
  const { data: a, error: qerr } = await supabase
    .from("tournament_announcements")
    .select("*")
    .eq("id", annId)
    .eq("tournament_id", id)
    .maybeSingle();

  if (qerr) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-6">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Hata: {qerr.message}
        </div>
      </main>
    );
  }
  if (!a) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-6">
        <div className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700">
          Kayıt bulunamadı.
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-6 space-y-4">
      <header>
        <h1 className="text-xl font-semibold text-gray-900">Duyuru Düzenle</h1>
      </header>

      {ok && (
        <div className="rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-700">
          Güncellendi.
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form action={updateAnnouncement} className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm text-sm">
        <input type="hidden" name="id" defaultValue={a.id} />
        <input type="hidden" name="tournament_id" defaultValue={id} />

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">Başlık *</span>
          <input
            name="title"
            defaultValue={a.title ?? ""}
            required
            className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
          />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Slug</span>
            <input
              name="slug"
              defaultValue={a.slug ?? ""}
              placeholder="otomatik üretmek için boş bırakın"
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Durum</span>
            <select
              name="status"
              defaultValue={(a.status as string) ?? "draft"}
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            >
              <option value="draft">draft</option>
              <option value="published">published</option>
              <option value="archived">archived</option>
            </select>
          </label>
        </div>

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">Özet</span>
          <textarea
            name="summary"
            rows={3}
            defaultValue={a.summary ?? ""}
            className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
          />
        </label>

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">İçerik</span>
          <textarea
            name="content"
            rows={8}
            defaultValue={a.content ?? ""}
            className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
          />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Görsel URL</span>
            <input
              name="image_url"
              defaultValue={a.image_url ?? ""}
              placeholder="https://…"
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Yayın Zamanı</span>
            <input
              type="datetime-local"
              name="published_at"
              defaultValue={a.published_at?.slice(0, 16) ?? ""}
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <a
            href={`/panel/tournament/${id}/announcements`}
            className="rounded-lg border border-gray-300 px-3 py-2 font-medium text-gray-800 transition hover:bg-gray-50"
          >
            Liste
          </a>
          <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
            Güncelle
          </button>
        </div>
      </form>

      <form action={deleteAnnouncement} className="flex">
        <input type="hidden" name="id" value={a.id} />
        <input type="hidden" name="tournament_id" value={id} />
        <button className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50">
          Sil
        </button>
      </form>
    </main>
  );
}
