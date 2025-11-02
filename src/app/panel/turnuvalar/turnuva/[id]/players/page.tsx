// src/app/panel/turnuvalar/turnuva/[id]/players/page.tsx
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { importPlayersFromXlsx } from "./actions";

import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Turnuva Oyuncuları" };

/* ──────────────────────────────────────────────────────────────
   FLASH HELPER
   ────────────────────────────────────────────────────────────── */
async function getFlash() {
  const store = await cookies();
  const flashCookie = store.get("flash")?.value;
  if (!flashCookie) return null;
  try {
    return JSON.parse(flashCookie) as { type: "success" | "error"; text: string };
  } catch {
    return null;
  }
}

/* ──────────────────────────────────────────────────────────────
   SEARCH HELPERS (TR aware)
   ────────────────────────────────────────────────────────────── */
// Türkçe-duyarlı normalize
function normalizeTr(s: string) {
  return (s || "")
    .toLocaleLowerCase("tr")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i");
}

// LIKE kaçış (şimdilik kullanılmıyor ama kalsın)
function escapeLike(input: string) {
  return input.replace(/[%_]/g, (m) => `\\${m}`);
}

/* ──────────────────────────────────────────────────────────────
   SERVER ACTIONS — export KALDIRILDI
   ────────────────────────────────────────────────────────────── */
async function createSinglePlayerLocal(formData: FormData) {
  "use server";
  const tournament_id = String(formData.get("tournament_id") || "");
  const full_name = String(formData.get("full_name") || "").trim();
  const gender = String(formData.get("gender") || "").toUpperCase() || null;
  const birth_year_str = String(formData.get("birth_year") || "").trim();
  const club_name = String(formData.get("club_name") || "").trim() || null;
  const status = (String(formData.get("status") || "REGISTERED").toUpperCase() ||
    "REGISTERED") as string;

  if (!tournament_id || !full_name) {
    redirect(`/panel/turnuvalar/turnuva/${tournament_id}/players?err=Eksik+alan`);
  }

  const birth_year = birth_year_str ? parseInt(birth_year_str, 10) || null : null;

  const supabase = await createRSCClient();
  const { error } = await supabase.from("tournament_players").insert({
    tournament_id,
    full_name,
    gender,
    birth_year,
    club_name,
    status,
    source: "MANUAL",
  });

  if (error) {
    redirect(
      `/panel/turnuvalar/turnuva/${tournament_id}/players?err=${encodeURIComponent(error.message)}`
    );
  }

  redirect(`/panel/turnuvalar/turnuva/${tournament_id}/players?ok=created`);
}

async function updatePlayerLocal(formData: FormData) {
  "use server";
  const tournament_id = String(formData.get("tournament_id") || "");
  const id = String(formData.get("player_id") || "");
  const full_name = String(formData.get("full_name") || "").trim();
  const gender = String(formData.get("gender") || "").toUpperCase() || null;
  const birth_year_str = String(formData.get("birth_year") || "").trim();
  const club_name = String(formData.get("club_name") || "").trim() || null;
  const status = (String(formData.get("status") || "REGISTERED").toUpperCase() ||
    "REGISTERED") as string;

  if (!tournament_id || !id || !full_name) {
    redirect(`/panel/turnuvalar/turnuva/${tournament_id}/players?err=Eksik+alan`);
  }

  const birth_year = birth_year_str ? parseInt(birth_year_str, 10) || null : null;

  const supabase = await createRSCClient();
  const { error } = await supabase
    .from("tournament_players")
    .update({ full_name, gender, birth_year, club_name, status })
    .eq("id", id)
    .eq("tournament_id", tournament_id);

  if (error) {
    redirect(
      `/panel/turnuvalar/turnuva/${tournament_id}/players?err=${encodeURIComponent(error.message)}`
    );
  }

  redirect(`/panel/turnuvalar/turnuva/${tournament_id}/players?ok=updated`);
}

