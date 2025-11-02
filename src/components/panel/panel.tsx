"use client";

import Link from "next/link";
import * as React from "react";

import { cn } from "@/lib/utils"; // varsa; yoksa className birleştirici ekleyebilirsin

/* ────────────────────────────────────────────────────────── */
/* Header (breadcrumb + title + optional actions)             */
/* ────────────────────────────────────────────────────────── */
export function PanelHeader({
  breadcrumb,
  title,
  actions,
  className,
}: {
  breadcrumb?: React.ReactNode;
  title: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6", className)}>
      {breadcrumb && (
        <nav className="mb-2 text-sm text-gray-500">
          {breadcrumb}
        </nav>
      )}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {actions}
      </div>
    </header>
  );
}

/* ────────────────────────────────────────────────────────── */
/* Bölüm kapsayıcısı                                          */
/* ────────────────────────────────────────────────────────── */
export function PanelSection({
  title,
  icon,
  children,
  className,
  subtle = false,
}: {
  title?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** gradient arka plan */
  subtle?: boolean;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border p-6 shadow-sm",
        subtle && "bg-gradient-to-br from-blue-50 to-white",
        !subtle && "bg-white",
        className
      )}
    >
      {title ? (
        <div className="mb-4 flex items-center gap-2 border-b pb-2">
          {icon ? (
            <div className="flex h-6 w-6 items-center justify-center rounded bg-blue-100 text-blue-600">
              {icon}
            </div>
          ) : null}
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
        </div>
      ) : null}
      {children}
    </section>
  );
}

/* ────────────────────────────────────────────────────────── */
/* İstatistik kartı                                           */
/* ────────────────────────────────────────────────────────── */
export function StatCard({
  label,
  value,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border bg-white p-5 shadow-sm">
      <div className="text-sm text-gray-500">{label}</div>
      <div className="mt-1 text-3xl font-bold text-gray-800">{value}</div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────── */
/* Bilgi listesi (dt/dd grid)                                 */
/* ────────────────────────────────────────────────────────── */
export function InfoList({
  rows,
  twoCols = true,
}: {
  rows: Array<{ dt: React.ReactNode; dd: React.ReactNode }>;
  twoCols?: boolean;
}) {
  return (
    <dl
      className={cn(
        "gap-y-2 text-sm",
        twoCols ? "grid grid-cols-2" : "space-y-2"
      )}
    >
      {rows.map((r, i) => (
        <React.Fragment key={i}>
          <dt className="text-gray-500">{r.dt}</dt>
          <dd className="text-gray-900">{r.dd}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

/* ────────────────────────────────────────────────────────── */
/* Aksiyon ızgarası (buton kartlar)                           */
/* ────────────────────────────────────────────────────────── */
export function ActionGrid({
  items,
  columns = 2,
}: {
  items: Array<{ href: string; label: string; icon?: React.ReactNode }>;
  columns?: 2 | 3 | 4;
}) {
  const colCls =
    columns === 4
      ? "sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
      : columns === 3
      ? "sm:grid-cols-2 md:grid-cols-3"
      : "sm:grid-cols-2";

  return (
    <div className={cn("grid gap-3", colCls)}>
      {items.map((it) => (
        <Link
          key={it.href + it.label}
          href={it.href}
          className="rounded-lg border border-blue-100 bg-white px-4 py-3 text-center text-sm font-medium text-blue-700 shadow-xs transition hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-200"
        >
          <span className="mr-1 inline-block">{it.icon}</span>
          {it.label}
        </Link>
      ))}
    </div>
  );
}
