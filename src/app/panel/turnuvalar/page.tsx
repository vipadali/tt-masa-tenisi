// src/app/panel/turnuvalar/page.tsx
import { getUserOrRedirect } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Panel - Turnuva Admini" };

type Tournament = {
  id: string;
  name: string;
  slug: string | null;
  year: number | null;
  created_at: string;
};

type Announcement = {
  id: string;
  title: string | null;
  tournament_id: string;
  published_at: string | null;
  status: string | null;
};

function trStatus(s?: string | null) {
  switch ((s || "").toLowerCase()) {
    case "published":
    case "yayinda":
    case "yayında":
      return "Yayında";
    case "draft":
    case "taslak":
      return "Taslak";
    case "archived":
    case "arsiv":
    case "arşiv":
      return "Arşiv";
    default:
      return "—";
  }
}

export default async function TAHome() {
  const { user } = await getUserOrRedirect();
  const supabase = await createRSCClient();

  /* ---------------- SuperAdmin kontrolü ---------------- */
  let isSA = false;
  try {
    const { data: rpcData } = await supabase.rpc("is_super_admin");
    if (rpcData === true) {
      isSA = true;
    } else {
      const { data: roles } = await supabase
        .from("user_system_roles")
        .select("role_key")
        .eq("user_id", user.id)
        .limit(10);
      isSA = (roles ?? []).some((r) => (r.role_key ?? "").toLowerCase() === "superadmin");
    }
  } catch {
    // sessiz geç
  }

  /* ---------------- Kullanıcının admin olduğu turnuvalar ---------------- */
  let myIds: string[] = [];
  if (!isSA) {
    const { data: adminRows, error: admErr } = await supabase
      .from("user_tournament_roles")
      .select("tournament_id")
      .eq("user_id", user.id)
      .eq("role_key", "TournamentAdmin");

    if (admErr) {
      return (
        <main className="mx-auto max-w-7xl px-6 py-8">
          <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            Hata: {admErr.message}
          </div>
        </main>
      );
    }
    myIds = Array.from(new Set((adminRows ?? []).map((r: any) => r.tournament_id as string)));
  }

  /* ---------------- Turnuvalar + Son duyurular ---------------- */
  let myTours: Tournament[] = [];
  let lastAnns: Announcement[] = [];

  if (isSA) {
    // SuperAdmin → tüm turnuvalar
    const [{ data: tours }, { data: anns }] = await Promise.all([
      supabase
        .from("tournaments")
        .select("id,name,slug,year,created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("tournament_announcements")
        .select("id,title,tournament_id,published_at,status")
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(5),
    ]);
    myTours = (tours ?? []) as Tournament[];
    lastAnns = (anns ?? []) as Announcement[];
  } else if (myIds.length) {
    // Sadece admini olduğu turnuvalar
    const [{ data: tours }, { data: anns }] = await Promise.all([
      supabase
        .from("tournaments")
        .select("id,name,slug,year,created_at")
        .in("id", myIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("tournament_announcements")
        .select("id,title,tournament_id,published_at,status")
        .in("tournament_id", myIds)
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(5),
    ]);
    myTours = (tours ?? []) as Tournament[];
    lastAnns = (anns ?? []) as Announcement[];
  }

  const tCount = myTours.length;

  /* ---------------- Arayüz ---------------- */
  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      {/* Başlık */}
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Turnuva Admin Paneli</h1>
        <p className="mt-1 text-sm text-gray-500">
          {isSA
            ? "SuperAdmin olarak tüm turnuvaları yönetebilirsiniz."
            : "Yetkili olduğunuz turnuvaları yönetin ve kısayollardan modüllere ulaşın."}
        </p>
      </header>

      {/* Özet Kartlar */}
      <section className="grid grid-cols-3 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
        <StatBox label={isSA ? "Toplam Turnuva" : "Turnuvalarım"} value={tCount} />
        <StatBox label="Son Duyurular" value={lastAnns.length} />
        <StatBox label="Hesap" value={user.email ?? "—"} />
      </section>

      {/* Turnuvalar */}
      <section className="mt-6 rounded-2xl border bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-sm font-semibold text-gray-800">
          {isSA ? "Tüm Turnuvalar" : "Turnuvalarım"}
        </h3>

        {!myTours.length ? (
          <div className="text-sm text-gray-500">
            {isSA ? "Hiç turnuva kaydı bulunamadı." : "Henüz admini olduğunuz bir turnuva yok."}
          </div>
        ) : (
          <ul className="space-y-2">
            {myTours.map((x) => (
              <li
                key={x.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-gray-900">
                    {x.name}
                    {x.year ? ` (${x.year})` : ""}
                  </div>
                  <div className="mt-0.5 text-xs text-gray-500">
                    {new Date(x.created_at).toLocaleString("tr-TR")}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Chip href={`/panel/turnuvalar/turnuva/${x.id}`}>Özet</Chip>
                  <Chip href={`/panel/turnuvalar/turnuva/${x.id}/players`}>Katılımcılar</Chip>
                  <Chip href={`/panel/turnuvalar/turnuva/${x.id}/matches`}>Maçlar</Chip>
                  <Chip href={`/panel/turnuvalar/turnuva/${x.id}/rankings`}>Sıralama</Chip>
                  <Chip href={`/panel/turnuvalar/turnuva/${x.id}/announcements`}>Duyurular</Chip>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Son Duyurular */}
      <section className="mt-6 rounded-2xl border bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-sm font-semibold text-gray-800">Son Duyurular</h3>
        {!lastAnns.length ? (
          <div className="text-sm text-gray-500">Kayıt yok.</div>
        ) : (
          <ul className="space-y-2">
            {lastAnns.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              >
                <span className="truncate">
                  {a.title ?? "—"} · <span className="text-gray-500">{trStatus(a.status)}</span>
                </span>
                <a
                  className="text-red-700 hover:underline"
                  href={`/panel/turnuvalar/turnuva/${a.tournament_id}/announcements`}
                >
                  Aç
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Kısayollar */}
      <section className="mt-6 rounded-2xl border bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-gray-800">Kısayollar</h3>
        <div className="flex flex-wrap gap-2">
          <Chip href="/panel/turnuvalar">Turnuvalarım</Chip>
          {isSA && <Chip href="/panel/turnuvalar/new">+ Yeni Turnuva (SA)</Chip>}
        </div>
      </section>
    </main>
  );
}

/* ---------------- Yardımcı görsel bileşenler ---------------- */

function StatBox({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="absolute right-0 top-0 h-24 w-24 -translate-y-6 translate-x-6 rounded-full bg-gradient-to-br from-red-50 to-red-100 opacity-60" />
      <div className="relative">
        <div className="text-sm text-gray-500">{label}</div>
        <div className="mt-1 text-2xl font-semibold text-gray-900">{value}</div>
      </div>
    </div>
  );
}

function Chip({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex items-center rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 transition hover:-translate-y-0.5 hover:bg-gray-50"
    >
      {children}
    </a>
  );
}
