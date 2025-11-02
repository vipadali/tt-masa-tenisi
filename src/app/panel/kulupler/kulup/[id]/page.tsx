// src/app/panel/kulupler/kulup/[id]/page.tsx
import { Users2, Megaphone, Dumbbell } from "lucide-react";
import Link from "next/link";

import PanelHeader from "@/components/panel/PanelHeader";
import { StatCard } from "@/components/panel/StatCard";
import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";



type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function ClubPanelPage({ params }: PageProps) {
  const { id: clubId } = await params;

  const { user } = await getUserOrRedirect();
  const supabase = await createRSCClient();

  // Yetki kontrolü
  if (!(await hasClubAdmin(user.id, clubId))) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Bu kulüp için erişiminiz yok.
        </div>
      </main>
    );
  }

  // Kulüp bilgisi
  const { data: club, error: clubErr } = await supabase
    .from("clubs")
    .select("id, name, slug, city, status, created_at")
    .eq("id", clubId)
    .maybeSingle();

  if (clubErr) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Hata: {clubErr.message}
        </div>
      </main>
    );
  }

  if (!club) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border bg-white px-4 py-3 text-sm">
          Kayıt bulunamadı.
        </div>
      </main>
    );
  }

  // Sayaçlar
  const [
    { count: athleteCountRaw },
    { count: announcementCountRaw },
    { count: coachCountRaw },
  ] = await Promise.all([
    supabase
      .from("club_athletes")
      .select("id", { count: "exact", head: true })
      .eq("club_id", clubId),
    supabase
      .from("club_announcements")
      .select("id", { count: "exact", head: true })
      .eq("club_id", clubId),
    supabase
      .from("club_coaches")
      .select("id", { count: "exact", head: true })
      .eq("club_id", clubId),
  ]);

  const athleteCount = athleteCountRaw ?? 0;
  const announcementCount = announcementCountRaw ?? 0;
  const coachCount = coachCountRaw ?? 0;

  // Header
  const breadcrumbs = [
    { href: "/panel", label: "Panel" },
    { href: "/panel/kulupler", label: "Kulüpler" }, // 👈 rota standardı
  ];

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <PanelHeader title={club.name} breadcrumbs={breadcrumbs} />

      {/* Sayaç kartları */}
      <section className="grid grid-cols-3 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
        <StatCard label="Sporcular" value={athleteCount} hint="Aktif kayıtlı sporcular" icon={Users2} />
        <StatCard label="Duyurular" value={announcementCount} hint="Yayınlanan içerikler" icon={Megaphone} />
        <StatCard label="Antrenörler" value={coachCount} hint="Kulüp personeli" icon={Dumbbell} />
      </section>

      {/* İçerik bölümleri */}
      <section className="mt-6 grid grid-cols-2 gap-4 max-lg:grid-cols-1">
        {/* Genel Bilgiler */}
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700">
              Genel Bilgiler
            </span>
          </div>
          <dl className="grid grid-cols-[140px_1fr] gap-y-3 text-sm max-sm:grid-cols-1">
            <Field label="Ad" value={club.name} />
            <Field label="Slug" value={club.slug ?? "-"} />
            <Field label="Şehir" value={club.city ?? "-"} />
            <Field label="Durum" value={club.status ?? "-"} />
            <Field
              label="Oluşturma"
              value={club.created_at ? new Date(club.created_at).toLocaleString("tr-TR") : "-"}
            />
          </dl>
        </div>

        {/* Hızlı İşlemler */}
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
              Hızlı İşlemler
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
            <QuickLink href={`/panel/kulupler/kulup/${clubId}/athletes`} text="Sporcular" />
            <QuickLink href={`/panel/kulupler/kulup/${clubId}/announcements`} text="Duyurular" />
            <QuickLink href={`/panel/kulupler/kulup/${clubId}/coaches`} text="Antrenörler" />
            <QuickLink href={`/panel/kulupler/kulup/${clubId}/facilities`} text="Tesisler" />
            <QuickLink href={`/panel/kulupler/kulup/${clubId}/settings`} text="Ayarlar" />
          </div>
        </div>
      </section>
    </main>
  );
}

/* ------------ küçük yardımcı bileşenler ------------- */
function Field({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-gray-500">{label}</dt>
      <dd className="font-medium text-gray-900">{value}</dd>
    </>
  );
}

function QuickLink({ href, text }: { href: string; text: string }) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm transition hover:-translate-y-0.5 hover:bg-gray-50 hover:shadow-sm"
    >
      <span className="font-medium text-gray-800">{text}</span>
      <span aria-hidden className="text-gray-400">→</span>
    </Link>
  );
}
