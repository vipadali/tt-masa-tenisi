import type { LucideIcon } from "lucide-react";
import * as React from "react";

type Props = {
  label: string;
  value: number | string;
  hint?: string;
  icon?: LucideIcon; // ikon opsiyonel
};

export function StatCard({ label, value, hint, icon: Icon }: Props) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="absolute right-0 top-0 h-24 w-24 -translate-y-6 translate-x-6 rounded-full bg-gradient-to-br from-red-50 to-red-100 opacity-60" />
      <div className="relative z-10 flex items-start gap-3">
        {Icon && (
          <div className="mt-0.5 rounded-xl border border-red-100 bg-red-50/80 p-2">
            <Icon className="h-5 w-5 text-red-600" />
          </div>
        )}
        <div className="flex-1">
          <div className="text-xs font-medium uppercase tracking-wide text-gray-500">
            {label}
          </div>
          <div className="mt-1 text-3xl font-bold leading-tight text-gray-900">
            {value}
          </div>
          {hint && <div className="mt-1 text-xs text-gray-500">{hint}</div>}
        </div>
      </div>
    </div>
  );
}

export default StatCard;