async function deletePlayerLocal(formData: FormData) {
  "use server";
  const tournament_id = String(formData.get("tournament_id") || "");
  const id = String(formData.get("player_id") || "");
  if (!tournament_id || !id) {
    redirect(`/panel/turnuvalar/turnuva/${tournament_id}/players?err=Eksik+parametre`);
  }

  const supabase = await createRSCClient();
  const { error } = await supabase
    .from("tournament_players")
    .delete()
    .eq("id", id)
    .eq("tournament_id", tournament_id);

  if (error) {
    redirect(
      `/panel/turnuvalar/turnuva/${tournament_id}/players?err=${encodeURIComponent(error.message)}`
    );
  }

  redirect(`/panel/turnuvalar/turnuva/${tournament_id}/players?ok=deleted`);
}

/* ────────────────────────────────────────────────────────────── */
type PlayerRow = {
  id: string;
  full_name: string;
  gender: "M" | "F" | null;
  birth_year: number | null;
  club_name: string | null;
  source: string | null;
  status: string | null;
};

const toStr = (v: unknown) => (typeof v === "string" ? v : "");

const badgeGender = (g?: "M" | "F" | null) =>
  g === "M"
    ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
    : g === "F"
    ? "bg-pink-50 text-pink-700 ring-1 ring-pink-200"
    : "bg-gray-50 text-gray-700 ring-1 ring-gray-200";

const badgeStatus = (s?: string | null) => {
  const u = (s || "").toUpperCase();
  if (u === "ACTIVE") return "bg-green-50 text-green-700 ring-1 ring-green-200";
  if (u === "REGISTERED") return "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200";
  if (u === "PENDING") return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
  return "bg-gray-50 text-gray-700 ring-1 ring-gray-200";
};

/* ──────────────────────────────────────────────────────────────
   PAGE
   ────────────────────────────────────────────────────────────── */
