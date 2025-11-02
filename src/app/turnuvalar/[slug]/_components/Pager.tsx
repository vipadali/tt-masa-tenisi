type PagerProps = {
  total: number;
  page: number;
  pageSize: number;
  makeHref: (p: number) => string;
  className?: string;
};

export default function Pager({ total, page, pageSize, makeHref, className }: PagerProps) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, start + 4);
  const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);

  return (
    <div className={`flex items-center justify-between px-4 py-3 border-t text-sm ${className ?? ""}`}>
      <div className="text-gray-600">
        Toplam: <b>{total}</b> • Sayfa {page}/{totalPages}
      </div>
      <div className="flex items-center gap-1">
        <a
          href={makeHref(Math.max(1, page - 1))}
          className={`px-3 h-8 inline-flex items-center rounded-md border ${
            page <= 1 ? "pointer-events-none opacity-50" : "hover:bg-red-50/50 border-gray-200"
          }`}
        >
          ‹ Önceki
        </a>
        {pages.map((p) => (
          <a
            key={p}
            href={makeHref(p)}
            className={`px-3 h-8 inline-flex items-center rounded-md border ${
              p === page ? "bg-red-600 text-white border-red-600" : "hover:bg-red-50/50 border-gray-200"
            }`}
          >
            {p}
          </a>
        ))}
        <a
          href={makeHref(Math.min(totalPages, page + 1))}
          className={`px-3 h-8 inline-flex items-center rounded-md border ${
            page >= totalPages ? "pointer-events-none opacity-50" : "hover:bg-red-50/50 border-gray-200"
          }`}
        >
          Sonraki ›
        </a>
      </div>
    </div>
  );
}
