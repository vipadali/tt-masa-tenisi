"use client";

import Link from "next/link";
import * as React from "react";

import { cn } from "@/lib/utils"; // shadcn utils (small classnames merge)

export function PanelLayout({ children }: { children: React.ReactNode }) {
  return <div className="max-w-7xl mx-auto px-6 py-8">{children}</div>;
}

export function PanelHeader({
  title,
  breadcrumb,
  actions,
}: {
  title: string;
  breadcrumb?: { label: string; href?: string }[];
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-6">
      {!!breadcrumb?.length && (
        <nav className="mb-2 text-sm text-gray-500">
          {breadcrumb.map((b, i) => (
            <span key={i}>
              {b.href ? (
                <Link href={b.href} className="hover:text-gray-700">
                  {b.label}
                </Link>
              ) : (
                <span>{b.label}</span>
              )}
              {i < breadcrumb.length - 1 && <span className="mx-2">/</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {actions}
      </div>
    </header>
  );
}

export function StatGrid({ children }: { children: React.ReactNode }) {
  return (
    <section className="grid gap-4 lg:grid-cols-4 md:grid-cols-2 grid-cols-1">
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-2xl border bg-white p-4 shadow-sm", className)}>
      <div className="text-sm text-gray-500">{label}</div>
      <div className="mt-1 text-3xl font-bold text-gray-800">{value}</div>
      {hint ? <div className="mt-1 text-xs text-gray-500">{hint}</div> : null}
    </div>
  );
}

export function TabsNav({
  items,
  value,
}: {
  value: string;
  items: { key: string; label: string; href: string }[];
}) {
  return (
    <div role="tablist" className="mt-6 flex gap-1 border-b">
      {items.map((t) => {
        const selected = value === t.key;
        return (
          <Link
            key={t.key}
            role="tab"
            aria-selected={selected}
            href={t.href}
            className={cn(
              "px-3 py-2 text-sm font-medium text-gray-600 hover:text-blue-600",
              selected &&
                "text-gray-900 border-b-2 border-blue-600 hover:text-gray-900"
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}

export function PanelSection({
  title,
  children,
  className,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border bg-white p-5", className)}>
      {title && <div className="mb-3 text-base font-semibold">{title}</div>}
      {children}
    </section>
  );
}
