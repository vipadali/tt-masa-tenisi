//src/app/panel/kulupler/kulup/[id]/coaches/[coachId]/page.tsx
import Link from "next/link";

import { updateCoach, deleteCoach } from "../actions";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Antrenör Düzenle - ClubAdmin" };

/* ---------- DB -> Form normalizasyonları ---------- */
function normGenderToCanonical(g?: string | null): "" | "MALE" | "FEMALE" {
  const raw = (g ?? "").toString().trim();
  if (!raw) return "";
  const t = raw.toLowerCase().replace(/\s+/g, "").replace(/ı/g, "i"); // kadın -> kadin
  if (t === "m" || t === "male" || t.startsWith("erkek")) return "MALE";
  if (t === "f" || t === "female" || t.startsWith("kadin") || t.startsWith("kadın")) return "FEMALE";
  return ""; // bilinmeyen
}
function normStatusToCanonical(s?: string | null): "ACTIVE" | "INACTIVE" | "" {
  const t = (s ?? "").toString().trim().toLowerCase();
  if (!t) return "";
  if (t.startsWith("inac") || t.startsWith("pasif")) return "INACTIVE";
  if (t.startsWith("act") || t === "aktif") return "ACTIVE";
  return ""; // bilinmeyen/özel durumlar (örn. LEFT) için fallback
}

export default async function EditCoachPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; coachId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id, coachId } = await params;
  const sp = await searchParams;
  const ok = typeof sp?.ok === "string" ? sp.ok : undefined;
  const error = typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;

  const { user } = await getUserOrRedirect();
  if (!(await hasClubAdmin(user.id, id))) {
    return <div className="mx-auto max-w-2xl rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">Erişim yok.</div>;
  }

  const supabase = await createRSCClient();
  const { data: c, error: qerr } = await supabase
    .from("club_coaches")
    .select("*")
    .eq("id", coachId)
    .eq("club_id", id)
    .maybeSingle();

  if (qerr) {
    return <div className="mx-auto max-w-2xl rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">Hata: {qerr.message}</div>;
  }
  if (!c) {
    return <div className="mx-auto max-w-2xl rounded-md border bg-white px-3 py-2 text-sm text-gray-700">Kayıt bulunamadı.</div>;
  }

  // Canonical + ham değer (fallback için)
  const genderCanonical = normGenderToCanonical(c.gender);
  const genderRaw = (c.gender ?? "").toString().trim();
  const statusCanonical = normStatusToCanonical(c.status);
  const statusRaw = (c.status ?? "").toString().trim();

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Antrenör Düzenle</h1>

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

      <form action={updateCoach} className="space-y-4 rounded-xl border bg-white p-5">
        <input type="hidden" name="id" defaultValue={c.id} />
        <input type="hidden" name="club_id" defaultValue={id} />

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Ad Soyad *</span>
          <input
            name="full_name"
            defaultValue={c.full_name ?? ""}
            required
            className="w-full rounded border px-3 py-2"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Cinsiyet</span>
            <select
              name="gender"
              // canonical eşleşmediyse ham değeri seçenek olarak göster
              defaultValue={genderCanonical || genderRaw || ""}
              className="w-full rounded border px-3 py-2"
            >
              {genderCanonical === "" && genderRaw && <option value={genderRaw}>{genderRaw}</option>}
              <option value="">Seçiniz</option>
              <option value="MALE">Erkek</option>
              <option value="FEMALE">Kadın</option>
            </select>
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Lisans Seviyesi</span>
            <input name="license_level" defaultValue={c.license_level ?? ""} className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Doğum Yılı</span>
            <input name="birth_year" type="number" defaultValue={c.birth_year ?? ""} className="w-full rounded border px-3 py-2" />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Tecrübe (yıl)</span>
            <input name="experience_years" type="number" defaultValue={c.experience_years ?? ""} className="w-full rounded border px-3 py-2" />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Telefon</span>
            <input name="phone" defaultValue={c.phone ?? ""} className="w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">E-posta</span>
            <input name="email" type="email" defaultValue={c.email ?? ""} className="w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Lisans No</span>
            <input name="license_no" defaultValue={c.license_no ?? ""} className="w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Fotoğraf URL</span>
            <input name="photo_url" defaultValue={c.photo_url ?? ""} className="w-full rounded border px-3 py-2" />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Durum</span>
          <select
            name="status"
            defaultValue={statusCanonical || statusRaw || "ACTIVE"}
            className="w-full rounded border px-3 py-2"
          >
            {/* canonical eşleşmezse (örn. LEFT), ham değeri seçenek olarak göster */}
            {statusCanonical === "" && statusRaw && <option value={statusRaw}>{statusRaw}</option>}
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Pasif</option>
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Notlar</span>
          <textarea name="notes" rows={3} defaultValue={c.notes ?? ""} className="w-full rounded border px-3 py-2" />
        </label>

        <div className="flex justify-end gap-2">
          <Link  href={`/panel/kulupler/kulup/${id}/coaches`} className="rounded border px-4 py-2 text-sm">
            Liste
          </Link >
          <button className="rounded bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700">
            Güncelle
          </button>
        </div>
      </form>

      <form action={deleteCoach} className="flex">
        <input type="hidden" name="id" value={c.id} />
        <input type="hidden" name="club_id" value={id} />
        <button className="rounded border border-red-300 bg-white px-4 py-2 text-sm text-red-700 hover:bg-red-50">
          Sil
        </button>
      </form>
    </main>
  );
}
