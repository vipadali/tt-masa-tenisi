//src\app\panel\club\[id]\announcements\[annId]\page.tsx
import Link from "next/link";

import { updateAnnouncement, deleteAnnouncement } from "../actions";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Duyuru Düzenle - ClubAdmin" };

export default async function EditAnnPage({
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
  if (!(await hasClubAdmin(user.id, id))) return <div className="text-sm text-red-600">Erişim yok.</div>;

  const supabase = await createRSCClient();
  const { data: a, error: qerr } = await supabase
    .from("club_announcements")
    .select("*")
    .eq("id", annId).eq("club_id", id).maybeSingle();
  if (qerr) return <div className="text-sm text-red-600">Hata: {qerr.message}</div>;
  if (!a) return <div className="text-sm text-gray-600">Kayıt bulunamadı.</div>;

  const toLocal = (v?: string | null) => {
    if (!v) return "";
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Duyuru Düzenle</h1>

      {ok && <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">Güncellendi.</div>}
      {error && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <form action={updateAnnouncement} className="space-y-4 rounded-xl border bg-white p-5">
        <input type="hidden" name="id" defaultValue={a.id} />
        <input type="hidden" name="club_id" defaultValue={id} />

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Başlık *</span>
          <input name="title" defaultValue={a.title ?? ""} required className="w-full rounded border px-3 py-2" />
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Slug</span>
            <input name="slug" defaultValue={a.slug ?? ""} className="w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Durum</span>
            <select name="status" defaultValue={(a.status ?? "draft").toLowerCase()} className="w-full rounded border px-3 py-2">
              <option value="draft">Taslak</option>
              <option value="published">Yayında</option>
              <option value="archived">Arşiv</option>
            </select>
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Özet</span>
          <textarea name="summary" rows={2} defaultValue={a.summary ?? ""} className="w-full rounded border px-3 py-2" />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">İçerik</span>
          <textarea name="content" rows={6} defaultValue={a.content ?? ""} className="w-full rounded border px-3 py-2" />
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Görsel URL</span>
            <input name="image_url" defaultValue={a.image_url ?? ""} className="w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Yayın Zamanı</span>
            <input type="datetime-local" name="published_at" defaultValue={toLocal(a.published_at)} className="w-full rounded border px-3 py-2" />
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <Link  href={`/panel/club/${id}/announcements`} className="rounded border px-4 py-2 text-sm">Liste</Link >
          <button className="rounded bg-blue-600 px-4 py-2 text-sm text-white">Güncelle</button>
        </div>
      </form>

      <form action={deleteAnnouncement} className="flex">
        <input type="hidden" name="id" value={a.id} />
        <input type="hidden" name="club_id" value={id} />
        <button className="rounded border border-red-300 bg-white px-4 py-2 text-sm text-red-700 hover:bg-red-50">Sil</button>
      </form>
    </main>
  );
}
