// src/app/page.tsx
import Link from "next/link";

export default function HomePage() {
  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-200 p-8 sm:p-12">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-8">
          <div className="flex-1">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              Türkiye Masa Tenisi Platformu
            </h1>
            <p className="mt-3 text-gray-600">
              Turnuvalar, Klasman, Kulüpler ve daha fazlası. Resmî kategoriler ve
              kullanıcı dostu arayüzle tek noktadan takip edin.
            </p>

            <div className="mt-6 flex gap-3">
              <Link
                href="/turnuvalar"
                className="inline-flex items-center rounded-xl bg-red-600 px-4 py-2 text-white hover:bg-red-700"
              >
                Turnuvaları Gör
              </Link>
              <Link
                href="/kulupler"
                className="inline-flex items-center rounded-xl border px-4 py-2 hover:bg-gray-50"
              >
                Kulüpleri Keşfet
              </Link>
            </div>
          </div>

          <div className="w-full md:w-80">
            <div className="aspect-video w-full rounded-xl bg-gradient-to-br from-red-600/10 to-blue-600/10 ring-1 ring-gray-200" />
          </div>
        </div>
      </section>

      {/* Hızlı kutular */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[
          { title: "Turnuvalar", desc: "Yaklaşan & geçmiş organizasyonlar", href: "/tournaments" },
          { title: "Klasman", desc: "Kategori ve yaş grubu bazında sıralamalar", href: "/rankings" },
          { title: "Kulüpler", desc: "Tüm kulüpler ve profilleri", href: "/clubs" },
        ].map((c) => (
          <Link
            key={c.title}
            href={c.href}
            className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-200 p-6 hover:shadow-md transition"
          >
            <h3 className="font-semibold">{c.title}</h3>
            <p className="mt-1 text-sm text-gray-600">{c.desc}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
