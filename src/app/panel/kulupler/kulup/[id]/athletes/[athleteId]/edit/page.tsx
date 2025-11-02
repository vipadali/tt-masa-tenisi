// src/app/panel/kulupler/kulup/[id]/athletes/[athleteId]/edit/page.tsx
import { updateAthlete, deleteAthlete } from "../../actions";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Sporcu Düzenle" };

/* ---------- DB -> Form normalizasyonları ---------- */
function normGenderToCanonical(g?: string | null): "" | "MALE" | "FEMALE" {
  const raw = (g ?? "").toString().trim();
  if (!raw) return "";
  const t = raw.toLowerCase().replace(/\s+/g, "").replace(/ı/g, "i"); // kadın -> kadin
  if (t === "m" || t === "male" || t.startsWith("erkek")) return "MALE";
  if (t === "f" || t === "female" || t.startsWith("kadin") || t.startsWith("kadın")) return "FEMALE";
  return ""; // bilinmeyen
}
function normStatusToCanonical(s?: string | null): "ACTIVE" | "INACTIVE" {
  const t = (s ?? "").toString().trim().toLowerCase();
  if (t === "inactive" || t.startsWith("pas")) return "INACTIVE";
  return "ACTIVE";
}

export default async function EditAthletePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; athleteId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id: clubId, athleteId } = await params;
  const sp = await searchParams;
  const ok = typeof sp.ok === "string" ? sp.ok : "";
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

  const supabase = await createRSCClient();
  const { data: a, error: qerr } = await supabase
    .from("club_athletes")
    .select(
      "id,full_name,gender,category,birth_year,license_no,rating,status,photo_url,notes,created_at,updated_at",
    )
    .eq("id", athleteId)
    .eq("club_id", clubId)
    .maybeSingle();

  if (qerr) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-8">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          Hata: {qerr.message}
        </div>
      </main>
    );
  }
  if (!a) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-8">
        <div className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-700">
          Kayıt bulunamadı.
        </div>
      </main>
    );
  }

  // Canonical + ham değer (fallback için)
  const genderCanonical = normGenderToCanonical(a.gender);
  const genderRaw = (a.gender ?? "").toString().trim();
  const statusCanonical = normStatusToCanonical(a.status);

  return (
    <main className="mx-auto max-w-3xl px-6 py-8 space-y-4">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold text-gray-900">Sporcu Düzenle</h1>
        <p className="text-xs text-gray-500">
          ID: <span className="font-mono">{a.id}</span>
        </p>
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

      <form action={updateAthlete} className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm text-sm">
        <input type="hidden" name="id" defaultValue={a.id} />
        <input type="hidden" name="club_id" defaultValue={clubId} />

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">Ad Soyad *</span>
          <input
            name="full_name"
            defaultValue={a.full_name ?? ""}
            required
            className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
          />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Cinsiyet</span>
            <select
              name="gender"
              // Eğer canonical boşsa (eşleşmediyse), ham değeri defaultValue yapalım ki seçili gözüksün
              defaultValue={genderCanonical || genderRaw || ""}
              className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
            >
              {/* Fallback: ham değer option'ı (normalize edilemeyen eski/veri) */}
              {genderCanonical === "" && genderRaw && (
                <option value={genderRaw}>{genderRaw}</option>
              )}

              {/* Canonical seçenekler */}
              <option value="">Seçiniz</option>
              <option value="MALE">Erkek</option>
              <option value="FEMALE">Kadın</option>
            </select>
          </label>

          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Kategori</span>
            <input
              name="category"
              defaultValue={a.category ?? ""}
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
              defaultValue={a.birth_year ?? ""}
              className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Lisans No</span>
            <input
              name="license_no"
              defaultValue={a.license_no ?? ""}
              className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Rating</span>
            <input
              name="rating"
              type="number"
              defaultValue={a.rating ?? 0}
              className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
            />
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Durum</span>
            <select
              name="status"
              defaultValue={statusCanonical}
              className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
            >
              <option value="ACTIVE">Aktif</option>
              <option value="INACTIVE">Pasif</option>
            </select>
          </label>

          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Fotoğraf URL</span>
            <input
              name="photo_url"
              defaultValue={a.photo_url ?? ""}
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
            defaultValue={a.notes ?? ""}
            className="rounded-lg border border-gray-300 px-3 py-2 focus:border-red-500"
          />
        </label>

        <div className="flex justify-end gap-2">
          <a
            href={`/panel/kulupler/kulup/${clubId}/athletes`}
            className="rounded-lg border border-gray-300 px-3 py-2 font-medium text-gray-800 transition hover:bg-gray-50"
          >
            Liste
          </a>
          <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
            Güncelle
          </button>
        </div>
      </form>

      <form action={deleteAthlete} className="flex">
        <input type="hidden" name="id" value={a.id} />
        <input type="hidden" name="club_id" value={clubId} />
        <button className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50">
          Sil
        </button>
      </form>
    </main>
  );
}
