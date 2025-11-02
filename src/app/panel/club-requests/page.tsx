// src/app/panel/club-requests/page.tsx
import Link from "next/link";

import { ApproveForm, RejectForm, DeleteButton } from "./widgets";

import { createRSCClient } from "@/lib/supabase/server";

type Search = {
  q?: string;
  status?: "PENDING" | "APPROVED" | "REJECTED";
  from?: string; // YYYY-MM-DD
  to?: string;   // YYYY-MM-DD
  page?: string; // 1-based
};

type RequestRow = {
  id: string;
  requested_name: string;
  requested_slug: string;
  city: string | null;
  district: string | null;
  phone: string | null;
  email: string | null;
  about: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requester_id: string;
  created_at: string;

  applicant_full_name: string | null;
  applicant_role: string | null;
  website_url: string | null;
  proof_object_path: string | null;
};

export default async function ClubRequestsPanelPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const supabase = await createRSCClient();

  // -------- Auth --------
  const {
    data: { user },
    error: uErr,
  } = await supabase.auth.getUser();
  if (uErr || !user) {
    return <div className="p-6 text-sm text-muted-foreground">Giriş yapmalısınız.</div>;
  }

  // -------- SA guard --------
  let isSA = false;
  const { data: rpcData } = await supabase.rpc("is_super_admin");
  if (rpcData === true) {
    isSA = true;
  } else {
    const { data: roles } = await supabase
      .from("user_system_roles")
      .select("role_key")
      .eq("user_id", user.id)
      .limit(10);
    isSA = (roles ?? []).some((r) => (r.role_key ?? "").toLowerCase() === "superadmin");
  }
  if (!isSA) {
    return <div className="p-6 text-sm text-muted-foreground">Bu sayfa sadece SuperAdmin içindir.</div>;
  }

  // -------- Filters --------
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const status = (sp.status ?? "").trim();
  const from = (sp.from ?? "").trim();
  const to = (sp.to ?? "").trim();
  const page = Math.max(parseInt(sp.page ?? "1", 10) || 1, 1);
  const pageSize = 20;
  const fromIdx = (page - 1) * pageSize;
  const toIdx = fromIdx + pageSize - 1;

  // -------- Query --------
  let base = supabase
    .from("club_requests")
    .select(
      "id, requested_name, requested_slug, city, district, phone, email, about, status, requester_id, created_at, applicant_full_name, applicant_role, website_url, proof_object_path",
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (q) {
    base = base.or(
      [
        `requested_name.ilike.%${q}%`,
        `requested_slug.ilike.%${q}%`,
        `email.ilike.%${q}%`,
        `phone.ilike.%${q}%`,
        `applicant_full_name.ilike.%${q}%`,
        `applicant_role.ilike.%${q}%`,
        `city.ilike.%${q}%`,
        `district.ilike.%${q}%`,
      ].join(",")
    );
  }
  if (status) base = base.eq("status", status);
  if (from) base = base.gte("created_at", `${from}T00:00:00.000Z`);
  if (to) base = base.lte("created_at", `${to}T23:59:59.999Z`);

  const { data, error, count } = await base.range(fromIdx, toIdx);
  if (error) {
    return <div className="p-6 text-red-600 text-sm">Hata: {error.message}</div>;
  }

  const total = count ?? 0;
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);

  // signed URL üret (varsa)
  const enriched = await Promise.all(
    (data as RequestRow[]).map(async (r) => {
      let proofUrl: string | null = null;
      if (r.proof_object_path) {
        const signed = await supabase.storage
          .from("club_request_proofs")
          .createSignedUrl(r.proof_object_path, 60);
        proofUrl = signed.data?.signedUrl ?? null;
      }
      return { ...r, proofUrl };
    })
  );

  // helper for pagination links
  const qs = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    params.set("page", String(p));
    return `/panel/club-requests?${params.toString()}`;
  };

  return (
    <div className="space-y-5 p-6">
      <h1 className="text-xl font-semibold">Kulüp Talepleri</h1>

      {/* Filter bar */}
      <form action="/panel/club-requests" className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-200">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <input
            name="q"
            defaultValue={q}
            placeholder="Ad / slug / kişi / e-posta / telefon / şehir"
            className="h-9 rounded-md border px-3 text-sm"
          />
          <select name="status" defaultValue={status} className="h-9 rounded-md border bg-white px-3 text-sm">
            <option value="">Durum (tümü)</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
          <input type="date" name="from" defaultValue={from} className="h-9 rounded-md border px-3 text-sm" />
          <input type="date" name="to" defaultValue={to} className="h-9 rounded-md border px-3 text-sm" />
          <div className="flex gap-2">
            <button type="submit" className="h-9 rounded-md bg-red-600 px-3 text-sm text-white">
              Uygula
            </button>
            <Link  href="/panel/club-requests" className="inline-flex h-9 items-center rounded-md border px-3 text-sm">
              Sıfırla
            </Link >
          </div>
        </div>
      </form>

      {/* Summary */}
      <div className="text-sm text-muted-foreground">
        Toplam <b>{total}</b> kayıt · Sayfa <b>{page}</b>/<b>{totalPages}</b>
      </div>

      {/* List */}
      {enriched.length === 0 ? (
        <div className="rounded-2xl border p-6 text-sm text-muted-foreground">Kayıt bulunamadı.</div>
      ) : (
        <div className="space-y-3">
          {enriched.map((r) => (
            <div key={r.id} className="rounded-2xl border p-4">
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <div className="font-medium">
                    {r.requested_name}{" "}
                    <span className="text-xs text-muted-foreground">({r.requested_slug})</span>
                  </div>

                  {/* Talep eden kişi / görev */}
                  <div className="text-xs text-muted-foreground">
                    Talep Eden: {r.applicant_full_name ?? "—"} {r.applicant_role ? `(${r.applicant_role})` : ""}
                    {r.website_url ? (
                      <>
                        {" · "}
                        <Link  href={r.website_url} className="underline" target="_blank" rel="noreferrer">
                          Web/Sosyal
                        </Link >
                      </>
                    ) : null}
                  </div>

                  {/* İletişim ve dosya */}
                  <div className="text-sm">
                    {[r.city, r.district, r.phone, r.email].filter(Boolean).join(" · ") || "—"}
                    {r.proofUrl ? (
                      <>
                        {" · "}
                        <Link  href={r.proofUrl} className="underline" target="_blank" rel="noreferrer">
                          Yetki Kanıtı
                        </Link >
                      </>
                    ) : null}
                  </div>

                  {r.about && <div className="mt-1 text-sm">{r.about}</div>}

                  <div className="mt-1 text-[12px] text-muted-foreground">
                    Talep: <time suppressHydrationWarning>{new Date(r.created_at).toLocaleString("tr-TR")}</time>
                  </div>
                </div>

                <span className="ml-auto rounded bg-gray-100 px-2 py-1 text-[11px]">{r.status}</span>
              </div>

              <div className="mt-3 flex items-center gap-3">
                {r.status === "PENDING" ? (
                  <>
                    <ApproveForm id={r.id} />
                    <RejectForm id={r.id} />
                  </>
                ) : null}
                <div className="ml-auto">
                  <DeleteButton id={r.id} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <a
            href={qs(Math.max(page - 1, 1))}
            className="rounded-md border px-3 py-1 text-sm"
            aria-disabled={page === 1}
          >
            ‹ Önceki
          </a>
          <span className="text-sm">
            Sayfa {page} / {totalPages}
          </span>
          <a
            href={qs(Math.min(page + 1, totalPages))}
            className="rounded-md border px-3 py-1 text-sm"
            aria-disabled={page === totalPages}
          >
            Sonraki ›
          </a>
        </div>
      )}
    </div>
  );
}
