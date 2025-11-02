import { updateFacility, deleteFacility } from "../actions";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Tesis Düzenle - ClubAdmin" };

export default async function EditFacilityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; facId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id, facId } = await params;
  const sp = await searchParams;
  const ok = typeof sp?.ok === "string" ? sp.ok : undefined;
  const error = typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;

  const { user } = await getUserOrRedirect();
  if (!(await hasClubAdmin(user.id, id))) {
    return <div className="text-sm text-red-600">Erişim yok.</div>;
  }

  const supabase = await createRSCClient();
  const { data: f, error: qerr } = await supabase
    .from("facilities")
    .select("*")
    .eq("id", facId)
    .eq("club_id", id)
    .maybeSingle();

  if (qerr) return <div className="text-sm text-red-600">Hata: {qerr.message}</div>;
  if (!f) return <div className="text-sm text-gray-600">Kayıt bulunamadı.</div>;

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Tesis Düzenle</h1>

      {ok && (
        <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          Güncellendi.
        </div>
      )}
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <form action={updateFacility} className="space-y-4 rounded-xl border bg-white p-5">
        <input type="hidden" name="id" defaultValue={f.id} />
        <input type="hidden" name="club_id" defaultValue={id} />

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Ad *</span>
          <input
            name="name"
            required
            defaultValue={f.name ?? ""}
            className="w-full rounded border px-3 py-2"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Slug (boşsa otomatik)</span>
            <input
              name="slug"
              defaultValue={f.slug ?? ""}
              className="w-full rounded border px-3 py-2 lowercase"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Şehir</span>
            <input name="city" defaultValue={f.city ?? ""} className="w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">İlçe</span>
            <input
              name="district"
              defaultValue={f.district ?? ""}
              className="w-full rounded border px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Masa Sayısı</span>
            <input
              name="table_count"
              type="number"
              defaultValue={f.table_count ?? ""}
              className="w-full rounded border px-3 py-2"
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Adres</span>
          <textarea
            name="address"
            rows={3}
            defaultValue={f.address ?? ""}
            className="w-full rounded border px-3 py-2"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Telefon</span>
            <input name="phone" defaultValue={f.phone ?? ""} className="w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">E-posta</span>
            <input
              name="email"
              type="email"
              defaultValue={f.email ?? ""}
              className="w-full rounded border px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Harita (URL)</span>
            <input name="map_url" defaultValue={f.map_url ?? ""} className="w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Fotoğraf URL</span>
            <input
              name="photo_url"
              defaultValue={f.photo_url ?? ""}
              className="w-full rounded border px-3 py-2"
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Durum</span>
          <select name="status" defaultValue={f.status ?? "ACTIVE"} className="w-full rounded border px-3 py-2">
            <option value="ACTIVE">ACTIVE</option>
            <option value="INACTIVE">INACTIVE</option>
          </select>
        </label>

        <div className="flex justify-end gap-2">
          <a
            href={`/panel/kulupler/kulup/${id}/facilities`}
            className="rounded border px-4 py-2 text-sm"
          >
            Liste
          </a>
          <button className="rounded bg-blue-600 px-4 py-2 text-sm text-white">Güncelle</button>
        </div>
      </form>

      <form action={deleteFacility} className="flex">
        <input type="hidden" name="id" value={f.id} />
        <input type="hidden" name="club_id" value={id} />
        <button className="rounded border border-red-300 bg-white px-4 py-2 text-sm text-red-700 hover:bg-red-50">
          Sil
        </button>
      </form>
    </main>
  );
}
