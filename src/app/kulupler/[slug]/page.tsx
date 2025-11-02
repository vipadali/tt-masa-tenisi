// src/app/kulupler/[slug]/page.tsx
import Link from "next/link";
import { notFound } from "next/navigation";

import ImageShim from "@/components/ui/ImageShim";
import { Cover, LogoBox, Avatar, Poster } from "@/components/ui/Media";
import { createRSCClient } from "@/lib/supabase/server";

/* ───────────── Yardımcılar ───────────── */

function fmtDate(d?: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function chip(txt: string) {
  return (
    <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200 text-xs">
      {txt}
    </span>
  );
}

function Tab({
  href,
  active,
  children,
}: {
  href: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={[
        "px-3 py-1.5 rounded-full text-sm whitespace-nowrap",
        active ? "bg-red-600 text-white" : "bg-white border text-gray-800 hover:bg-gray-50",
      ].join(" ")}
    >
      {children}
    </Link>
  );
}

/** Kulüp panel düğmesini gösterebilir mi? (SuperAdmin veya ClubAdmin) */
async function userCanManageClub(supabase: any, clubId: string) {
  const { data: u } = await supabase.auth.getUser();
  const user = u?.user;
  if (!user) return false;

  try {
    const { data: rpc } = await supabase.rpc("is_super_admin");
    if (rpc === true) return true;
  } catch {
    /* ignore */
  }
  const { data: sysRoles } = await supabase
    .from("user_system_roles")
    .select("role_key")
    .eq("user_id", user.id)
    .limit(20);
  if ((sysRoles ?? []).some((r: any) => (r.role_key ?? "").toLowerCase() === "superadmin")) {
    return true;
  }

  const { data: clubRole } = await supabase
    .from("user_club_roles")
    .select("role_key")
    .eq("user_id", user.id)
    .eq("club_id", clubId)
    .limit(1)
    .maybeSingle();
  if ((clubRole?.role_key ?? "").toLowerCase() === "clubadmin") return true;

  return false;
}

/* ───────────── Tipler ───────────── */
type Club = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  district: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  logo_url: string | null;
  cover_url: string | null;
  about: string | null;
  achievements: string | null;
};

type Athlete = {
  id: string;
  full_name: string;
  gender: string | null;
  category: string | null;
  birth_year: number | null;
  rating: number | null;
  status: string | null;
  photo_url: string | null;
};

type Coach = {
  id: string;
  full_name: string;
  gender: string | null;
  license_level: string | null;
  birth_year: number | null;
  phone: string | null;
  email: string | null;
  license_no: string | null;
  experience_years: number | null;
  status: string | null;
  photo_url: string | null;
};

type ClubAnnouncement = {
  id: string;
  slug: string | null;
  title: string;
  summary: string | null;
  image_url: string | null;
  published_at: string | null;
  status: string | null;
};

/* ───────────── Metadata ───────────── */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const p = await params;
  return { title: `${decodeURIComponent(p.slug)} · Kulüp` };
}

