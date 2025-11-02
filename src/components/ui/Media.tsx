// src/components/ui/Media.tsx
/* Görselleri oran/odak kontrollü render etmek için küçük yardımcılar */

type BaseImgProps = {
  src?: string | null;
  alt: string;
  className?: string;
  // object-position CSS değeri: "50% 25%" gibi
  focus?: string;
  // Bazı sunucular referer engelliyor, bunu kapatmak için:
  referrerPolicy?: React.ImgHTMLAttributes<HTMLImageElement>["referrerPolicy"];
};

export function Cover({
  src,
  alt,
  ratio = "aspect-[16/5]",
  className = "",
  focus = "50% 50%",
  referrerPolicy = "no-referrer",
}: BaseImgProps & { ratio?: string }) {
  return (
    <div className={`${ratio} relative w-full bg-gray-100 overflow-hidden`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          className={`absolute inset-0 h-full w-full object-cover ${className}`}
          style={{ objectPosition: focus }}
          referrerPolicy={referrerPolicy}
          loading="lazy"
        />
      ) : null}
    </div>
  );
}

export function Avatar({
  src,
  alt,
  size = 72,
  rounded = "rounded-xl",
  ring = "ring-1 ring-gray-200",
  focus = "50% 5%",
  gender,
}: {
  src?: string | null;
  alt: string;
  size?: number;
  rounded?: string;
  ring?: string;
  focus?: string;
  gender?: string | null; // "MALE" | "FEMALE" | null
}) {
  const noPhoto = !src;
  const isMale = gender === "MALE";
  const isFemale = gender === "FEMALE";

  const bg =
    noPhoto && isMale ? "bg-blue-50"
    : noPhoto && isFemale ? "bg-pink-50"
    : "bg-gray-100";

  return (
    <div
      className={`shrink-0 ${rounded} ${ring} overflow-hidden aspect-square flex items-center justify-center ${bg}`}
      style={{ width: size, height: size }}
    >
      {noPhoto ? (
        // inline SVG (cinsiyete göre)
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          className={`w-9 h-9 ${isFemale ? "text-pink-500" : isMale ? "text-blue-500" : "text-gray-400"}`}
          fill="currentColor"
        >
          {/* kafa */}
          <circle cx="12" cy="8" r="4" />
          {/* gövde */}
          <path d="M4 20c0-3.31 3.58-6 8-6s8 2.69 8 6v2H4v-2z" />
          {/* küçük işaret: ♂ / ♀ */}
          {isMale && (
            <path d="M17.5 6.5h-2v-2h4v4h-2V7.9l-2.1 2.1-1.4-1.4L17.5 6.5z" />
          )}
          {isFemale && (
            <>
              <circle cx="18" cy="6" r="2" />
              <path d="M18 9v2h2v2h-2v2h-2v-2h-2v-2h2V9h2z" />
            </>
          )}
        </svg>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-cover"
          style={{ objectPosition: focus }}
          referrerPolicy="no-referrer"
          loading="lazy"
        />
      )}
    </div>
  );
}




export function LogoBox({
  src,
  alt,
  size = 64,
  rounded = "rounded-xl",
  ring = "ring-1 ring-gray-200",
  referrerPolicy = "no-referrer",
}: BaseImgProps & { size?: number; rounded?: string; ring?: string }) {
  return (
    <div
      className={`shrink-0 ${rounded} ${ring} bg-white overflow-hidden`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src || "/logo-placeholder.png"}
        alt={alt}
        className="h-full w-full object-contain p-1"
        referrerPolicy={referrerPolicy}
        loading="lazy"
      />
    </div>
  );
}

export function Poster({
  src,
  alt,
  ratio = "aspect-[16/9]",
  rounded = "rounded-md",
  focus = "50% 50%",
  referrerPolicy = "no-referrer",
}: BaseImgProps & { ratio?: string; rounded?: string }) {
  return (
    <div className={`${ratio} relative w-full bg-gray-100 overflow-hidden ${rounded}`}>
      { }
      {src ? (
        <img
          src={src}
          alt={alt}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: focus }}
          referrerPolicy={referrerPolicy}
          loading="lazy"
        />
      ) : null}
    </div>
  );
}
