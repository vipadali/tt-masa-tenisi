import Link from "next/link";

import { getUserOrRedirect } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";


export const metadata = { title: "Turnuvalarım" };

export default async function MyTournamentsPage() {
  const { user } = await getUserOrRedirect();
  const supabase = await createRSCClient();

  // Bu kullanıcı TournamentAdmin olduğu turnuvalar
  const { data: rows, error } = await supabase
    .from("user_tournament_roles")
    .select("tournament_id, tournaments(name, city, starts_at, ends_at, status)")
    .eq("user_id", user.id)
    .eq("role_key", "TournamentAdmin")
    .order("tournament_id");

  if (error) {
    return <div className="mx-auto max-w-5xl p-6 text-sm text-red-600">Hata: {error.message}</div>;
  }

  const items =
    rows?.map((r: any) => ({
      id: r.tournament_id,
      name: r.tournaments?.name,
      city: r.tournaments?.city,
      status: r.tournaments?.status,
      starts_at: r.tournaments?.starts_at,
      ends_at: r.tournaments?.ends_at,
    })) ?? [];

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Turnuvalarım</h1>
        <Link  href="/panel/tournament/new" className="rounded bg-blue-600 px-3 py-2 text-sm text-white">+ Yeni Turnuva</Link >
      </div>

      {!items.length ? (
        <div className="rounded-2xl border bg-white p-6 text-sm text-gray-600">Yetkili olduğunuz turnuva bulunamadı.</div>
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {items.map((t) => (
            <a key={t.id} href={`/panel/tournament/${t.id}`} className="rounded-2xl border bg-white p-5 hover:bg-gray-50">
              <div className="text-lg font-semibold">{t.name}</div>
              <div className="mt-1 text-sm text-gray-600">{t.city ?? "—"}</div>
              <div className="mt-1 text-xs text-gray-500">
                {t.starts_at ? new Date(t.starts_at).toLocaleDateString("tr-TR") : "—"} –{" "}
                {t.ends_at ? new Date(t.ends_at).toLocaleDateString("tr-TR") : "—"}
              </div>
              <div className="mt-2 inline-block rounded border px-2 py-0.5 text-xs">{t.status}</div>
            </a>
          ))}
        </section>
      )}
    </main>
  );
}
