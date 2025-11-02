import { Users, ListChecks, Trophy, Megaphone } from "lucide-react";
import Link from "next/link";

import { createRSCClient } from "@/lib/supabase/server";

type PageProps = { params: Promise<{ id: string }> };

export default async function Page({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createRSCClient();

  // --- Sayı sorguları
  const [{ data: t }, players, matches, rankings, anns] = await Promise.all([
    supabase
      .from("tournaments")
      .select("id,name,slug,year,city,venue,status,created_at")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("tournament_players")
      .select("id", { count: "exact", head: true })
      .eq("tournament_id", id),
    supabase
      .from("tournament_matches")
      .select("id", { count: "exact", head: true })
      .eq("tournament_id", id),
    supabase
      .from("tournament_rankings")
      .select("id", { count: "exact", head: true })
      .eq("tournament_id", id),
    supabase
      .from("tournament_announcements")
      .select("id", { count: "exact", head: true })
      .eq("tournament_id", id),
  ]);

  const playersCnt = players.count ?? 0;
  const matchesCnt = matches.count ?? 0;
  const rankingsCnt = rankings.count ?? 0;
  const annsCnt = anns.count ?? 0;

  const base = `/panel/turnuvalar/turnuva/${id}`;
  const fmtDate = (d?: string | null) =>
    d ? new Date(d).toLocaleDateString("tr-TR") : "—";

  return (
    <>
      {/* 🔹 İSTATİSTİK KARTLARI */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-4 mb-6">
        <StatCard
          icon={Users}
          title="KATILIMCI LİSTESİ"
          value={playersCnt}
          subtitle="Kayıtlı sporcu"
        />
        <StatCard
          icon={ListChecks}
          title="MAÇLAR"
          value={matchesCnt}
          subtitle="Planlanan / oynanan"
        />
        <StatCard
          icon={Trophy}
          title="SIRALAMA"
          value={rankingsCnt}
          subtitle="Sıralama girdisi"
        />
        <StatCard
          icon={Megaphone}
          title="DUYURULAR"
          value={annsCnt}
          subtitle="Yayınlanan içerik"
        />
      </section>

      {/* 🔹 GENEL BİLGİLER + HIZLI İŞLEMLER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-2xl ring-1 ring-gray-200 bg-white">
          <div className="border-b px-5 py-3 text-sm font-medium">Genel Bilgiler</div>
          <div className="p-5">
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 text-sm">
              <div>
                <dt className="text-gray-500">Ad</dt>
                <dd className="font-medium">{t?.name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Slug</dt>
                <dd className="font-medium">{t?.slug ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Yıl</dt>
                <dd className="font-medium">{t?.year ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Durum</dt>
                <dd className="font-medium">{t?.status ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Şehir</dt>
                <dd className="font-medium">{t?.city ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Salon</dt>
                <dd className="font-medium">{t?.venue ?? "—"}</dd>
              </div>
              <div className="md:col-span-2">
                <dt className="text-gray-500">Oluşturma</dt>
                <dd className="font-medium">{fmtDate(t?.created_at)}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl ring-1 ring-gray-200 bg-white">
          <div className="border-b px-5 py-3 text-sm font-medium">Hızlı İşlemler</div>
          <div className="p-5 space-y-3">
            <Link  href={`${base}/players`} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm hover:bg-gray-50">
              <span>Katılımcı Listesi</span><span>→</span>
            </Link >
            <Link  href={`${base}/matches`} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm hover:bg-gray-50">
              <span>Maçlar</span><span>→</span>
            </Link >
            <Link  href={`${base}/rankings`} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm hover:bg-gray-50">
              <span>Sıralama</span><span>→</span>
            </Link >
            <Link  href={`${base}/announcements`} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm hover:bg-gray-50">
              <span>Duyurular</span><span>→</span>
            </Link >
            <Link  href={`${base}/settings`} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm hover:bg-gray-50">
              <span>Ayarlar</span><span>→</span>
            </Link >
          </div>
        </div>
      </div>
    </>
  );
}

/* ✅ İSTATİSTİK KART BİLEŞENİ */
function StatCard({
  icon: Icon,
  title,
  value,
  subtitle,
}: {
  icon: React.ElementType;
  title: string;
  value: string | number;
  subtitle?: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white ring-1 ring-gray-200">
      <div className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-gradient-to-br from-rose-100 to-rose-200/70" />
      <div className="p-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-1 ring-rose-100">
            <Icon className="h-5 w-5" />
          </span>
          <div className="text-xs font-medium tracking-wide text-gray-500">
            {title}
          </div>
        </div>
        <div className="mt-2 text-3xl font-semibold text-gray-900">{value}</div>
        {subtitle && (
          <div className="mt-1 text-xs text-gray-500">{subtitle}</div>
        )}
      </div>
    </div>
  );
}
