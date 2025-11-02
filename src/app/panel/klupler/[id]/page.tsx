import Link from "next/link";

import { updateClub, deleteClub } from "../actions";

import { getUserOrRedirect, assertSuperAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";



export const metadata = { title: "Kulüp Düzenle - SuperAdmin" };

export default async function EditClubPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const ok = typeof sp?.ok === "string" ? sp.ok : undefined;
  const error = typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;

  const { user } = await getUserOrRedirect();
  await assertSuperAdmin(user.id);

  const supabase = await createRSCClient();
  const { data: club, error: qerr } = await supabase
    .from("clubs")
    .select("id,name,slug,city,district,phone,email,address,logo_url,cover_url,status")
    .eq("id", id).maybeSingle();

  if (qerr) return <div className="text-sm text-red-600">Hata: {qerr.message}</div>;
  if (!club) return <div className="text-sm text-gray-600">Kayıt bulunamadı.</div>;

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Kulüp Düzenle</h1>

      {ok && <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
        {ok === "updated" ? "Güncellendi." : "İşlem tamam."}
      </div>}
      {error && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {/* UPDATE FORM */}
      <form action={updateClub} className="space-y-4 rounded-xl border bg-white p-5">
        <input type="hidden" name="id" defaultValue={club.id} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm"><span className="mb-1 block font-medium">Ad *</span>
            <input name="name" defaultValue={club.name ?? ""} required className="w-full rounded border px-3 py-2" /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">Slug (boşsa otomatik)</span>
            <input name="slug" defaultValue={club.slug ?? ""} className="w-full rounded border px-3 py-2 lowercase" /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">Şehir</span>
            <input name="city" defaultValue={club.city ?? ""} className="w-full rounded border px-3 py-2" /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">İlçe</span>
            <input name="district" defaultValue={club.district ?? ""} className="w-full rounded border px-3 py-2" /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">Telefon</span>
            <input name="phone" defaultValue={club.phone ?? ""} className="w-full rounded border px-3 py-2" /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">E-posta</span>
            <input name="email" type="email" defaultValue={club.email ?? ""} className="w-full rounded border px-3 py-2" /></label>
        </div>
        <label className="block text-sm"><span className="mb-1 block font-medium">Adres</span>
          <textarea name="address" rows={3} defaultValue={club.address ?? ""} className="w-full rounded border px-3 py-2" /></label>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm"><span className="mb-1 block font-medium">Logo URL</span>
            <input name="logo_url" defaultValue={club.logo_url ?? ""} className="w-full rounded border px-3 py-2" /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">Kapak URL</span>
            <input name="cover_url" defaultValue={club.cover_url ?? ""} className="w-full rounded border px-3 py-2" /></label>
        </div>
        <label className="block text-sm"><span className="mb-1 block font-medium">Durum *</span>
          <select name="status" defaultValue={club.status ?? "ACTIVE"} className="w-full rounded border px-3 py-2">
            <option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option>
          </select></label>

        <div className="flex justify-end gap-2">
          <Link href="/panel/klupler" className="rounded border px-4 py-2 text-sm">Listeye dön</Link >
          <button className="rounded bg-blue-600 px-4 py-2 text-sm text-white">Güncelle</button>
        </div>
      </form>

      {/* DELETE FORM — ayrı */}
      <form action={deleteClub} className="flex">
        <input type="hidden" name="id" value={club.id} />
        <button className="rounded border border-red-300 bg-white px-4 py-2 text-sm text-red-700 hover:bg-red-50">
          Sil
        </button>
      </form>
    </main>
  );
}
