// src/app/panel/tournament/[id]/page.tsx
import { Users2, ListChecks, Trophy, Megaphone } from "lucide-react";
import Link from "next/link";

import PanelHeader from "@/components/panel/PanelHeader";
import { StatCard } from "@/components/panel/StatCard";
import { getUserOrRedirect } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";



type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function TournamentPanelPage({
  params
}: PageProps) {
  const { id: tournamentId } = await params;  // ✅ params'ı await et

  await getUserOrRedirect();
  const supabase = await createRSCClient();

  // Turnuva bilgisi
  const { data: t, error: terr } = await supabase
    .from("tournaments")
    .select("id,name,slug,year,status,created_at")
    .eq("id", tournamentId)
    .maybeSingle();

  if (terr || !t) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {terr ? `Hata: ${terr.message}` : "Kayıt bulunamadı."}
        </div>
      </main>
    );
  }

  // ---- Güvenli sayaçlar (TS derin tip hatasını önlemek için supabase'i any'e cast ediyoruz)
  async function countSafe(table: string, column: string, value: string) {
    const sb: any = supabase as any; // 👈 Tip çıkarımını sakinleştir
    const { count, error } = await sb
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq(column, value);
    return error ? 0 : (count ?? 0);
  }

  const [playersCount, matchesCount, rankingsCount, announcementsCount] =
    await Promise.all([
      countSafe("tournament_players", "tournament_id", tournamentId),   // ✅ Katılımcılar
      countSafe("tournament_matches", "tournament_id", tournamentId),   // ✅ Maçlar
      countSafe("tournament_rankings", "tournament_id", tournamentId),  // ✅ Sıralama
      countSafe("tournament_announcements", "tournament_id", tournamentId), // ✅ Duyurular
    ]);

  const breadcrumbs = [
    { href: "/panel", label: "Panel" },
    { href: "/panel/tournaments", label: "Turnuvalar" },
  ];

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <PanelHeader
        title={`${t.name}${t.year ? ` (${t.year})` : ""}`}
        breadcrumbs={breadcrumbs}
      />

      {/* Turnuvaya özgü sayaçlar */}
      <section className="grid grid-cols-4 gap-4 max-xl:grid-cols-3 max-md:grid-cols-2 max-sm:grid-cols-1">
        <StatCard label="Katılımcı Listesi" value={playersCount} hint="Kayıtlı sporcu" icon={Users2} />
        <StatCard label="Maçlar" value={matchesCount} hint="Planlanan / oynanan" icon={ListChecks} />
        <StatCard label="Sıralama" value={rankingsCount} hint="Sıralama girdisi" icon={Trophy} />
        <StatCard label="Duyurular" value={announcementsCount} hint="Yayınlanan içerik" icon={Megaphone} />
      </section>

      {/* Genel Bilgiler + Hızlı İşlemler */}
      <section className="mt-6 grid grid-cols-2 gap-4 max-lg:grid-cols-1">
        {/* Genel Bilgiler */}
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700">
              Genel Bilgiler
            </span>
          </div>
          <dl className="grid grid-cols-[140px_1fr] gap-y-3 text-sm max-sm:grid-cols-1">
            <Field label="Ad" value={t.name} />
            <Field label="Slug" value={t.slug ?? "-"} />
            <Field label="Yıl" value={t.year ? String(t.year) : "-"} />
            <Field label="Durum" value={t.status ?? "-"} />
            <Field label="Oluşturma" value={new Date(t.created_at).toLocaleString("tr-TR")} />
          </dl>
        </div>

        {/* Hızlı İşlemler — turnuvaya özgü linkler */}
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
              Hızlı İşlemler
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
            <QuickLink href={`/panel/tournament/${tournamentId}/players`} text="Katılımcı Listesi" />
            <QuickLink href={`/panel/tournament/${tournamentId}/matches`} text="Maçlar" />
            <QuickLink href={`/panel/tournament/${tournamentId}/rankings`} text="Sıralama" />
            <QuickLink href={`/panel/tournament/${tournamentId}/announcements`} text="Duyurular" />
          </div>
        </div>
      </section>
    </main>
  );
}

/* ------------ küçük yardımcılar ------------- */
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
