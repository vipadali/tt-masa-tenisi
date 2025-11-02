// src/app/panel/turnuvalar/turnuva/[id]/announcements/page.tsx
import { cookies } from "next/headers";

import { getUserOrRedirect, hasTournamentAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Turnuva Duyuruları" };

type Row = {
  id: string;
  title: string | null;
  status: string | null;
  published_at: string | null;
  created_at: string;
};

const trStatus = (s?: string | null) => {
  const v = (s || "").toLowerCase();
  if (v === "published") return "Yayında";
  if (v === "draft") return "Taslak";
  if (v === "archived") return "Arşiv";
  return "—";
};
const badgeStatus = (s?: string | null) => {
  const v = (s || "").toLowerCase();
  if (v === "published") return "bg-green-50 text-green-700 ring-1 ring-green-200";
  if (v === "draft") return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
  if (v === "archived") return "bg-gray-50 text-gray-700 ring-1 ring-gray-200";
  return "bg-gray-50 text-gray-700 ring-1 ring-gray-200";
};

export default async function TAList({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  const { user } = await getUserOrRedirect();
  const isAdmin = await hasTournamentAdmin(user.id, id);

  // flash mesaj (actions.ts httpOnly:false ile set ediyor)
  const flashCookie = (await cookies()).get("flash")?.value;
  let flash: { type: "success" | "error"; text: string } | null = null;
  try {
    if (flashCookie) flash = JSON.parse(flashCookie);
  } catch {}

  const supabase = await createRSCClient();
  const { data, error } = await supabase
    .from("tournament_announcements")
    .select("id,title,status,published_at,created_at")
    .eq("tournament_id", id)
    .order("published_at", { ascending: false });

  if (error) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-6">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Hata: {error.message}
        </div>
      </main>
    );
  }

  const rows = (data as Row[]) ?? [];

  return (
    <main className="mx-auto max-w-7xl px-6 py-6 space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Duyurular</h1>
          <p className="mt-1 text-sm text-gray-500">Duyuruları yönetin, yeni kayıt ekleyin.</p>
        </div>
        {isAdmin && (
          <a
            href={`/panel/turnuvalar/turnuva/${id}/announcements/new`}
            className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-red-700"
          >
            Yeni Duyuru
          </a>
        )}
      </header>

      {/* Flash */}
      {flash && (
        <div
          className={`rounded-lg border px-3 py-2 text-sm ${
            flash.type === "success"
              ? "border-green-300 bg-green-50 text-green-700"
              : "border-rose-300 bg-rose-50 text-rose-700"
          }`}
        >
          {flash.text}
        </div>
      )}

      <section className="rounded-2xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b bg-gray-50/80 text-xs text-gray-500 backdrop-blur">
              <tr>
                <th className="px-3 py-2">Başlık</th>
                <th className="px-3 py-2">Durum</th>
                <th className="px-3 py-2">Yayın</th>
                <th className="px-3 py-2">Oluşturma</th>
                {isAdmin && <th className="w-28 px-3 py-2 text-right">İşlem</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr
                  key={r.id}
                  className={`border-b last:border-0 transition ${i % 2 ? "bg-gray-50/30" : "bg-white"} hover:bg-gray-50`}
                >
                  <td className="px-3 py-2 font-medium text-gray-900">{r.title ?? "—"}</td>
                  <td className="px-3 py-2">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${badgeStatus(r.status)}`}>
                      {trStatus(r.status)}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-700">
                    {r.published_at ? new Date(r.published_at).toLocaleString("tr-TR") : "—"}
                  </td>
                  <td className="px-3 py-2 text-gray-700">{new Date(r.created_at).toLocaleString("tr-TR")}</td>
                  {isAdmin && (
                    <td className="px-3 py-2">
                      <div className="flex justify-end">
                        <a
                          href={`/panel/turnuvalar/turnuva/${id}/announcements/${r.id}/edit`}
                          className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                        >
                          Düzenle
                        </a>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td className="px-3 py-8 text-center text-gray-500" colSpan={5}>
                    Kayıt yok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
