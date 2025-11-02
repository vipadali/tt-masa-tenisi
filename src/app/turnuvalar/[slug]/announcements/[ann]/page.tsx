// src/app/turnuvalar/[slug]/announcements/[ann]/page.tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";

import { getClient } from "../../_lib/supa";

/* ===================== Helpers ===================== */

const isUuid = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);

type Tournament = {
  id: string;
  slug: string | null;
  name: string;
};

type Ann = {
  id: string;
  slug: string | null;
  title: string;
  summary: string | null;
  content: string | null;
  image_url: string | null;
  published_at: string | null;
  status: string | null;
};

const fmtDate = (d?: string | null) =>
  d
    ? new Date(d).toLocaleDateString("tr-TR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "";

// Düz metin URL'lerini tıklanabilir yap + satır sonlarını koru
function linkifyWithBreaks(text: string) {
  const urlRe = /(https?:\/\/[^\s<>"'()]+[^\s<>"'().,;!?])/gi;
  const parts = text.split(urlRe);
  return parts.map((part, i) => {
    if (part.match(urlRe)) {
      return (
        <a
          key={`lnk-${i}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:underline break-words"
        >
          {part}
        </a>
      );
    }
    const lines = part.split("\n");
    return lines.map((line, j) => (
      <React.Fragment key={`t-${i}-${j}`}>
        {line}
        {j < lines.length - 1 ? <br /> : null}
      </React.Fragment>
    ));
  });
}

// HTML içerikteki <a> etiketlerine target/rel ekle
function patchHtmlLinks(html: string) {
  return html.replace(/<a\s+/gi, '<a target="_blank" rel="noopener noreferrer" ');
}

const looksLikeHtml = (s: string) => /<\/?[a-z][\s\S]*>/i.test(s);

// Okuma süresi ~200 wpm (dakika)
function readingTimeFromContent(content: string) {
  const plain = looksLikeHtml(content) ? content.replace(/<[^>]+>/g, " ") : content;
  const words = plain.trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 200));
  return `${mins} dk okuma`;
}

// Paylaş linkleri
function shareLinks(absUrl: string, title: string) {
  return {
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(absUrl)}`,
    wa: `https://api.whatsapp.com/send?text=${encodeURIComponent(title + " " + absUrl)}`,
    tg: `https://t.me/share/url?url=${encodeURIComponent(absUrl)}&text=${encodeURIComponent(title)}`,
  };
}

/* ===================== Page ===================== */

export default async function Page({
  params,
}: {
  // Next 15: params Promise
  params?: Promise<{ slug: string; ann: string }>;
}) {
  const { slug, ann } = (await params) ?? { slug: "", ann: "" };
  const supabase = await getClient();

  const slugParam = decodeURIComponent(slug);
  const annParam = decodeURIComponent(ann);

  // Turnuva
  let tq = supabase.from("tournaments").select("id, slug, name").limit(1);
  if (isUuid(slugParam)) tq = tq.eq("id", slugParam);
  else tq = tq.eq("slug", slugParam);

  const { data: t, error: tErr } = await tq.maybeSingle<Tournament>();
  if (tErr || !t) notFound();

  // Duyuru (mevcut)
  let aq = supabase
    .from("tournament_announcements")
    .select("id, slug, title, summary, content, image_url, published_at, status")
    .eq("tournament_id", t.id)
    .limit(1);

  if (isUuid(annParam)) aq = aq.eq("id", annParam);
  else aq = aq.eq("slug", annParam);

  const { data: a, error: aErr } = await aq.maybeSingle<Ann>();
  if (aErr || !a) notFound();

  // İlgili duyurular (aynı turnuva, bu duyuru hariç, en yeni 6)
  const { data: relatedRaw } = await supabase
    .from("tournament_announcements")
    .select("id, slug, title, image_url, published_at")
    .eq("tournament_id", t.id)
    .neq("id", a.id)
    .order("published_at", { ascending: false })
    .limit(6);

  const related = (relatedRaw ?? []) as Pick<
    Ann,
    "id" | "slug" | "title" | "image_url" | "published_at"
  >[];

  // Okuma süresi + mutlak URL (paylaşım için)
  const absUrl =
    typeof process.env.NEXT_PUBLIC_SITE_URL === "string"
      ? `${process.env.NEXT_PUBLIC_SITE_URL}/turnuvalar/${t.slug ?? t.id}/announcements/${encodeURIComponent(
          a.slug ?? a.id
        )}`
      : "";
  const readTime = a.content ? readingTimeFromContent(a.content) : undefined;
  const sLinks = absUrl ? shareLinks(absUrl, a.title) : undefined;

  return (
    <main className="max-w-6xl mx-auto px-4 py-8">
      {/* Breadcrumb */}
      <nav className="text-sm text-gray-500 mb-4">
        <Link  href={`/turnuvalar/${t.slug ?? t.id}`} className="hover:underline">
          {t.name}
        </Link >{" "}
        /{" "}
        <Link  href={`/turnuvalar/${t.slug ?? t.id}?tab=duyurular`} className="hover:underline">
          Duyurular
        </Link >{" "}
        / <span className="text-gray-700">{a.title}</span>
      </nav>

      {/* 2 sütun: sol içerik, sağ aside */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sol - İçerik */}
        <section className="lg:col-span-8">
          {a.image_url ? (
            <div className="relative aspect-[16/9] w-full mb-6 overflow-hidden rounded-2xl ring-1 ring-gray-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={a.image_url}
                alt={a.title}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 text-xs mb-3">
            <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">TURNUVA</span>
            {a.status ? (
              <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">{a.status}</span>
            ) : null}
            <span className="text-gray-500">{fmtDate(a.published_at)}</span>
            {readTime ? (
              <>
                <span className="text-gray-400">•</span>
                <span className="text-gray-500">{readTime}</span>
              </>
            ) : null}
          </div>

          <h1 className="text-2xl md:text-3xl font-semibold mb-2">{a.title}</h1>
          {a.summary ? <p className="text-gray-700 text-lg mb-6">{a.summary}</p> : null}

          {/* İçerik */}
          {a.content ? (
            looksLikeHtml(a.content) ? (
              <article className="prose max-w-none" dangerouslySetInnerHTML={{ __html: patchHtmlLinks(a.content) }} />
            ) : (
              <article className="prose max-w-none">{linkifyWithBreaks(a.content)}</article>
            )
          ) : null}

          {/* Alt paylaş */}
          {sLinks ? (
            <div className="mt-8 flex items-center gap-3">
              <span className="text-sm text-gray-600">Paylaş:</span>
              <a className="px-3 py-1.5 rounded-md border text-sm hover:bg-gray-50" href={sLinks.x} target="_blank" rel="noopener noreferrer">
                X
              </a>
              <a className="px-3 py-1.5 rounded-md border text-sm hover:bg-gray-50" href={sLinks.wa} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
              <a className="px-3 py-1.5 rounded-md border text-sm hover:bg-gray-50" href={sLinks.tg} target="_blank" rel="noopener noreferrer">
                Telegram
              </a>
            </div>
          ) : null}
        </section>

        {/* Sağ - Aside */}
        <aside className="lg:col-span-4">
          {/* Hızlı bilgi / Butonlar */}
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 mb-6">
            <div className="text-sm text-gray-500 mb-2">Turnuva</div>
            <div className="font-medium mb-3">{t.name}</div>
            <div className="flex gap-2">
              <Link  href={`/turnuvalar/${t.slug ?? t.id}`} className="h-9 inline-flex items-center justify-center rounded-md px-3 border hover:bg-gray-50">
                Turnuva Sayfası
              </Link >
              <Link  href={`/turnuvalar/${t.slug ?? t.id}?tab=duyurular`} className="h-9 inline-flex items-center justify-center rounded-md px-3 border hover:bg-gray-50">
                Tüm Duyurular
              </Link >
            </div>
          </div>

          {/* İlgili duyurular */}
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4">
            <div className="font-semibold mb-3">Turnuvadaki diğer duyurular</div>

            {related.length === 0 ? (
              <div className="text-sm text-gray-600">Bu turnuvada başka duyuru yok.</div>
            ) : (
              <ul className="space-y-3">
                {related.map((r) => (
                  <li key={r.id}>
                    <a
                      href={`/turnuvalar/${t.slug ?? t.id}/announcements/${encodeURIComponent(r.slug ?? r.id)}`}
                      className="group flex gap-3"
                    >
                      <div className="w-20 h-14 rounded-md overflow-hidden ring-1 ring-gray-200 bg-gray-100 shrink-0">
                        { }
                        {r.image_url ? (
                          <img
                            src={r.image_url}
                            alt={r.title}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <div className="line-clamp-2 group-hover:underline">{r.title}</div>
                        <div className="text-xs text-gray-500">{fmtDate(r.published_at)}</div>
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
