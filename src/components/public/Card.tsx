// src/components/public/Card.tsx
import Link from "next/link";

type Props = {
  title: string;
  subtitle?: string;
  meta?: string;
  href?: string;
  right?: React.ReactNode;
};

export default function Card({ title, subtitle, meta, href, right }: Props) {
  const Inner = (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-200 p-5 hover:shadow-md transition">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold leading-tight">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-sm text-gray-600">{subtitle}</p> : null}
        </div>
        {right ? <div className="shrink-0">{right}</div> : null}
      </div>
      {meta ? <p className="mt-3 text-xs text-gray-500">{meta}</p> : null}
    </div>
  );
  return href ? <Link href={href}>{Inner}</Link> : Inner;
}
