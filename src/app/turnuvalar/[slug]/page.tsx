import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getTournamentBySlugOrId } from "./_lib/fetchers";
import { chip, fmtDateRange } from "./_lib/format";
import { getClient } from "./_lib/supa";
import AnnouncementsSection from "./_sections/AnnouncementsSection";
import ContactSection from "./_sections/ContactSection";
import MediaSectionClient from "./_sections/MediaSectionClient";
import OverviewSection from "./_sections/OverviewSection";
import ParticipantsSection from "./_sections/ParticipantsSection";
import RankingsSection from "./_sections/RankingsSection";
import ResultsSection from "./_sections/ResultsSection";
import WinLossSection from "./_sections/WinLossSection";

export const dynamic = "force-dynamic";

type Params = { slug: string };
type Search = { [k: string]: string | string[] | undefined };

/* ──────────────────────────────────────────────────────────────
   SEO / Canonical (Next 15 dinamik param uyumlu)
   ────────────────────────────────────────────────────────────── */
export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;

  const supabase = await getClient();
  const key = decodeURIComponent(slug);
  const t = await getTournamentBySlugOrId(supabase, key);

  const base = process.env.NEXT_PUBLIC_BASE_URL || "";
  const path = `/turnuvalar/${t?.slug ?? key}`;
  const canonical = base ? new URL(path, base).toString() : path;

  const title = t?.name ?? "Turnuva";
  const desc = t
    ? `${t.name} – ${fmtDateRange(t.starts_at, t.ends_at)}${t.city ? `, ${t.city}` : ""}`
    : "Turnuva detayları";

  const image = t?.poster_url || undefined;

  return {
    title,
    description: desc,
    alternates: { canonical },
    openGraph: {
      title,
      description: desc,
      url: canonical,
      type: "website",
      images: image ? [{ url: image }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: image ? [image] : undefined,
    },
  };
}

/* ──────────────────────────────────────────────────────────────
   SAYFA
   ────────────────────────────────────────────────────────────── */
export default async function TournamentPublicPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams?: Promise<Search>;
}) {
  const { slug } = await params;
  const sp = (await searchParams) ?? {};
  const tab = (sp.tab ?? "genel").toString().toLowerCase();

  const supabase = await getClient();
  const key = decodeURIComponent(slug);
  const t = await getTournamentBySlugOrId(supabase, key);
  if (!t) return notFound();

  const mkTab = (name: string) => `/turnuvalar/${t.slug ?? t.id}?tab=${name}`;

  return (
    <div className="max-w-6xl mx-auto">
      {/* === BANNER === */}
      <section className="mb-6 rounded-2xl overflow-hidden shadow-sm ring-1 ring-gray-200">
        <div className="aspect-[16/5] bg-gray-100">
          {t.poster_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={t.poster_url}
              alt={t.name}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : null}
        </div>
        <div className="bg-white p-5">
          <h1 className="text-2xl font-bold">{t.name}</h1>
          <div className="mt-2 flex flex-wrap gap-2 text-sm text-gray-700">
            {t.city ? chip(t.city) : null}
            {t.venue ? chip(t.venue) : null}
            {chip(t.type)}
            {chip(t.status)}
            <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">
              {fmtDateRange(t.starts_at, t.ends_at)}
            </span>
            {t.year ? chip(String(t.year)) : null}
          </div>
        </div>
      </section>

      {/* === Sekmeler === */}
      <div className="flex gap-2 mb-6 overflow-x-auto">
        {[
          ["genel", "Genel"],
          ["katilimcilar", "Katılımcılar"],
          ["sonuclar", "Sonuçlar"],
          ["winloss", "Win-Loss"],
          ["siralama", "Sıralama"],
          ["duyurular", "Duyurular"],
          ["iletisim", "İletişim"],
          ["medya", "Medya"],
        ].map(([k, label]) => (
          <Link
            key={k}
            href={mkTab(k)}
            className={`px-3 py-1.5 rounded-full text-sm ${
              tab === k ? "bg-red-600 text-white" : "bg-white border hover:bg-gray-50"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {/* === İçerik === */}
      {tab === "genel" && <OverviewSection t={t} />}
      {tab === "katilimcilar" && <ParticipantsSection t={t} sp={sp} />}
      {tab === "sonuclar" && <ResultsSection t={t} sp={sp} />}
      {tab === "winloss" && <WinLossSection t={t} sp={sp} />}
      {tab === "siralama" && <RankingsSection t={t} sp={sp} />}
      {tab === "duyurular" && <AnnouncementsSection t={t} sp={sp} />}
      {tab === "iletisim" && <ContactSection t={t} />}
      {tab === "medya" && <MediaSectionClient tournamentId={t.id} />}
    </div>
  );
}
