// src/app/turnuvalar/[slug]/_sections/MediaSectionClient.tsx
"use client";

import { useEffect, useMemo, useState } from "react";

// Lightbox
import "yet-another-react-lightbox/styles.css";
import Lightbox from "yet-another-react-lightbox";

// İsteğe bağlı eklentiler
import Captions from "yet-another-react-lightbox/plugins/captions";
import Thumbnails from "yet-another-react-lightbox/plugins/thumbnails";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/plugins/thumbnails.css";

type Media = {
  id: string;
  title: string | null;
  url: string;
  type: string | null;
  source: string | null;
  published_at: string | null;
};

export default function MediaSectionClient({ tournamentId }: { tournamentId: string }) {
  const [items, setItems] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);

  // Lightbox state
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let alive = true;
    const ac = new AbortController();

    (async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/tournaments/${tournamentId}/media`, { signal: ac.signal });
        const d = await res.json();
        if (!alive) return;
        setItems(Array.isArray(d?.items) ? d.items : []);
      } catch (_) {
        if (!alive) return;
        setItems([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
      ac.abort();
    };
  }, [tournamentId]);

  const slides = useMemo(
    () =>
      items.map((m) => ({
        src: m.url,
        title: m.source ?? "TMTF",
        description: m.title ?? "",
      })),
    [items]
  );

  if (loading) {
    return (
      <div className="rounded-2xl bg-white p-6 text-gray-600 ring-1 ring-gray-200">
        Yükleniyor…
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-6 text-gray-600 ring-1 ring-gray-200">
        Medya bulunamadı.
      </div>
    );
  }

  return (
    <>
      {/* Grid */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((m, i) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setIndex(i);
              setOpen(true);
            }}
            className="group overflow-hidden rounded-2xl bg-white text-left ring-1 ring-gray-200 transition hover:shadow-md"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={m.url}
              alt={m.title ?? "Medya"}
              className="aspect-[16/9] w-full object-cover transition group-hover:scale-[1.02]"
              referrerPolicy="no-referrer"
            />
            <div className="p-3">
              <div className="text-xs text-gray-500">
                {m.source ?? "TMTF"} • {fmtDate(m.published_at)}
              </div>
              <div className="line-clamp-1 font-medium">{m.title ?? "Medya"}</div>
            </div>
          </button>
        ))}
      </div>

      {/* Lightbox */}
      <Lightbox
        open={open}
        close={() => setOpen(false)}
        index={index}
        slides={slides}
        carousel={{ finite: false }}
        plugins={[Captions, Thumbnails, Zoom]}
        thumbnails={{ border: 0, vignette: false }}
        render={{
          slideFooter: ({ slide }) => (
            <div className="p-3 text-sm">
              {slide.title && <div className="mb-0.5 font-medium">{slide.title}</div>}
              {slide.description && <div className="text-gray-300">{slide.description}</div>}
            </div>
          ),
        }}
      />
    </>
  );
}

function fmtDate(d?: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}
