"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const isActive = pathname?.startsWith(href);
  return (
    <Link
      href={href}
      className={[
        "rounded-md px-2.5 py-1 text-sm transition",
        isActive ? "text-red-700" : "text-gray-700 hover:text-gray-900",
      ].join(" ")}
    >
      {children}
    </Link>
  );
}

export default function TopBar() {
  return (
    <header
      className="
        sticky top-0 z-40 w-full border-b bg-white/95 backdrop-blur
        supports-[backdrop-filter]:bg-white/80
      "
    >
      {/* Sabit yükseklik: h-16 (64px). İç satırı da aynı yüksekliğe align edin. */}
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-6">
        {/* Logo + başlık */}
        <Link href="/" className="flex items-center gap-2">
          {/* TT kırmızı daire logosu (placeholder). Kendi görselin varsa onu koy. */}
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white">
            TT
          </div>
          <span className="text-base font-semibold text-gray-900">Masa Tenisi Platformu</span>
        </Link>

        {/* Ana menü */}
        <nav className="ml-4 hidden items-center gap-2 md:flex">
          <NavLink href="/turnuvalar">Turnuvalar</NavLink>
          <NavLink href="/klasman">Klasman</NavLink>
          <NavLink href="/duyurular">Duyurular</NavLink>
          <NavLink href="/ui-kit">UI Kit</NavLink>
          <NavLink href="/panel">Panel</NavLink>
        </nav>

        {/* Arama + profil */}
        <div className="ml-auto flex items-center gap-3">
          <input
            placeholder="Ara..."
            className="
              h-10 w-64 rounded-lg border border-gray-300 bg-white px-3 text-sm
              outline-none transition focus:border-red-500 max-sm:hidden
            "
          />
          <button
            className="
              inline-flex h-10 items-center gap-2 rounded-full border border-gray-200 bg-white
              px-2 pr-3 text-sm font-medium text-gray-800 shadow-sm
            "
          >
            <span className="h-8 w-8 overflow-hidden rounded-full ring-1 ring-gray-200">
              {/* İstersen burada <Image src=... /> kullan */}
              <Image
                src="https://via.placeholder.com/32"
                width={32}
                height={32}
                alt=""
              />
            </span>
            <span className="pr-0.5">Sukran Adali</span>
          </button>
        </div>
      </div>
    </header>
  );
}
