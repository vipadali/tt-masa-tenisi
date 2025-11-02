// src/components/HeaderAuth.tsx
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type MinimalUser = {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

function pickAvatarUrl(u: MinimalUser | null): string | null {
  const m = (u?.user_metadata ?? {}) as Record<string, unknown>;
  return (
    (m["picture"] as string | undefined) || // Google
    (m["avatar_url"] as string | undefined) || // GitHub/diğerleri
    (m["avatarUrl"] as string | undefined) ||
    (m["picture_url"] as string | undefined) || // bazı sağlayıcılar
    null
  );
}

function pickDisplayName(u: MinimalUser | null): string {
  const m = (u?.user_metadata ?? {}) as Record<string, unknown>;
  return (
    (m["full_name"] as string | undefined) ||
    (m["name"] as string | undefined) ||
    u?.email ||
    "Kullanıcı"
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "K";
}

export default function HeaderAuth({ initialUser }: { initialUser: MinimalUser | null }) {
  // mount sonrası göster -> SSR/CSR farklarında hydration uyarısı olmaz
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 0); // senkron state set etmeyi ertele
    return () => clearTimeout(t);
  }, []);

  if (!mounted) {
    return (
      <div className="h-10 w-[140px] animate-pulse rounded-full border border-gray-300 bg-white/70" />
    );
  }

  if (!initialUser) {
    return (
      <Link
        href="/login"
        className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50"
      >
        Giriş
      </Link>
    );
  }

  const name = pickDisplayName(initialUser);
  const avatarUrl = pickAvatarUrl(initialUser);

  return (
    <details className="relative">
      <summary className="list-none flex h-10 cursor-pointer items-center gap-2 rounded-full border border-gray-300 bg-white px-2 pr-3 hover:bg-gray-50">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl}
            alt={name}
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-full object-cover"
          />
        ) : (
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold">
            {initials(name)}
          </span>
        )}
        <span className="hidden text-sm sm:inline">{name}</span>
      </summary>

      <div className="absolute right-0 z-20 mt-2 w-48 rounded-lg border bg-white p-2 shadow-lg">
        <Link href="/profile" className="block rounded px-2 py-1.5 text-sm hover:bg-gray-50">
          Profil
        </Link>
        <form action="/logout" method="post">
          <button className="mt-1 w-full rounded px-2 py-1.5 text-left text-sm hover:bg-gray-50">
            Çıkış yap
          </button>
        </form>
      </div>
    </details>
  );
}
