// components/panel/QuickActions.tsx
import * as React from "react";

type Item = {
  label: string;
  href: string;
  icon?: React.ReactNode; // emoji ya da <svg> verebiliriz
};

type Props = { items: Item[]; title?: string };

export default function QuickActions({ items, title = "Hızlı İşlemler" }: Props) {
  return (
    <div className="rounded-2xl border bg-white/80 p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-orange-100 text-orange-600">⚡</span>
        {title}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
        {items.map((it) => (
          <a
            key={it.href}
            href={it.href}
            className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm hover:bg-gray-50"
          >
            <span className="flex items-center gap-2">
              {it.icon && <span>{it.icon}</span>}
              <span className="font-medium text-gray-800">{it.label}</span>
            </span>
            <span aria-hidden className="text-gray-400">→</span>
          </a>
        ))}
      </div>
    </div>
  );
}
