// src/app/panel/turnuvalar/turnuva/[id]/layout.tsx
import Link from "next/link";

type LayoutProps = {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
};

type TabProps = { href: string; label: string; active?: boolean };

function Tab({ href, label, active }: TabProps) {
  return (
    <Link
      href={href}
      className={[
        "rounded-t-md border-b-2 px-3 py-2 text-sm transition",
        active
          ? "border-red-600 text-red-700"
          : "border-transparent text-gray-600 hover:border-gray-200 hover:text-gray-800",
      ].join(" ")}
      aria-current={active ? "page" : undefined}
    >
      {label}
    </Link>
  );
}

export default async function TournamentPanelLayout({ params, children }: LayoutProps) {
  const { id } = await params; // Next 15
  const base = `/panel/turnuvalar/turnuva/${id}`;

  return (
    <section className="space-y-4">
      <nav className="border-b border-gray-200">
        <div className="-mb-px flex flex-wrap gap-2">
          <Tab href={`${base}`} label="Özet" active />
          <Tab href={`${base}/players`} label="Katılımcı Listesi" />
          <Tab href={`${base}/matches`} label="Maçlar" />
          <Tab href={`${base}/rankings`} label="Sıralama" />
          <Tab href={`${base}/announcements`} label="Duyurular" />
          <Tab href={`${base}/settings`} label="Ayarlar" />
        </div>
      </nav>
      {children}
    </section>
  );
}
