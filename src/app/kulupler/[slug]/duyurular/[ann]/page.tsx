// src/app/kulupler/[slug]/duyurular/[ann]/page.tsx
import Link from "next/link";
import { notFound } from "next/navigation";

import PrintButton from "@/components/PrintButton";
import { createRSCClient } from "@/lib/supabase/server";

type Club = { id: string; name: string; slug: string };
type Ann = {
  id: string;
  slug: string | null;
  title: string;
  summary: string | null;
  content: string | null;
  image_url: string | null;
  status: string | null;
  published_at: string | null;
  club_id: string;
};

function fmtDate(d?: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export default async function KulupDuyuruPage({
  params,
}: {
  // ✅ Next 15: params Promise olmalı
  params: Promise<{ slug: string; ann: string }>;
}) {
  const { slug, ann } = await params;     // ✅ await
  const clubSlug = decodeURIComponent(slug);
  const annKey = decodeURIComponent(ann);

  const supabase = await createRSCClient();

  // 1️⃣ Kulübü bul
  const { data: club } = await supabase
    .from("clubs")
    .select("id,name,slug")
    .eq("slug", clubSlug)
    .limit(1)
    .maybeSingle<Club>();

  if (!club) return notFound();

  // 2️⃣ Duyuruyu getir (slug veya id)
  let annRow: Ann | null = null;

  const { data: bySlug } = await supabase
    .from("club_announcements")
    .select(
      "id,slug,title,summary,content,image_url,status,published_at,club_id"
    )
    .eq("club_id", club.id)
    .eq("slug", annKey)
    .limit(1)
    .maybeSingle<Ann>();

  if (bySlug) annRow = bySlug;

  if (!annRow) {
    const { data: byId } = await supabase
      .from("club_announcements")
      .select(
        "id,slug,title,summary,content,image_url,status,published_at,club_id"
      )
      .eq("club_id", club.id)
      .eq("id", annKey)
      .limit(1)
      .maybeSingle<Ann>();
    if (byId) annRow = byId;
  }

  if (!annRow) return notFound();

  // 3️⃣ Durum rozet rengi
  const badge =
    (annRow.status || "").toLowerCase().includes("yayın") ||
    (annRow.status || "").toLowerCase().includes("publish")
      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
      : "bg-gray-100 text-gray-700 ring-1 ring-gray-200";

  // 4️⃣ Render
  return (
    <div className="mx-auto max-w-5xl">
      {/* Breadcrumb */}
      <nav className="mb-4 text-sm text-gray-600">
        <Link
          href={`/kulupler/${club.slug}?tab=duyurular`}
          className="hover:underline"
        >
          Duyurular
        </Link>{" "}
        / <span className="text-gray-900">{annRow.title}</span>
      </nav>

      {/* Ana Kart */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-200">
        {/* Kapak görseli */}
        {annRow.image_url ? (
          <div className="w-full bg-gray-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={annRow.image_url}
              alt={annRow.title}
              className="h-auto w-full object-cover md:aspect-[16/6]"
              referrerPolicy="no-referrer"
            />
          </div>
        ) : null}

        {/* İçerik */}
        <div className="p-6 md:p-8">
          <div className="mb-3 flex items-center gap-3">
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium ring-1 ring-gray-200">
              KULÜP
            </span>
            {annRow.published_at ? (
              <span className="text-xs text-gray-500">
                {fmtDate(annRow.published_at)}
              </span>
            ) : null}
            {annRow.status ? (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge}`}
              >
                {annRow.status}
              </span>
            ) : null}
          </div>

          <h1 className="mb-3 text-2xl font-bold tracking-tight md:text-[26px]">
            {annRow.title}
          </h1>

          {annRow.summary ? (
            <p className="mb-4 text-base leading-relaxed text-gray-700">
              {annRow.summary}
            </p>
          ) : null}

          <article className="prose max-w-none prose-p:leading-relaxed prose-li:leading-relaxed">
            {annRow.content ? (
               
              <div dangerouslySetInnerHTML={{ __html: annRow.content }} />
            ) : (
              <p>İçerik yakında eklenecek.</p>
            )}
          </article>

          {/* Alt Butonlar */}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/kulupler/${club.slug}?tab=duyurular`}
              className="inline-flex h-9 items-center rounded-md border px-4 hover:bg-gray-50"
            >
              Kulüp duyurularına dön
            </Link>

            <PrintButton className="inline-flex h-9 items-center rounded-md bg-red-600 px-4 text-white hover:bg-red-700">
              PDF indir
            </PrintButton>
          </div>
        </div>
      </div>
    </div>
  );
}
