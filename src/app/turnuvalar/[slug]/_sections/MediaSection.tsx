import { getClient } from "../_lib/supa";
import type { Tournament } from "../_lib/types";

// basit TR tarih
const fmtDate = (d?: string | null) =>
  d
    ? new Date(d).toLocaleDateString("tr-TR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "";

type Media = {
  id: string;
  title: string | null;
  url: string;
  type: "photo" | "video" | "other" | null;
  source: string | null;
  published_at: string | null;
  created_at?: string | null;
};

const isImageUrl = (u: string) => /\.(jpe?g|png|webp|gif)$/i.test(u);

export default async function MediaSection({ t }: { t: Tournament }) {
  const supabase = await getClient();

  const { data } = await supabase
    .from("tournament_media")
    .select("id, title, url, type, source, published_at, created_at")
    .eq("tournament_id", t.id)
    .order("published_at", { ascending: false })
    .order("created_at", { ascending: false });

  const items: Media[] = (data ?? []) as Media[];

  if (!items.length) {
    return (
      <div className="bg-white rounded-2xl ring-1 ring-gray-200 p-6 text-gray-600">
        Medya kaydı bulunamadı.
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((m) => {
        const title = m.title?.trim() || "Medya";
        const when = fmtDate(m.published_at ?? m.created_at ?? null);
        const badge =
          (m.type === "photo" && "Fotoğraf") ||
          (m.type === "video" && "Video") ||
          "Medya";

        return (
          <a
            key={m.id}
            href={m.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group block bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 overflow-hidden hover:shadow-md transition"
          >
            {/* Thumbnail (sadece resim linklerinde) */}
            {isImageUrl(m.url) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={m.url}
                alt={title}
                loading="lazy"
                className="w-full aspect-[4/3] object-cover bg-gray-100"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full aspect-[4/3] bg-gray-50 flex items-center justify-center text-gray-400 text-sm">
                {badge}
              </div>
            )}

            <div className="p-4">
              <div className="flex items-center gap-2 text-xs text-gray-600 mb-1">
                {m.source ? (
                  <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">
                    {m.source}
                  </span>
                ) : null}
                {badge ? (
                  <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200">
                    {badge}
                  </span>
                ) : null}
                {when ? <span className="text-gray-500">{when}</span> : null}
              </div>

              <div className="font-medium line-clamp-2 group-hover:underline">
                {title}
              </div>

              <div className="mt-1 text-xs text-gray-500 break-all line-clamp-1">
                {m.url}
              </div>
            </div>
          </a>
        );
      })}
    </div>
  );
}
