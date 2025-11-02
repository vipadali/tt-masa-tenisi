// src/app/panel/turnuvalar/turnuva/page.tsx
import Link from "next/link";

import { getUserOrRedirect } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";


export const metadata = { title: "Turnuvalarım | Panel" };

export default async function MyTournamentsPage() {
  const { user } = await getUserOrRedirect();
  const supabase = await createRSCClient();

  // Kullanıcının admin olduğu turnuvalar
  const { data: rows, error } = await supabase
    .from("user_tournament_roles")
    .select(
      "tournament_id, tournaments(name, city, starts_at, ends_at, status)"
    )
    .eq("user_id", user.id)
    .eq("role_key", "TournamentAdmin")
    .order("tournament_id");

  if (error) {
    return (
      <div className="mx-auto max-w-5xl p-6 text-sm text-red-600">
        Hata: {error.message}
      </div>
    );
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

  const fmtDate = (d?: string | null) =>
    d ? new Date(d).toLocaleDateString("tr-TR") : "—";

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
      {/* Başlık ve Yeni Turnuva */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Turnuvalarım</h1>
        <Link 
          href="/panel/turnuvalar/turnuva/yeni"
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition"
        >
          + Yeni Turnuva
        </Link >
      </div>

      {/* Liste */}
      {!items.length ? (
        <div className="rounded-2xl border bg-white p-6 text-sm text-gray-600">
          Yetkili olduğunuz turnuva bulunamadı.
        </div>
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {items.map((t) => (
            <a
              key={t.id}
              href={`/panel/turnuvalar/turnuva/${t.id}`}
              className="group rounded-2xl ring-1 ring-gray-200 bg-white p-5 hover:shadow-md hover:ring-gray-300 transition"
            >
              <div className="text-lg font-semibold text-gray-900 group-hover:text-red-700 transition">
                {t.name}
              </div>
              <div className="mt-1 text-sm text-gray-600">{t.city ?? "—"}</div>
              <div className="mt-1 text-xs text-gray-500">
                {fmtDate(t.starts_at)} – {fmtDate(t.ends_at)}
              </div>
              <div
                className={`mt-2 inline-block rounded-full border px-2 py-0.5 text-xs ${
                  t.status === "published"
                    ? "border-green-300 bg-green-50 text-green-700"
                    : t.status === "draft"
                    ? "border-yellow-300 bg-yellow-50 text-yellow-700"
                    : "border-gray-300 bg-gray-50 text-gray-700"
                }`}
              >
                {t.status ?? "—"}
              </div>
            </a>
          ))}
        </section>
      )}
    </main>
  );
}
