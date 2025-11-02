import Link from "next/link";

import { getUserOrRedirect, assertSuperAdmin } from "@/lib/authz";


export const metadata = { title: "Kulüp Yönetimi - SuperAdmin" };

export default async function ClubsAdmin({
  searchParams,
}: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const ok = typeof sp?.ok === "string" ? sp.ok : undefined;
  const error = typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;

  const { supabase, user } = await getUserOrRedirect();
  await assertSuperAdmin(user.id);

  const { data, error: qerr } = await supabase
    .from("clubs").select("id,slug,name,city,status")
    .order("created_at", { ascending: false });

  if (qerr) return <div className="text-sm text-red-600">Hata: {qerr.message}</div>;

  return (
    <main className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Kulüpler</h1>
        <Link  href="/panel/klupler/new" className="rounded bg-blue-600 px-3 py-2 text-sm text-white">Yeni Kulüp</Link >
      </div>

      {ok && <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
        {ok === "created" ? "Kulüp oluşturuldu." : ok === "deleted" ? "Kulüp silindi." : "İşlem tamam."}
      </div>}
      {error && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <table className="w-full overflow-hidden rounded-xl border bg-white text-sm">
        <thead className="bg-gray-50 text-left text-xs">
          <tr><th className="p-3">Ad</th><th>Şehir</th><th>Durum</th><th className="p-3 text-right">İşlemler</th></tr>
        </thead>
        <tbody>
          {(data ?? []).map(c => (
            <tr key={c.id} className="border-t">
              <td className="p-3 font-medium">{c.name}</td>
              <td>{c.city ?? "-"}</td>
              <td>{c.status}</td>
              <td className="p-3 text-right">
                <a className="underline" href={`/panel/klupler/${c.id}`}>Düzenle</a>
              </td>
            </tr>
          ))}
          {!data?.length && <tr><td className="p-3 text-gray-500" colSpan={4}>Kayıt yok.</td></tr>}
        </tbody>
      </table>
    </main>
  );
}
