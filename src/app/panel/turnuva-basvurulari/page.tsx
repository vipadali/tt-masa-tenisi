// src/app/panel/turnuva-basvurulari/page.tsx
import { cookies } from "next/headers";

import { approveRequest, rejectRequest } from "./actions";

import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Turnuva Başvuruları" };

const PROOF_BUCKET = "tournament_request_proofs";

async function getFlash() {
  const store = await cookies();
  const raw = store.get("flash")?.value;
  if (!raw) return null;
  try {
    return JSON.parse(raw) as { type: "success" | "error"; text: string };
  } catch {
    return null;
  }
}

// Türkçe-duyarlı normalize
function normalizeTr(s: string) {
  return (s || "")
    .toLowerCase()
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ş", "s")
    .replaceAll("ı", "i")
    .replaceAll("ö", "o")
    .replaceAll("ç", "c")
    .replaceAll("â", "a")
    .replaceAll("ê", "e")
    .replaceAll("î", "i")
    .replaceAll("ô", "o")
    .replaceAll("û", "u");
}

export default async function RequestsPage({
  searchParams,
}: {
  // Next 15: Promise olarak gelir
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const status = (sp?.status ?? "PENDING").toUpperCase() as
    | "PENDING"
    | "APPROVED"
    | "REJECTED";
  const q = (sp?.q ?? "").trim();
  const qNorm = q ? normalizeTr(q) : "";

  const supabase = await createRSCClient();

  // Liste (RLS altında normal select)
  let query = supabase.from("tournament_requests").select("*").eq("status", status);
  if (qNorm) {
    // SQL tarafında oluşturduğumuz stored kolon: search_norm
    query = query.ilike("search_norm", `%${qNorm}%`);
  }
  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  // Signed URL'ler (kanıt dosyaları) – 10 dk geçerli
  const proofUrls: Record<string, string | null> = {};
  await Promise.all(
    (data ?? []).map(async (r: any) => {
      if (r.proof_object_path) {
        const { data: s, error: se } = await supabase.storage
          .from(PROOF_BUCKET)
          .createSignedUrl(r.proof_object_path, 60 * 10);
        proofUrls[r.id] = se ? null : s?.signedUrl ?? null;
      } else {
        proofUrls[r.id] = null;
      }
    })
  );

  // Sekme rozetleri için sayılar (3 ayrı COUNT)
  async function countByStatus(s: "PENDING" | "APPROVED" | "REJECTED") {
    const { count } = await supabase
      .from("tournament_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", s);
    return count ?? 0;
  }
  const [cPending, cApproved, cRejected] = await Promise.all([
    countByStatus("PENDING"),
    countByStatus("APPROVED"),
    countByStatus("REJECTED"),
  ]);
  const c = (s: "PENDING" | "APPROVED" | "REJECTED") =>
    s === "PENDING" ? cPending : s === "APPROVED" ? cApproved : cRejected;

  const flash = await getFlash();

  // ── Form Actions: Sadece FormData’yı ilet (redirect/revalidate actions.ts içinde)
  async function onApprove(formData: FormData) {
    "use server";
    await approveRequest(undefined, formData);
  }
  async function onReject(formData: FormData) {
    "use server";
    await rejectRequest(undefined, formData);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h1 className="text-xl font-semibold">Turnuva Başvuruları</h1>

        {/* Sekmeler */}
        <div className="flex gap-2">
          <a
            className={`px-3 py-1 rounded-xl border ${
              status === "PENDING" ? "bg-black text-white" : ""
            }`}
            href={`?status=PENDING${q ? `&q=${encodeURIComponent(q)}` : ""}`}
          >
            Bekleyen ({c("PENDING")})
          </a>
          <a
            className={`px-3 py-1 rounded-xl border ${
              status === "APPROVED" ? "bg-black text-white" : ""
            }`}
            href={`?status=APPROVED${q ? `&q=${encodeURIComponent(q)}` : ""}`}
          >
            Onaylanan ({c("APPROVED")})
          </a>
          <a
            className={`px-3 py-1 rounded-xl border ${
              status === "REJECTED" ? "bg-black text-white" : ""
            }`}
            href={`?status=REJECTED${q ? `&q=${encodeURIComponent(q)}` : ""}`}
          >
            Reddedilen ({c("REJECTED")})
          </a>
        </div>

        {/* Arama kutusu */}
        <form className="flex gap-2" method="get">
          <input type="hidden" name="status" value={status} />
          <input
            name="q"
            defaultValue={q}
            placeholder="Ad, şehir veya salon ara…"
            className="h-9 w-72 rounded-xl border px-3 text-sm outline-none focus:border-black"
          />
          <button className="h-9 rounded-xl border px-3">Ara</button>
          {q && (
            <a
              className="h-9 rounded-xl border px-3 flex items-center"
              href={`?status=${status}`}
            >
              Sıfırla
            </a>
          )}
        </form>
      </div>

      {flash && (
        <div
          className={`rounded-xl p-3 text-sm ${
            flash.type === "success"
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {flash.text}
        </div>
      )}

      <div className="rounded-xl border divide-y">
        {data?.length ? (
          data.map((r: any) => (
            <div key={r.id} className="p-4 grid md:grid-cols-6 gap-3 items-center">
              <div className="md:col-span-2">
                <div className="font-medium">{r.requested_name}</div>
                <div className="text-xs text-gray-600">
                  {r.city || "-"} · {r.venue || "-"}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {r.starts_at ? new Date(r.starts_at).toLocaleString() : "—"} —{" "}
                  {r.ends_at ? new Date(r.ends_at).toLocaleString() : "—"}
                </div>
                <div className="text-[11px] uppercase tracking-wide mt-1">
                  Durum: {r.status}
                </div>
              </div>

              <div className="text-sm">
                <div>{r.applicant_full_name || r.contact_name || "-"}</div>
                <div className="text-gray-600 text-xs">
                  {r.email || r.contact_email || "-"} · {r.phone || r.contact_phone || "-"}
                </div>
              </div>

              <div className="text-xs text-gray-600">
                <div>Tür: {r.type || "-"}</div>
                <div>Slug: {r.requested_slug || r.slug_generated || "-"}</div>
                <div>KVKK: {r.media_consent ? "✔" : "—"}</div>
              </div>

              {/* Aksiyonlar */}
              <div className="flex gap-2 justify-end md:col-span-2">
                {r.status === "PENDING" ? (
                  <>
                    {/* ONAYLA */}
                    <form action={onApprove}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value={status} />
                      <input type="hidden" name="q" value={q} />
                      {/* admin_note opsiyonel — gerekirse ekle
                      <input name="admin_note" placeholder="Not (opsiyonel)" /> */}
                      <button className="h-9 rounded-lg px-3 bg-green-600 text-white">
                        Onayla
                      </button>
                    </form>

                    {/* REDDET */}
                    <form action={onReject} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value={status} />
                      <input type="hidden" name="q" value={q} />
                      
                      <input
                        type="text"
                        name="reason"
                        placeholder="Gerekçe..."
                        className="h-9 w-48 rounded-lg border border-gray-300 px-2 text-sm"
                        required
                      />

                      <button
                        type="submit"
                        className="h-9 rounded-lg bg-red-600 px-3 text-white hover:bg-red-700"
                      >
                        Reddet
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    {proofUrls[r.id] && (
                      <a
                        className="h-9 rounded-lg px-3 border flex items-center"
                        href={proofUrls[r.id]!}
                        target="_blank"
                        rel="noreferrer"
                        title="Kanıt dosyasını aç"
                      >
                        Kanıt
                      </a>
                    )}
                    {r.slug_generated && (
                      <a
                        className="h-9 rounded-lg px-3 border flex items-center"
                        href={`/turnuvalar/${r.slug_generated}`}
                        target="_blank"
                        rel="noreferrer"
                        title="Public sayfayı yeni sekmede aç"
                      >
                        Public
                      </a>
                    )}
                    <span className="text-xs uppercase tracking-wide self-center">
                      {r.status}
                    </span>
                  </>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="p-8 text-center text-gray-500 text-sm">Kayıt yok.</div>
        )}
      </div>
    </div>
  );
}
