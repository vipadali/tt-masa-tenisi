// src/components/ui/ImageShim.tsx
"use client";

import NextImage, { ImageProps as NextImageProps } from "next/image";
import { useMemo } from "react";

/**
 * <img> → <Image> geçiş köprüsü.
 * referrerPolicy dahil yaygın img props’larını destekler.
 */
type Props =
  // img attribute’larını al; sadece "src", "srcSet", "loading"ı dışla
  Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "loading"> &
  Partial<
    Pick<
      NextImageProps,
      "priority" | "quality" | "sizes" | "placeholder" | "blurDataURL"
    >
  > & {
    src: string;
    alt?: string;
    width?: number;
    height?: number;
    fill?: boolean;
    // Tipi netleştirelim:
    referrerPolicy?: React.HTMLAttributeReferrerPolicy;
  };

export default function ImageShim({
  src,
  alt = "",
  width,
  height,
  className,
  style,
  sizes,
  priority,
  quality,
  placeholder,
  blurDataURL,
  referrerPolicy,
  ...rest
}: Props) {
  const isRemote = typeof src === "string" && /^https?:\/\//i.test(src);

  // width/height verilmemişse fill moduna geç
  const useFill = useMemo(() => {
    if (typeof width === "number" && typeof height === "number") return false;
    return true;
  }, [width, height]);

  const common = {
    alt,
    className,
    style,
    sizes: sizes ?? (useFill ? "100vw" : undefined),
    priority,
    quality,
    placeholder,
    blurDataURL,
    referrerPolicy,
    // Remote URL’lerde optimize’ı şimdilik kapatıyoruz
    unoptimized: isRemote,
  } as const;

  if (useFill) {
    return (
      <span className="relative block" style={{ ...(style || {}), position: "relative" }}>
        <NextImage src={src} fill {...common} {...rest} />
      </span>
    );
  }
  return <NextImage src={src} width={width!} height={height!} {...common} {...rest} />;
}