export default async function PlayersPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const flash = await getFlash();

  const q = toStr(sp.q).trim();
  const ok = toStr(sp.ok);
  const err = toStr(sp.err);
  const added = parseInt(toStr(sp.added) || "0", 10);
  const male = parseInt(toStr(sp.male) || "0", 10);
  const female = parseInt(toStr(sp.female) || "0", 10);
  const unknown = parseInt(toStr(sp.unknown) || "0", 10);
  const edit = toStr(sp.edit);

  const supabase = await createRSCClient();

  // 1) DB'den hepsini çek (tournament scoped)
  const { data, error } = await supabase
    .from("tournament_players")
    .select("id,full_name,gender,birth_year,club_name,source,status")
    .eq("tournament_id", id)
    .order("full_name");

  if (error) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Hata: {error.message}
        </div>
      </main>
    );
  }

  // 2) JS tarafında TR-aware filtre uygula
  let rows = (data as PlayerRow[]) ?? [];
  if (q) {
    const needle = normalizeTr(q);
    rows = rows.filter((r) => {
      const n1 = normalizeTr(r.full_name);
      const n2 = normalizeTr(r.club_name ?? "");
      return n1.includes(needle) || n2.includes(needle);
    });
  }

  const qs = (over: Record<string, string>) =>
    new URLSearchParams({ q, ...over }).toString();

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      {/* Başlık */}
      <header className="mb-4">
        <h1 className="text-xl font-semibold text-gray-900">Katılımcı Listesi</h1>
        <p className="mt-1 text-sm text-gray-500">
          Oyuncuları arayın, Excel&apos;den içe aktarın ya da tek tek ekleyin.
        </p>
      </header>

      {/* Flash mesajı */}
      {flash && (
        <div
          className={`mb-3 rounded-lg border px-3 py-2 text-sm ${
            flash.type === "success"
              ? "border-green-300 bg-green-50 text-green-700"
              : "border-rose-300 bg-rose-50 text-rose-700"
          }`}
        >
          {flash.text}
        </div>
      )}

      {/* Eski query tabanlı ok/err desteği */}
      {ok === "imported" && (
        <div className="mb-3 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-700">
          İçe aktarma tamamlandı
          {added ? ` — toplam ${added} yeni katılımcı.` : "."}
          {(male || female || unknown) && (
            <span className="ml-1 text-gray-700">
              {male ? ` Erkek: ${male}.` : ""}
              {female ? ` Kadın: ${female}.` : ""}
              {unknown ? ` Bilinmiyor: ${unknown}.` : ""}
            </span>
          )}
        </div>
      )}
      {err && (
        <div className="mb-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Hata: {err}
        </div>
      )}

      {/* Arama */}
      <form method="get" className="mb-3 rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            name="q"
            defaultValue={q}
            placeholder="Ad / kulüp ara…"
            className="w-72 rounded-lg border border-gray-300 px-3 py-2 outline-none transition focus:border-red-500 max-sm:w-full"
          />
          <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
            Ara
          </button>
          {q && (
            <Link
              href={`/panel/turnuvalar/turnuva/${id}/players`}
              className="rounded-lg border border-gray-300 px-3 py-2 font-medium text-gray-800 transition hover:bg-gray-50"
            >
              Temizle
            </Link>
          )}
        </div>
      </form>

      {/* Excel içe aktarma + tekil ekleme */}
      <section className="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
        {/* Excel */}
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-2 text-xs font-semibold text-red-700">Toplu İçer Aktarım (XLSX)</div>
          <form action={importPlayersFromXlsx} className="flex flex-wrap items-center gap-3 text-sm">
            <input type="hidden" name="tournament_id" value={id} />
            <input
              type="file"
              name="file"
              accept=".xlsx,.xls"
              required
              className="rounded-lg border border-gray-300 px-3 py-2"
            />
            <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
              Excel&apos;den Yükle
            </button>
            <span className="text-xs text-gray-500">
              Sheet: <b>Players</b> · Başlıklar: <b>Adı ve Soyadı</b>, <b>Cinsiyet</b>,{" "}
              <b>Doğum Tarihi</b>, <b>Kulübü</b>, <b>Kategori</b>
            </span>
          </form>
        </div>

        {/* Tekil ekle */}
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-2 text-xs font-semibold text-amber-700">Tekil Oyuncu Ekle</div>
          <form action={createSinglePlayerLocal} className="grid gap-2 md:grid-cols-6 text-sm">
            <input type="hidden" name="tournament_id" value={id} />
            <input type="hidden" name="status" value="REGISTERED" />
            <input
              name="full_name"
              placeholder="Ad Soyad *"
              className="rounded-lg border border-gray-300 px-3 py-2 md:col-span-2"
              required
            />
            <select name="gender" className="rounded-lg border border-gray-300 px-3 py-2">
              <option value="">Cinsiyet</option>
              <option value="M">Erkek</option>
              <option value="F">Kadın</option>
            </select>
            <input
              name="birth_year"
              placeholder="Doğum Yılı"
              className="rounded-lg border border-gray-300 px-3 py-2"
            />
            <input
              name="club_name"
              placeholder="Kulüp (ops.)"
              className="rounded-lg border border-gray-300 px-3 py-2 md:col-span-2"
            />
            <div className="md:col-span-6">
              <button className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-red-700">
                Ekle
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Tablo */}
      <section className="mt-4 rounded-2xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b bg-gray-50/80 text-xs text-gray-500 backdrop-blur">
              <tr>
                <th className="px-3 py-2">Ad Soyad</th>
                <th className="px-3 py-2">Cinsiyet</th>
                <th className="px-3 py-2">Doğum</th>
                <th className="px-3 py-2">Kulüp</th>
                <th className="px-3 py-2">Kaynak</th>
                <th className="px-3 py-2">Durum</th>
                <th className="w-28 px-3 py-2 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p, i) => (
                <tr
                  key={p.id}
                  className={`border-b last:border-0 transition ${
                    i % 2 ? "bg-gray-50/30" : "bg-white"
                  } hover:bg-gray-50`}
                >
                  <td className="px-3 py-2 font-medium text-gray-900">{p.full_name}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${badgeGender(
                        p.gender
                      )}`}
                    >
                      {p.gender === "M" ? "Erkek" : p.gender === "F" ? "Kadın" : "—"}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-700">{p.birth_year ?? "—"}</td>
                  <td className="px-3 py-2 text-gray-700">{p.club_name ?? "—"}</td>
                  <td className="px-3 py-2 text-gray-700">{p.source ?? "—"}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${badgeStatus(
                        p.status
                      )}`}
                    >
                      {p.status ?? "—"}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`?${qs({ edit: p.id })}`}
                        className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 transition hover:bg-red-50"
                      >
                        Düzenle
                      </Link>
                      <form action={deletePlayerLocal}>
                        <input type="hidden" name="tournament_id" value={id} />
                        <input type="hidden" name="player_id" value={p.id} />
                        <button className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50">
                          Sil
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td className="px-3 py-8 text-center text-gray-500" colSpan={7}>
                    Kayıt yok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Düzenleme Drawer — ilk renderda veriyi çeker */}
      {!!edit && (rows.find((r) => r.id === edit) || edit) && (
        <EditDrawer id={id} editId={edit} />
      )}
    </main>
  );
}

