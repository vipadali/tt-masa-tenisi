import "./globals.css";
import Link from "next/link";

import HeaderAuth from "@/components/HeaderAuth";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Masa Tenisi Platformu",
  description: "Turnuvalar, Klasman, Duyurular ve Yönetim Panelleri",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createRSCClient();
  const { data } = await supabase.auth.getUser();
  const user = data?.user ?? null;

  return (
    <html lang="tr">
      <body className="min-h-screen bg-gray-50 text-gray-900">
        <div className="h-2 w-full bg-blue-800" />

        <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6">
            <Link href="/" className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white font-bold">TT</span>
              <span className="text-lg font-semibold">Masa Tenisi Platformu</span>
            </Link>

            <nav className="hidden md:flex items-center gap-6 text-sm">
              <Link className="hover:underline" href="/turnuvalar">Turnuvalar</Link>
              <Link className="hover:underline" href="/clubs">Kulüpler</Link>
              <Link className="hover:underline" href="/announcements">Duyurular</Link>
              <Link className="hover:underline" href="/ui">Sporcular</Link>
              <Link className="hover:underline" href="/panel">Panel</Link>
            </nav>

            <div className="flex items-center gap-3">
              <form action="/search" className="hidden md:block">
                <input
                  name="q"
                  placeholder="Ara..."
                  className="h-10 w-64 rounded-md border border-gray-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </form>

              {/* kullanıcı butonu (client) */}
              <HeaderAuth initialUser={user} />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-6 py-10">{children}</main>

        <footer className="border-t bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-10 px-6 py-12 md:grid-cols-4">
            <div>
              <h4 className="mb-3 font-semibold">Platform</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><Link href="/about" className="hover:underline">Hakkımızda</Link></li>
                <li><Link href="/contact" className="hover:underline">İletişim</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-3 font-semibold">Modüller</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><Link href="/tournaments" className="hover:underline">Turnuvalar</Link></li>
                <li><Link href="/rankings" className="hover:underline">Klasman</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-3 font-semibold">Destek</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><Link href="/kvkk" className="hover:underline">KVKK</Link></li>
                <li><Link href="/privacy" className="hover:underline">Gizlilik</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-3 font-semibold">Sosyal</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                {/* Dış linkler <a> olarak bırakıldı */}
                <li><a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="hover:underline">Instagram</a></li>
                <li><a href="https://x.com" target="_blank" rel="noopener noreferrer" className="hover:underline">X</a></li>
                <li><a href="https://youtube.com" target="_blank" rel="noopener noreferrer" className="hover:underline">YouTube</a></li>
              </ul>
            </div>
          </div>
          <div className="pb-10 text-center text-xs text-gray-500">© 2025 Masa Tenisi Platformu</div>
        </footer>
      </body>
    </html>
  );
}
