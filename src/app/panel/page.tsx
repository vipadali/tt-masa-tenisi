// src/app/panel/page.tsx
import { getUserOrRedirect, assertSuperAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Panel - SuperAdmin" };

type Club = { id: string; name: string; slug: string | null; created_at: string };
type Tournament = { id: string; name: string; slug: string | null; year: number | null; created_at: string };
type Announcement = { id: string; title: string; club_id: string; published_at: string | null; status: string | null };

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

export default async function PanelHome() {
  const { user } = await getUserOrRedirect();
  await assertSuperAdmin(user.id);

  const supabase = await createRSCClient();

  const [
    clubsRes,
    toursRes,
    usersRes,
    lastClubsRes,
    lastToursRes,
    lastAnnsRes,
  ] = await Promise.all([
    // SAYIMLAR
    supabase.from("clubs").select("*", { count: "exact", head: true }),
    supabase.from("tournaments").select("*", { count: "exact", head: true }),
    supabase.from("auth.users").select("*", { count: "exact", head: true }),

    // SON KAYITLAR
    supabase
      .from("clubs")
      .select("id,name,slug,created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("tournaments")
      .select("id,name,slug,year,created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("club_announcements")
      .select("id,title,club_id,published_at,status")
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(5),
  ]);

  const c = clubsRes.count ?? 0;
  const t = toursRes.count ?? 0;
  const u = usersRes.count ?? 0;

  const lastClubs = (lastClubsRes.data ?? []) as Club[];
  const lastTours = (lastToursRes.data ?? []) as Tournament[];
  const lastAnns = (lastAnnsRes.data ?? []) as Announcement[];

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      {/* Başlık */}
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">SuperAdmin Panel</h1>
        <p className="mt-1 text-sm text-gray-500">
          Platform genel görünümü ve hızlı erişim.
        </p>
      </header>

      {/* Özet Kartlar */}
      <section className="grid grid-cols-3 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
        <StatBox label="Toplam Kulüp" value={c} />
        <StatBox label="Toplam Turnuva" value={t} />
        <StatBox label="Toplam Kullanıcı" value={u} />
      </section>

      {/* Son Aktiviteler */}
      <section className="mt-6 grid grid-cols-3 gap-4 max-xl:grid-cols-2 max-md:grid-cols-1">
        <ListCard title="Son Kulüpler" empty="Kayıt yok.">
          {lastClubs.map((x) => (
            <ListRow key={x.id}>
              <span className="truncate">{x.name}</span>
              <a className="text-red-700 hover:underline" href={`/panel/club/${x.id}`}>
                Düzenle
              </a>
            </ListRow>
          ))}
        </ListCard>

        <ListCard title="Son Turnuvalar" empty="Kayıt yok.">
          {lastTours.map((x) => (
            <ListRow key={x.id}>
              <span className="truncate">
                {x.name}
                {x.year ? ` (${x.year})` : ""}
              </span>
              <a className="text-red-700 hover:underline" href={`/panel/tournament/${x.id}`}>
                Düzenle
              </a>
            </ListRow>
          ))}
        </ListCard>

        <ListCard title="Son Duyurular" empty="Kayıt yok.">
          {lastAnns.map((x) => (
            <ListRow key={x.id}>
              <span className="truncate">
                {x.title} · <span className="text-gray-500">{trStatus(x.status)}</span>
              </span>
              <a
                className="text-red-700 hover:underline"
                href={`/panel/club/${x.club_id}/announcements/${x.id}`}
              >
                Düzenle
              </a>
            </ListRow>
          ))}
        </ListCard>
      </section>

      {/* Kısayollar */}
      <section className="mt-6 rounded-2xl border bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-gray-800">Kısayollar</h3>
        <div className="flex flex-wrap gap-2">
          <Chip href="/panel/kulupler">Kulüpler</Chip>
          <Chip href="/panel/turnuvalar">Turnuvalar</Chip>
          <Chip href="/panel/roles">Kullanıcı Roller</Chip>
          <Chip href="/panel/kulup-basvurulari">Kulüp Başvuruları</Chip>
        </div>
      </section>
    </main>
  );
}

/* ---------------- Görsel yardımcı bileşenler (aynı dosyada) ---------------- */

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

function ListCard({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode;
}) {
  const hasItems = Array.isArray(children) ? (children as any[]).length > 0 : !!children;
  return (
    <div className="rounded-2xl border bg-white p-5 shadow-sm">
      <h3 className="mb-4 text-sm font-semibold text-gray-800">{title}</h3>
      {hasItems ? (
        <ul className="space-y-2">{children}</ul>
      ) : (
        <div className="text-sm text-gray-500">{empty}</div>
      )}
    </div>
  );
}

function ListRow({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm">
      {children}
    </li>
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
