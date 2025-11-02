import Link from "next/link";
import { notFound } from "next/navigation";

import { createRSCClient } from "@/lib/supabase/server";

type Tournament = {
  id: string;
  slug: string | null;
  name: string;
  starts_at: string | null;
  ends_at: string | null;
};

type TAnnouncement = {
  id: string;
  tournament_id: string;
  title: string;
  slug: string | null;
  summary: string | null;
  content: string | null;
  image_url: string | null;
  status: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

function fmtDate(d?: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}
function fmtDateTime(d?: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const dynamic = "force-dynamic";

export default async function TournamentAnnouncementDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; ann: string }>;
  searchParams?: Promise<{ [k: string]: string | string[] | undefined }>;
}) {
  const supabase = await createRSCClient();
  const { slug, ann } = await params;
  const sp = (await searchParams) ?? {};
  const tKey = decodeURIComponent(slug);
  const annKey = decodeURIComponent(ann);
  const isPrint = (sp.print ?? "") === "1";

  // Turnuva
  let t: Tournament | null = null;
  {
    const { data } = await supabase
      .from("tournaments")
      .select("id, slug, name, starts_at, ends_at")
      .eq("slug", tKey)
      .limit(1)
      .maybeSingle<Tournament>();
    if (data) t = data;
  }
  if (!t) {
    const { data } = await supabase
      .from("tournaments")
      .select("id, slug, name, starts_at, ends_at")
      .eq("id", tKey)
      .limit(1)
      .maybeSingle<Tournament>();
    if (data) t = data;
  }
  if (!t) return notFound();

  // Duyuru: önce slug, yoksa id
  const baseSelect = `
    id, tournament_id, title, slug, summary, content, image_url,
    status, published_at, created_at, updated_at
  `;
  let a: TAnnouncement | null = null;

  if (annKey) {
    const { data } = await supabase
      .from("tournament_announcements")
      .select(baseSelect)
      .eq("slug", annKey)
      .limit(1)
      .maybeSingle<TAnnouncement>();
    if (data) a = data;
  }
  if (!a) {
    const { data } = await supabase
      .from("tournament_announcements")
      .select(baseSelect)
      .eq("id", annKey)
      .limit(1)
      .maybeSingle<TAnnouncement>();
    if (data) a = data;
  }
  if (!a || a.tournament_id !== t.id) return notFound();

  const statusText = (a.status || "").toLowerCase();
  const statusBadge =
    statusText.includes("publish") || statusText.includes("yayın")
      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
      : "bg-gray-100 text-gray-700 ring-1 ring-gray-200";

  return (
    <div className={`max-w-5xl mx-auto ${isPrint ? "print:mx-0 print:max-w-none" : ""}`}>
      {/* breadcrumb – print görünümde gizle */}
      {!isPrint && (
        <nav className="mb-4 text-sm text-gray-600 print:hidden">
          <Link href={`/tournaments/${t.slug ?? t.id}`} className="hover:underline">
            {t.name}
          </Link>{" "}
          /{" "}
          <Link
            href={`/tournaments/${t.slug ?? t.id}?tab=duyurular`}
            className="hover:underline"
          >
            Duyurular
          </Link>{" "}
          / <span className="text-gray-900">{a.title}</span>
        </nav>
      )}

      {/* Kart */}
      <section
        className={`bg-white overflow-hidden ${
          isPrint ? "" : "rounded-3xl ring-1 ring-gray-200"
        }`}
      >
        {/* Kapak görseli */}
        {a.image_url ? (
          <div className="bg-gray-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={a.image_url}
              alt={a.title}
              className={`w-full h-auto object-cover ${
                isPrint ? "print:aspect-auto" : "aspect-[21/9] md:aspect-[16/6]"
              }`}
              referrerPolicy="no-referrer"
            />
          </div>
        ) : null}

        {/* İçerik */}
        <div className={`p-6 md:p-8 ${isPrint ? "print:p-6" : ""}`}>
          {/* meta chipler */}
          <div className="flex items-center gap-2 text-xs mb-3">
            <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">
              TURNUVA
            </span>
            {a.published_at ? (
              <span className="text-gray-500">{fmtDate(a.published_at)}</span>
            ) : null}
            {a.status ? (
              <span className={`px-2 py-0.5 rounded-full ${statusBadge}`}>
                {a.status}
              </span>
            ) : null}
          </div>

          {/* başlık */}
          <h1 className="text-[28px] leading-snug font-bold">{a.title}</h1>

          {/* özet */}
          {a.summary ? <p className="mt-3 text-gray-700">{a.summary}</p> : null}

          {/* içerik (HTML) */}
          <article className="prose max-w-none mt-4 prose-p:leading-relaxed prose-li:leading-relaxed">
            {a.content ? (
               
              <div dangerouslySetInnerHTML={{ __html: a.content }} />
            ) : (
              <p>İçerik yakında eklenecek.</p>
            )}
          </article>

          {/* alt buton barı – print görünümde gizle */}
          {!isPrint && (
            <div className="mt-5 flex flex-wrap gap-3 print:hidden">
              <Link
                href={`/tournaments/${t.slug ?? t.id}?tab=duyurular`}
                className="inline-flex items-center px-4 h-9 rounded-md border hover:bg-gray-50"
              >
                ← Duyurulara dön
              </Link>

              {/* PDF/Print görünümü: yeni sekmede açılır, tamamen server-safe */}
              <Link
                href={`/tournaments/${t.slug ?? t.id}/announcements/${a.slug ?? a.id}?print=1`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-4 h-9 rounded-md bg-red-600 text-white hover:bg-red-700"
              >
                PDF görünüm
              </Link>
            </div>
          )}

          {/* alt meta */}
          {!isPrint && (
            <div className="mt-6 text-xs text-gray-500">
              <div>Oluşturulma: {fmtDateTime(a.created_at)}</div>
              <div>Güncellenme: {fmtDateTime(a.updated_at)}</div>
            </div>
          )}
        </div>
      </section>

      {/* Turnuva tarih bilgisi – printte gereksiz, gizli */}
      {!isPrint && (t.starts_at || t.ends_at) && (
        <div className="mt-3 text-xs text-gray-500 text-right print:hidden">
          Turnuva: {fmtDate(t.starts_at)} — {fmtDate(t.ends_at)}
        </div>
      )}
    </div>
  );
}
