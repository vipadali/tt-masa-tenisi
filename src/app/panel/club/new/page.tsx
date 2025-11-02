// src/app/panel/club/new/page.tsx
import Link from "next/link";
import { redirect } from "next/navigation";

import { getUserOrRedirect, assertSuperAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Yeni Kulüp" };

// Basit TR slugify
function slugifyTR(input: string) {
  const map: Record<string, string> = {
    "ç": "c", "Ç": "c",
    "ğ": "g", "Ğ": "g",
    "ı": "i", "I": "i", "İ": "i",
    "ö": "o", "Ö": "o",
    "ş": "s", "Ş": "s",
    "ü": "u", "Ü": "u",
  };
  const replaced = Array.from(input).map(ch => map[ch] ?? ch).join("");
  return replaced
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

export default async function ClubNewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user } = await getUserOrRedirect();
  await assertSuperAdmin(user.id); // Yalnız SuperAdmin erişir

  const sp = await searchParams;
  const err = typeof sp.err === "string" ? sp.err : undefined;

  // Server Action: kulüp oluştur
  async function createClub(formData: FormData) {
    "use server";

    const name = String(formData.get("name") || "").trim();
    if (!name) redirect(`/panel/club/new?err=NAME_REQUIRED`);

    const city = String(formData.get("city") || "").trim() || null;
    const district = String(formData.get("district") || "").trim() || null;
    const phone = String(formData.get("phone") || "").trim() || null;
    const email = String(formData.get("email") || "").trim() || null;
    const address = String(formData.get("address") || "").trim() || null;
    const logo_url = String(formData.get("logo_url") || "").trim() || null;
    const cover_url = String(formData.get("cover_url") || "").trim() || null;

    const supabase = await createRSCClient();

    // unique slug üret (lowercase zorunlu)
    const base = slugifyTR(name) || "kulup";
    let slug = base;
    let suffix = 2;

    while (true) {
      const { data: exist } = await supabase
        .from("clubs")
        .select("id")
        .eq("slug", slug)
        .maybeSingle();
      if (!exist) break;
      slug = `${base}-${suffix++}`;
    }

    const insertPayload = {
      name,
      slug,
      city,
      district,
      phone,
      email,
      address,
      logo_url,
      cover_url,
      // status: DB default 'ACTIVE'
      // created_at/updated_at: default/trigger
    };

    const { data, error } = await supabase
      .from("clubs")
      .insert(insertPayload)
      .select("id, slug")
      .maybeSingle();

    if (error) {
      redirect(`/panel/club/new?err=${encodeURIComponent(error.message)}`);
    }

    redirect(`/panel/club/${data?.id}`); // rotana göre slug da yapabiliriz
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-6 space-y-4">
      <header>
        <h1 className="text-xl font-semibold text-gray-900">Yeni Kulüp</h1>
        <p className="mt-1 text-sm text-gray-500">
          Kulüp adı zorunludur. Diğer alanlar opsiyoneldir. Slug otomatik üretilecektir.
        </p>
      </header>

      {err && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {err === "NAME_REQUIRED" ? "Kulüp adı zorunludur." : decodeURIComponent(err)}
        </div>
      )}

      <form action={createClub} className="rounded-2xl border bg-white p-5 shadow-sm space-y-3 text-sm">
        <label className="grid gap-1">
          <span className="text-xs text-gray-600">Kulüp Adı *</span>
          <input
            name="name"
            required
            className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
            placeholder="Örn. Ankara MTK"
          />
        </label>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Şehir</span>
            <input name="city" className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500" />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">İlçe</span>
            <input name="district" className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500" />
          </label>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Telefon</span>
            <input name="phone" className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500" />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">E-posta</span>
            <input type="email" name="email" className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500" />
          </label>
        </div>

        <label className="grid gap-1">
          <span className="text-xs text-gray-600">Adres</span>
          <textarea name="address" rows={3} className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500" />
        </label>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Logo URL</span>
            <input name="logo_url" className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500" />
          </label>
          <label className="grid gap-1">
            <span className="text-xs text-gray-600">Kapak (Cover) URL</span>
            <input name="cover_url" className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500" />
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <Link  href="/panel" className="rounded-lg border border-gray-300 px-3 py-2 text-gray-800 transition hover:bg-gray-50">
            İptal
          </Link >
          <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
            Kaydet
          </button>
        </div>
      </form>
    </main>
  );
}
