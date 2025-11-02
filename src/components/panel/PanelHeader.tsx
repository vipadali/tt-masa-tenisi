import Link from "next/link";
import * as React from "react";

type Crumb = { href: string; label: string };
type Props = {
  title: string;
  breadcrumbs?: Crumb[];
  tabs?: React.ReactNode;   // sekmeler
  actions?: React.ReactNode; // sağ buton alanı
};

export default function PanelHeader({ title, breadcrumbs = [], tabs, actions }: Props) {
  return (
    <header className="mb-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {breadcrumbs.length > 0 && (
            <nav className="mb-1 text-sm text-gray-500">
              {breadcrumbs.map((b, i) => (
                <span key={b.href}>
                  <Link className="hover:text-gray-700" href={b.href}>
                    {b.label}
                  </Link>
                  {i < breadcrumbs.length - 1 && (
                    <span className="px-2 text-gray-300">/</span>
                  )}
                </span>
              ))}
            </nav>
          )}
          <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>

      {tabs && (
        <div className="mt-3 border-b border-gray-200">
          <div className="-mb-px flex flex-wrap gap-2">{tabs}</div>
        </div>
      )}
    </header>
  );
}
