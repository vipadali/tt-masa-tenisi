// src/app/panel/kulupler/kulup/[id]/announcements/[annId]/page.tsx
import { updateAnnouncement, deleteAnnouncement } from "../actions";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Duyuru Düzenle - ClubAdmin" };

/** ISO -> input[type=datetime-local] */
function toLocal(v?: string | null) {
  if (!v) return "";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default async function EditAnnPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; annId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id, annId } = await params;
  const sp = await searchParams;
  const ok = typeof sp?.ok === "string" ? sp.ok : undefined;
  const error = typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;

  const { user } = await getUserOrRedirect();
  if (!(await hasClubAdmin(user.id, id))) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-8">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Bu kulüp için erişiminiz yok.
        </div>
      </main>
    );
  }

  const supabase = await createRSCClient();
  const { data: a, error: qerr } = await supabase
    .from("club_announcements")
    .select("*")
    .eq("id", annId)
    .eq("club_id", id)
    .maybeSingle();

  if (qerr) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-8">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Hata: {qerr.message}
        </div>
      </main>
    );
  }
  if (!a) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-8">
        <div className="rounded-lg border bg-white px-3 py-2 text-sm text-gray-700">
          Kayıt bulunamadı.
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-6 py-8">
      <h1 className="text-xl font-semibold text-gray-900">Duyuru Düzenle</h1>

      {ok && (
        <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          Güncellendi.
        </div>
      )}
      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form action={updateAnnouncement} className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm text-sm">
        <input type="hidden" name="id" defaultValue={a.id} />
        <input type="hidden" name="club_id" defaultValue={id} />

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
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Durum</span>
            <select
              name="status"
              defaultValue={(a.status ?? "draft").toLowerCase()}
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
            defaultValue={a.summary ?? ""}
            className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
          />
        </label>

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">İçerik</span>
          <textarea
            name="content"
            rows={6}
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
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Yayın Zamanı</span>
            <input
              type="datetime-local"
              name="published_at"
              defaultValue={toLocal(a.published_at)}
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <a
            href={`/panel/kulupler/kulup/${id}/announcements`}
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
        <input type="hidden" name="club_id" value={id} />
        <button className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50">
          Sil
        </button>
      </form>
    </main>
  );
}
