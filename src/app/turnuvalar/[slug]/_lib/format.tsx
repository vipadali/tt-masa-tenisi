// src/app/turnuvalar/[slug]/_lib/format.tsx

/** Küçük rozet/chip */
export function chip(txt: string) {
  return (
    <span className="px-2 py-0.5 rounded-full bg-gray-100 ring-1 ring-gray-200 text-xs">
      {txt}
    </span>
  );
}

/** Tekil tarih (UTC; SSR/Client uyumlu) */
export function fmtDate(d?: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC", // hydration farklarını engeller
  });
}

/** Kısa tarih (UTC) */
export function fmtDateShort(d?: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("tr-TR", {
    timeZone: "UTC",
  });
}

/** Başlangıç—Bitiş (UTC) */
export function fmtDateRange(s?: string | null, e?: string | null) {
  if (!s && !e) return "";
  const f = (x: string) =>
    new Date(x).toLocaleDateString("tr-TR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  if (s && e) return `${f(s)} — ${f(e)}`;
  return s ? f(s) : f(e!);
}

/** Kısa/uzun bölüm (division) etiketleri ve ikon */
export const divisionLabel = (d?: string | null) =>
  d === "WOMEN" ? "Kız" : d === "MEN" ? "Erkek" : d === "MIXED" ? "Karma" : "—";

export const divisionLabelLong = (d?: string | null) =>
  d === "WOMEN" ? "Kızlar" : d === "MEN" ? "Erkekler" : d === "MIXED" ? "Karma" : "—";

export const divisionIcon = (d?: string | null) => (
  <span className="text-[13px]">{d === "WOMEN" ? "🚺" : d === "MEN" ? "🚹" : "⚧"}</span>
);

/** "3-2", "11:9" gibi skor pars edilir */
export const wlParseScore = (s?: string | null): { a: number; b: number } | null => {
  if (!s) return null;
  const m = s.match(/^\s*(\d+)\s*[-:]\s*(\d+)\s*$/);
  if (!m) return null;
  return { a: +m[1], b: +m[2] };
};

/** TR-normalize (arama için) */
export const foldTR = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