/* ───────────── Sayfa ───────────── */
export default async function ClubPublicPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    tab?: string;

    // Sporcular
    q?: string;
    category?: string;
    gender?: string;
    status?: string;

    // Antrenörler
    cq?: string;
    level?: string;
    cstatus?: string;

    // Duyurular
    aq?: string;
    astatus?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  const p = await params;
  const sp = await searchParams;

  const tab = (sp?.tab ?? "hakkimizda").toLowerCase();
  const supabase = await createRSCClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // ---- Club (slug -> fallback id)
  const cols =
    "id, slug, name, city, district, phone, email, address, logo_url, cover_url, about, achievements";
  const key = decodeURIComponent(p.slug);

  let { data: club, error } = await supabase
    .from("clubs")
    .select(cols)
    .eq("slug", key)
    .limit(1)
    .maybeSingle<Club>();

  if ((!club || error) && key.length >= 8) {
    const byId = await supabase
      .from("clubs")
      .select(cols)
      .eq("id", key)
      .limit(1)
      .maybeSingle<Club>();
    club = byId.data ?? null;
    error = byId.error ?? error;
  }
  if (!club) return notFound();

  const canManage = await userCanManageClub(supabase, club.id);

  // ---- Lazy loads per tab
  let athletes: Athlete[] = [];
  let coaches: Coach[] = [];
  let announcements: ClubAnnouncement[] = [];
  let totalAthletes = 0;
  let totalCoaches = 0;
  let totalAnnouncements = 0;

  // Dinamik sporcu kategorileri
  let athleteCategories: string[] = [];

  // ===== SPORCULAR =====
  if (tab === "sporcular") {
    const { data: catRows } = await supabase
      .from("club_athletes")
      .select("category")
      .eq("club_id", club.id)
      .not("category", "is", null)
      .order("category", { ascending: true })
      .limit(1000);

    athleteCategories = Array.from(
      new Set((catRows ?? []).map((r: any) => r.category as string).filter(Boolean)),
    );

    const q = (sp?.q ?? "").trim();
    const category = (sp?.category ?? "").trim();
    const gender = (sp?.gender ?? "").trim();
    const status = (sp?.status ?? "").trim();

    let query = supabase
      .from("club_athletes")
      .select(
        "id, full_name, gender, category, birth_year, rating, status, photo_url",
        { count: "exact" },
      )
      .eq("club_id", club.id)
      .order("rating", { ascending: false, nullsFirst: false })
      .order("full_name", { ascending: true })
      .limit(60);

    if (q) query = query.ilike("full_name", `%${q}%`);
    if (category) query = query.eq("category", category);
    if (gender) query = query.eq("gender", gender);
    if (status) query = query.eq("status", status);

    const { data, count } = await query;
    athletes = (data ?? []) as Athlete[];
    totalAthletes = count ?? data?.length ?? 0;
  }

  // ===== ANTRENÖRLER =====
  if (tab === "antrenorler") {
    const cq = (sp?.cq ?? "").trim();
    const level = (sp?.level ?? "").trim();
    const cstatus = (sp?.cstatus ?? "").trim();

    let query = supabase
      .from("club_coaches")
      .select(
        "id, full_name, gender, license_level, birth_year, phone, email, license_no, experience_years, status, photo_url",
        { count: "exact" },
      )
      .eq("club_id", club.id)
      .order("experience_years", { ascending: false, nullsFirst: true })
      .order("full_name", { ascending: true })
      .limit(60);

    if (cq) query = query.ilike("full_name", `%${cq}%`);
    if (level) query = query.eq("license_level", level);
    if (cstatus) query = query.eq("status", cstatus);

    const { data, count } = await query;
    coaches = (data ?? []) as Coach[];
    totalCoaches = count ?? data?.length ?? 0;
  }

  // ===== DUYURULAR =====
  if (tab === "duyurular") {
    const aq = (sp?.aq ?? "").trim();
    const astatus = (sp?.astatus ?? "").trim();
    const from = (sp?.from ?? "").trim();
    const to = (sp?.to ?? "").trim();
    const page = Math.max(1, parseInt((sp?.page ?? "1") as string, 10) || 1);
    const pageSize = 10;
    const fromRow = (page - 1) * pageSize;
    const toRow = fromRow + pageSize - 1;

    let query = supabase
      .from("club_announcements")
      .select("id, slug, title, summary, image_url, published_at, status", {
        count: "exact",
      })
      .eq("club_id", club.id)
      .order("published_at", { ascending: false });

    if (aq) query = query.or(`title.ilike.%${aq}%,summary.ilike.%${aq}%`);
    if (astatus) query = query.ilike("status", astatus);
    if (from) query = query.gte("published_at", `${from} 00:00:00+00`);
    if (to) query = query.lte("published_at", `${to} 23:59:59+00`);

    const { data, count } = await query.range(fromRow, toRow);
    announcements = (data ?? []) as ClubAnnouncement[];
    totalAnnouncements = count ?? data?.length ?? 0;
  }

  /* ─────────────────────────────────────── Render ─────────────────────────────────────── */
  return (
    <div className="max-w-6xl mx-auto">
      {/* Kapak + Üst Kart */}
      <section className="mb-6 rounded-2xl overflow-hidden shadow-sm ring-1 ring-gray-200">
        <Cover src={club.cover_url} alt={club.name} ratio="aspect-[16/5]" focus="50% 30%" />
        <div className="bg-white p-5 flex items-start gap-4">
          <LogoBox src={club.logo_url} alt={club.name} size={64} />
          <div>
            <h1 className="text-2xl font-bold">{club.name}</h1>
            <div className="text-sm text-gray-600">
              {[club.city, club.district].filter(Boolean).join(" • ")}
            </div>
          </div>
          {canManage ? (
            <div className="ml-auto">
              <Link
                href={`/panel/club/${club.id}`}
                className="px-3 py-1.5 rounded-lg border text-sm hover:bg-gray-50"
              >
                Kulüp Paneli
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      {/* Sekmeler */}
      <div className="flex gap-2 mb-6 overflow-x-auto">
        <Tab href={`/kulupler/${club.slug}?tab=hakkimizda`} active={tab === "hakkimizda"}>
          Hakkımızda
        </Tab>
        <Tab href={`/kulupler/${club.slug}?tab=sporcular`} active={tab === "sporcular"}>
          Sporcular
        </Tab>
        <Tab href={`/kulupler/${club.slug}?tab=antrenorler`} active={tab === "antrenorler"}>
          Antrenörler
        </Tab>
        <Tab href={`/kulupler/${club.slug}?tab=tesis`} active={tab === "tesis"}>
          Tesis
        </Tab>
        <Tab href={`/kulupler/${club.slug}?tab=duyurular`} active={tab === "duyurular"}>
          Duyurular
        </Tab>
      </div>

      {/* --- HAKKIMIZDA --- */}
      {tab === "hakkimizda" && (
        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
              <h2 className="font-semibold mb-2">Hakkımızda</h2>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">
                {club.about || "Kulüp açıklaması henüz eklenmemiş."}
              </p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
              <h2 className="font-semibold mb-2">Başarılar</h2>
              <div className="text-sm text-gray-700 whitespace-pre-wrap">
                {club.achievements || "Yakında eklenecek."}
              </div>
            </div>
          </div>

          <aside className="space-y-4">
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
              <div className="font-semibold">İletişim</div>
              <div className="mt-2 text-sm text-gray-700 space-y-1">
                {club.phone ? <div>Tel: {club.phone}</div> : null}
                {club.email ? <div>E-posta: {club.email}</div> : null}
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
              <div className="font-semibold">Adres</div>
              <div className="mt-2 text-sm text-gray-700">{club.address || "—"}</div>
            </div>
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
              <div className="font-semibold">Sosyal</div>
              <div className="mt-2 text-sm text-gray-700">Instagram / X / YouTube</div>
            </div>
          </aside>
        </div>
      )}

      {/* --- SPORCULAR --- */}
      {tab === "sporcular" && (
        <>
          <form
            action={`/kulupler/${club.slug}`}
            className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 mb-4 flex flex-wrap items-center gap-3"
          >
            <input
              name="q"
              defaultValue={sp?.q ?? ""}
              placeholder="Sporcu adı"
              className="border rounded-lg px-3 py-1.5 text-sm w-64"
            />
            <select
              name="category"
              defaultValue={sp?.category ?? ""}
              className="border rounded-lg px-2 py-1.5 text-sm"
            >
              <option value="">Kategori</option>
              {athleteCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              name="gender"
              defaultValue={sp?.gender ?? ""}
              className="border rounded-lg px-2 py-1.5 text-sm"
            >
              <option value="">Cinsiyet</option>
              <option value="MALE">Erkek</option>
              <option value="FEMALE">Kadın</option>
            </select>
            <select
              name="status"
              defaultValue={sp?.status ?? ""}
              className="border rounded-lg px-2 py-1.5 text-sm"
            >
              <option value="">Durum</option>
              <option value="ACTIVE">Aktif</option>
              <option value="INACTIVE">Pasif</option>
            </select>
            <input type="hidden" name="tab" value="sporcular" />
            <div className="ml-auto flex gap-2">
              <button className="h-9 rounded-md bg-red-600 px-4 text-white hover:bg-red-700" type="submit">
                Uygula
              </button>
              <Link
                className="h-9 inline-flex items-center rounded-md border px-4 hover:bg-gray-50"
                href={`/kulupler/${club.slug}?tab=sporcular`}
              >
                Sıfırla
              </Link>
            </div>
          </form>

          <div className="text-sm text-gray-600 mb-2">Toplam: {totalAthletes}</div>

          {athletes.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-6 text-gray-600">
              Sonuç bulunamadı.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {athletes.map((a) => (
                <div key={a.id} className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 flex gap-3">
                  <Avatar src={a.photo_url} alt={a.full_name} size={72} gender={a.gender} />
                  <div className="flex-1">
                    <div className="font-semibold leading-tight">{a.full_name}</div>
                    <div className="mt-1 flex flex-wrap gap-2 items-center text-xs text-gray-600">
                      {a.category ? chip(a.category) : null}
                      {a.gender ? chip(a.gender === "FEMALE" ? "Kadın" : "Erkek") : null}
                      {a.rating ? chip(`Rating ${a.rating}`) : null}
                      {a.birth_year ? chip(String(a.birth_year)) : null}
                      {a.status && a.status !== "ACTIVE" ? chip(a.status) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* --- ANTRENÖRLER --- */}
      {tab === "antrenorler" && (
        <>
          <form
            action={`/kulupler/${club.slug}`}
            className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 mb-4 flex flex-wrap items-center gap-3"
          >
            <input
              name="cq"
              defaultValue={sp?.cq ?? ""}
              placeholder="Antrenör adı"
              className="border rounded-lg px-3 py-1.5 text-sm w-64"
            />
            <input
              name="level"
              defaultValue={sp?.level ?? ""}
              placeholder="Lisans seviyesi (örn: TMTF 2. Kademe)"
              className="border rounded-lg px-3 py-1.5 text-sm w-64"
            />
            <select
              name="cstatus"
              defaultValue={sp?.cstatus ?? ""}
              className="border rounded-lg px-2 py-1.5 text-sm"
            >
              <option value="">Durum</option>
              <option value="ACTIVE">Aktif</option>
              <option value="INACTIVE">Pasif</option>
              <option value="LEFT">Ayrıldı</option>
            </select>
            <input type="hidden" name="tab" value="antrenorler" />
            <div className="ml-auto flex gap-2">
              <button className="h-9 rounded-md bg-red-600 px-4 text-white hover:bg-red-700" type="submit">
                Uygula
              </button>
              <Link
                className="h-9 inline-flex items-center rounded-md border px-4 hover:bg-gray-50"
                href={`/kulupler/${club.slug}?tab=antrenorler`}
              >
                Sıfırla
              </Link>
            </div>
          </form>

          <div className="text-sm text-gray-600 mb-2">Toplam: {totalCoaches}</div>

          {coaches.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-6 text-gray-600">
              Sonuç bulunamadı.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {coaches.map((c) => (
                <div key={c.id} className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5 flex gap-3">
                  <Avatar src={c.photo_url} alt={c.full_name} size={72} gender={c.gender} />
                  <div className="flex-1">
                    <div className="font-semibold leading-tight">{c.full_name}</div>
                    <div className="mt-1 text-sm text-gray-600">
                      {c.license_level || "—"} {c.experience_years ? `• ${c.experience_years}+ yıl` : ""}
                    </div>
                    <div className="mt-1 text-xs text-gray-600 flex flex-wrap gap-2">
                      {c.gender ? chip(c.gender === "FEMALE" ? "Kadın" : "Erkek") : null}
                      {c.status && c.status !== "ACTIVE" ? chip(c.status) : null}
                      {c.license_no ? chip(`Lisans ${c.license_no}`) : null}
                    </div>
                    {(c.phone || c.email) && (
                      <div className="mt-2 text-xs text-gray-700">
                        {c.phone ? `Tel: ${c.phone}` : ""} {c.email ? `• ${c.email}` : ""}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* --- TESİS --- */}
      {tab === "tesis" && (
        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2">
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 overflow-hidden">
              <Poster src={club.cover_url} alt={`${club.name} - Tesis`} focus="50% 40%" />
              <div className="p-5">
                <h2 className="font-semibold mb-2">Tesis Bilgileri</h2>
                <ul className="text-sm text-gray-700 list-disc pl-5 space-y-1">
                  <li>Adres: {club.address || "—"}</li>
                  <li>Masa sayısı: —</li>
                  <li>Zemin: —</li>
                  <li>Çalışma saatleri: —</li>
                </ul>
              </div>
            </div>
          </div>
          <aside className="space-y-4">
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
              <div className="font-semibold">İletişim</div>
              <div className="mt-2 text-sm text-gray-700">
                {club.phone || "—"} {club.email ? `• ${club.email}` : ""}
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
              <div className="font-semibold">Ulaşım</div>
              <div className="mt-2 text-sm text-gray-700">—</div>
            </div>
          </aside>
        </div>
      )}

      {/* --- DUYURULAR --- */}
      {tab === "duyurular" && (
        <>
          <form
            action={`/kulupler/${club.slug}`}
            className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 mb-4 flex flex-wrap items-center gap-3"
          >
            <input
              name="aq"
              defaultValue={sp?.aq ?? ""}
              placeholder="Başlık veya özet ara…"
              className="border rounded-lg px-3 py-1.5 text-sm w-64"
            />
            <select
              name="astatus"
              defaultValue={sp?.astatus ?? ""}
              className="border rounded-lg px-2 py-1.5 text-sm"
            >
              <option value="">Durum (Tümü)</option>
              <option value="Yayında">Yayında</option>
              <option value="Taslak">Taslak</option>
              <option value="Arşiv">Arşiv</option>
              <option value="published">published</option>
              <option value="draft">draft</option>
            </select>
            <input
              type="date"
              name="from"
              defaultValue={sp?.from ?? ""}
              className="border rounded-lg px-2 py-1.5 text-sm"
              aria-label="Başlangıç"
            />
            <input
              type="date"
              name="to"
              defaultValue={sp?.to ?? ""}
              className="border rounded-lg px-2 py-1.5 text-sm"
              aria-label="Bitiş"
            />
            <input type="hidden" name="tab" value="duyurular" />
            <div className="ml-auto flex gap-2">
              <button className="h-9 rounded-md bg-red-600 px-4 text-white hover:bg-red-700" type="submit">
                Uygula
              </button>
              <Link
                className="h-9 inline-flex items-center rounded-md border px-4 hover:bg-gray-50"
                href={`/kulupler/${club.slug}?tab=duyurular`}
              >
                Sıfırla
              </Link>
            </div>
          </form>

          <div className="text-sm text-gray-600 mb-2">Toplam duyuru: {totalAnnouncements}</div>

          <div className="grid md:grid-cols-2 gap-6">
            {announcements.length === 0 ? (
              <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-6 text-gray-600">
                Sonuç bulunamadı.
              </div>
            ) : (
              announcements.map((a) => (
                <Link
                  key={a.id}
                  href={`/kulupler/${club.slug}/duyurular/${a.slug ?? a.id}`}
                  className="group block bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 overflow-hidden hover:shadow-md transition"
                >
                  <div className="aspect-[16/9] bg-gray-100 overflow-hidden">
                    {a.image_url ? (
                      <ImageShim
                        src={a.image_url}
                        alt={a.title}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : null}
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs mb-1">
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">KULÜP</span>
                      <span className="text-gray-500">{a.published_at ? fmtDate(a.published_at) : ""}</span>
                      {a.status ? (
                        <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">
                          {a.status}
                        </span>
                      ) : null}
                    </div>
                    <div className="font-semibold">{a.title}</div>
                    {a.summary ? <p className="text-sm text-gray-700 mt-2 line-clamp-2">{a.summary}</p> : null}
                  </div>
                </Link>
              ))
            )}
          </div>

          {/* Sayfalama */}
          {(() => {
            const page = Math.max(1, parseInt((sp?.page ?? "1") as string, 10) || 1);
            const pageSize = 10;
            const totalPages = Math.max(1, Math.ceil(totalAnnouncements / pageSize));
            const mk = (pg: number) => {
              const usp = new URLSearchParams();
              usp.set("tab", "duyurular");
              if (sp?.aq) usp.set("aq", sp.aq);
              if (sp?.astatus) usp.set("astatus", sp.astatus);
              if (sp?.from) usp.set("from", sp.from);
              if (sp?.to) usp.set("to", sp.to);
              usp.set("page", String(pg));
              return `/kulupler/${club.slug}?${usp.toString()}`;
            };
            return (
              <div className="mt-6 flex items-center justify-between">
                <Link
                  href={mk(Math.max(1, page - 1))}
                  className={`px-3 h-9 inline-flex items-center rounded-md border ${
                    page <= 1 ? "pointer-events-none opacity-50" : "hover:bg-gray-50"
                  }`}
                >
                  ‹ Önceki
                </Link>
                <div className="text-sm text-gray-600">
                  Sayfa {page} / {totalPages}
                </div>
                <Link
                  href={mk(Math.min(totalPages, page + 1))}
                  className={`px-3 h-9 inline-flex items-center rounded-md border ${
                    page >= totalPages ? "pointer-events-none opacity-50" : "hover:bg-gray-50"
                  }`}
                >
                  Sonraki ›
                </Link>
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}
