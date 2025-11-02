//src/app/panel/club/[id]/athletes/[athleteId]/page.tsx
import Link from "next/link";

import { updateAthlete, deleteAthlete } from "../actions";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Sporcu Düzenle - ClubAdmin" };

/* ---------- DB -> Form normalizasyonları ---------- */
function normGender(g?: string | null): "" | "MALE" | "FEMALE" {
  const raw = (g ?? "").toString().trim();
  if (!raw) return "";
  const t = raw.toLowerCase().replace(/\s+/g, "").replace(/ı/g, "i"); // kadın->kadin
  if (t === "m" || t === "male" || t.startsWith("erkek")) return "MALE";
  if (t === "f" || t === "female" || t.startsWith("kadin") || t.startsWith("kadın")) return "FEMALE";
  if (raw === "MALE" || raw === "FEMALE") return raw as "MALE" | "FEMALE";
  return ""; // bilinmeyen değer
}
function normStatus(s?: string | null): "ACTIVE" | "INACTIVE" {
  const t = (s ?? "").toString().trim().toLowerCase();
  if (t === "inactive" || t.startsWith("pas")) return "INACTIVE";
  return "ACTIVE";
}

export default async function EditAthletePage({
  params, searchParams,
}: {
  params: Promise<{ id: string; athleteId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id, athleteId } = await params;
  const sp = await searchParams;
  const ok = typeof sp?.ok === "string" ? sp.ok : undefined;
  const error = typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;

  const { user } = await getUserOrRedirect();
  if (!(await hasClubAdmin(user.id, id))) return <div className="text-sm text-red-600">Erişim yok.</div>;

  const supabase = await createRSCClient();
  const { data: a, error: qerr } = await supabase
    .from("club_athletes")
    .select("id, club_id, full_name, gender, category, birth_year, license_no, rating, status, photo_url, notes")
    .eq("id", athleteId).eq("club_id", id).maybeSingle();

  if (qerr) return <div className="text-sm text-red-600">Hata: {qerr.message}</div>;
  if (!a) return <div className="text-sm text-gray-600">Kayıt bulunamadı.</div>;

  const gender = normGender(a.gender);
  const status = normStatus(a.status);

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Sporcu Düzenle</h1>

      {ok && <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">Güncellendi.</div>}
      {error && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <form action={updateAthlete} className="space-y-4 rounded-xl border bg-white p-5">
        <input type="hidden" name="id" defaultValue={a.id} />
        <input type="hidden" name="club_id" defaultValue={id} />

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Ad Soyad *</span>
          <input name="full_name" defaultValue={a.full_name ?? ""} required className="w-full rounded border px-3 py-2" />
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Cinsiyet</span>
            <select name="gender" defaultValue={gender} className="w-full rounded border px-3 py-2">
              <option value="">Seçiniz</option>
              <option value="MALE">Erkek</option>
              <option value="FEMALE">Kadın</option>
            </select>
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Doğum Yılı</span>
            <input name="birth_year" type="number" defaultValue={a.birth_year ?? ""} className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Kategori</span>
            <input name="category" defaultValue={a.category ?? ""} className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Lisans No</span>
            <input name="license_no" defaultValue={a.license_no ?? ""} className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Rating</span>
            <input name="rating" type="number" defaultValue={a.rating ?? 0} className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Fotoğraf URL</span>
            <input name="photo_url" defaultValue={a.photo_url ?? ""} className="w-full rounded border px-3 py-2" />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Durum</span>
          <select name="status" defaultValue={status} className="w-full rounded border px-3 py-2">
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Pasif</option>
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Notlar</span>
          <textarea name="notes" rows={3} defaultValue={a.notes ?? ""} className="w-full rounded border px-3 py-2" />
        </label>

        <div className="flex justify-end gap-2">
          <Link  href={`/panel/club/${id}/athletes`} className="rounded border px-4 py-2 text-sm">Liste</Link >
          <button className="rounded bg-blue-600 px-4 py-2 text-sm text-white">Güncelle</button>
        </div>
      </form>

      <form action={deleteAthlete} className="flex">
        <input type="hidden" name="id" value={a.id} />
        <input type="hidden" name="club_id" value={id} />
        <button className="rounded border border-red-300 bg-white px-4 py-2 text-sm text-red-700 hover:bg-red-50">Sil</button>
      </form>
    </main>
  );
}
