// src/app/panel/kulupler/kulup/[id]/athletes/new/page.tsx
import { createAthlete } from "../actions";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Yeni Sporcu" };

export default async function NewAthletePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id: clubId } = await params;
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? decodeURIComponent(sp.error) : "";

  const { user } = await getUserOrRedirect();
  if (!(await hasClubAdmin(user.id, clubId))) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-8">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          Bu kulüp için erişiminiz yok.
        </div>
      </main>
    );
  }

  // (Gerekirse kulüp başlığı vs. çekilebilir)
  await createRSCClient();

  return (
    <main className="mx-auto max-w-3xl px-6 py-8 space-y-4">
      <header>
        <h1 className="text-xl font-semibold text-gray-900">Yeni Sporcu</h1>
      </header>

      {error && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form action={createAthlete} className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm text-sm">
        <input type="hidden" name="club_id" value={clubId} />

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">Ad Soyad *</span>
          <input
            name="full_name"
            required
            className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
          />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Cinsiyet</span>
            <select name="gender" className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500">
              <option value="">—</option>
              <option value="MALE">Erkek</option>
              <option value="FEMALE">Kadın</option>
            </select>
          </label>

          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Kategori</span>
            <input
              name="category"
              placeholder="U12 / U14 / Senior…"
              className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
            />
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Doğum Yılı</span>
            <input
              name="birth_year"
              type="number"
              placeholder="2011"
              className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Lisans No</span>
            <input
              name="license_no"
              className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Rating</span>
            <input
              name="rating"
              type="number"
              placeholder="0"
              className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
            />
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Durum</span>
            <select
              name="status"
              defaultValue="ACTIVE"
              className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
            >
              <option value="ACTIVE">Aktif</option>
              <option value="INACTIVE">Pasif</option>
            </select>
          </label>

          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Foto URL</span>
            <input
              name="photo_url"
              placeholder="https://…"
              className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
            />
          </label>
        </div>

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">Notlar</span>
          <textarea
            name="notes"
            rows={4}
            className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
          />
        </label>

        <div className="flex justify-end gap-2">
          <a
            href={`/panel/kulupler/kulup/${clubId}/athletes`}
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