/* Drawer bileşeni (aynı dosyada) */
async function EditDrawer({ id, editId }: { id: string; editId: string }) {
  const supabase = await createRSCClient();
  const { data } = await supabase
    .from("tournament_players")
    .select("id,full_name,gender,birth_year,club_name,source,status")
    .eq("tournament_id", id)
    .eq("id", editId)
    .maybeSingle();

  if (!data) return null;
  const p = data as PlayerRow;

  const qs = (over: Record<string, string>) => new URLSearchParams(over).toString();

  return (
    <div className="fixed inset-0 z-40">
      <Link
        href={`?${qs({ edit: "" })}`}
        className="absolute inset-0 bg-black/30"
        aria-label="Kapat"
      />
      <div className="absolute right-0 top-0 h-full w-full max-w-md overflow-auto rounded-l-2xl bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="text-sm font-semibold text-gray-900">Oyuncu Düzenle</div>
          <Link
            href={`?${qs({ edit: "" })}`}
            className="rounded px-2 py-1 text-sm text-gray-500 hover:bg-gray-100"
          >
            Kapat ✕
          </Link>
        </div>

        <form action={updatePlayerLocal} className="grid gap-3 text-sm">
          <input type="hidden" name="tournament_id" value={id} />
          <input type="hidden" name="player_id" value={p.id} />

          <label className="grid gap-1">
            <span className="text-xs text-gray-500">Ad Soyad</span>
            <input name="full_name" defaultValue={p.full_name} required className="rounded border px-3 py-2" />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1">
              <span className="text-xs text-gray-500">Cinsiyet</span>
              <select name="gender" defaultValue={p.gender ?? ""} className="rounded border px-3 py-2">
                <option value="">Belirsiz</option>
                <option value="M">Erkek</option>
                <option value="F">Kadın</option>
              </select>
            </label>

            <label className="grid gap-1">
              <span className="text-xs text-gray-500">Doğum Yılı</span>
              <input
                name="birth_year"
                defaultValue={p.birth_year ?? ""}
                placeholder="Örn. 2006"
                className="rounded border px-3 py-2"
              />
            </label>
          </div>

          <label className="grid gap-1">
            <span className="text-xs text-gray-500">Kulüp</span>
            <input name="club_name" defaultValue={p.club_name ?? ""} className="rounded border px-3 py-2" />
          </label>

          <label className="grid gap-1">
            <span className="text-xs text-gray-500">Kaynak</span>
            <input value={p.source ?? "—"} disabled className="rounded border bg-gray-50 px-3 py-2 text-gray-700" />
          </label>

          <label className="grid gap-1">
            <span className="text-xs text-gray-500">Durum</span>
            <select name="status" defaultValue={p.status ?? "REGISTERED"} className="rounded border px-3 py-2">
              <option value="REGISTERED">REGISTERED</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="PENDING">PENDING</option>
            </select>
          </label>

          <div className="mt-2 flex justify-end gap-2">
            <Link href={`?${qs({ edit: "" })}`} className="rounded border px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
              Vazgeç
            </Link>
            <button className="rounded bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700">
              Kaydet
            </button>
          </div>
        </form>

        <form action={deletePlayerLocal} className="mt-3">
          <input type="hidden" name="tournament_id" value={id} />
          <input type="hidden" name="player_id" value={p.id} />
          <button className="rounded border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50">
            Sil
          </button>
        </form>
      </div>
    </div>
  );
}
