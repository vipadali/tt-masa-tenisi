// src/app/panel/kulupler/page.tsx
import { getUserOrRedirect } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Panel - Kulüp Admini" };

type Club = {
  id: string;
  name: string;
  short_name: string | null;
  slug: string | null;
  created_at: string;
};

type ClubAnnouncement = {
  id: string;
  title: string | null;
  club_id: string;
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

export default async function ClubsHome() {
  const { user } = await getUserOrRedirect();
  const supabase = await createRSCClient();

  /* ---------------- SuperAdmin kontrolü ---------------- */
  let isSA = false;
  try {
    const { data: rpcData } = await supabase.rpc("is_super_admin");
    if (rpcData === true) isSA = true;
    else {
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

  /* ---------------- Kullanıcının admin olduğu kulüpler ---------------- */
  let myIds: string[] = [];

  if (!isSA) {
    const { data: adminRows } = await supabase
      .from("user_club_roles")
      .select("club_id")
      .eq("user_id", user.id)
      .eq("role_key", "ClubAdmin");
    myIds = Array.from(new Set((adminRows ?? []).map((r: any) => r.club_id)));
  }

  /* ---------------- Kulüpler + Duyurular ---------------- */
  let myClubs: Club[] = [];
  let lastAnns: ClubAnnouncement[] = [];

  if (isSA) {
    // SuperAdmin → tüm kulüpler
    const [{ data: clubs }, { data: anns }] = await Promise.all([
      supabase
        .from("clubs")
        .select("id,name,short_name,slug,created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("club_announcements")
        .select("id,title,club_id,published_at,status")
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(5),
    ]);
    myClubs = (clubs ?? []) as Club[];
    lastAnns = (anns ?? []) as ClubAnnouncement[];
  } else if (myIds.length > 0) {
    // Normal kulüp admini
    const [{ data: clubs }, { data: anns }] = await Promise.all([
      supabase
        .from("clubs")
        .select("id,name,short_name,slug,created_at")
        .in("id", myIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("club_announcements")
        .select("id,title,club_id,published_at,status")
        .in("club_id", myIds)
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(5),
    ]);
    myClubs = (clubs ?? []) as Club[];
    lastAnns = (anns ?? []) as ClubAnnouncement[];
  }

  const cCount = myClubs.length;

  /* ---------------- Arayüz ---------------- */
  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Kulüp Admin Paneli</h1>
        <p className="mt-1 text-sm text-gray-500">
          {isSA
            ? "SuperAdmin olarak tüm kulüpleri yönetebilirsiniz."
            : "Yetkili olduğunuz kulüpleri yönetin ve kısayollardan modüllere ulaşın."}
        </p>
      </header>

      <section className="grid grid-cols-3 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
        <StatBox label={isSA ? "Toplam Kulüp" : "Kulüplerim"} value={cCount} />
        <StatBox label="Son Duyurular" value={lastAnns.length} />
        <StatBox label="Hesap" value={user.email ?? "—"} />
      </section>

      <section className="mt-6 rounded-2xl border bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-sm font-semibold text-gray-800">
          {isSA ? "Tüm Kulüpler" : "Kulüplerim"}
        </h3>

        {!myClubs.length ? (
          <div className="text-sm text-gray-500">
            {isSA ? "Hiç kulüp kaydı bulunamadı." : "Henüz admini olduğunuz bir kulüp yok."}
          </div>
        ) : (
          <ul className="space-y-2">
            {myClubs.map((x) => (
              <li
                key={x.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-gray-900">
                    {x.name}
                    {x.short_name ? ` (${x.short_name})` : ""}
                  </div>
                  <div className="mt-0.5 text-xs text-gray-500">
                    {new Date(x.created_at).toLocaleString("tr-TR")}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Chip href={`/panel/kulupler/kulup/${x.id}`}>Özet</Chip>
                  <Chip href={`/panel/kulupler/kulup/${x.id}/members`}>Üyeler</Chip>
                  <Chip href={`/panel/kulupler/kulup/${x.id}/coaches`}>Antrenörler</Chip>
                  <Chip href={`/panel/kulupler/kulup/${x.id}/facilities`}>Tesisler</Chip>
                  <Chip href={`/panel/kulupler/kulup/${x.id}/announcements`}>Duyurular</Chip>
                  <Chip href={`/panel/kulupler/kulup/${x.id}/settings`}>Ayarlar</Chip>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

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
                  href={`/panel/kulupler/kulup/${a.club_id}/announcements`}
                >
                  Aç
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 rounded-2xl border bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-gray-800">Kısayollar</h3>
        <div className="flex flex-wrap gap-2">
          <Chip href="/panel/kulupler">Kulüplerim</Chip>
          {isSA && <Chip href="/panel/kulupler/new">+ Yeni Kulüp (SA)</Chip>}
        </div>
      </section>
    </main>
  );
}

/* ---------------- Görsel Bileşenler ---------------- */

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
