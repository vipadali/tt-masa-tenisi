// src/app/panel/kulupler/kulup/[id]/settings/page.tsx
import React from "react";

import {
  updateClubGeneral,
  assignClubRole,
  removeClubRole,
  updateClubAdvanced,
  archiveClub,
} from "./actions";

import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Kulüp Ayarları" };

/** ---- Types ---- */
type TClub = {
  id: string;
  slug: string;
  name: string;
  short_name: string | null;
  city: string | null;
  district: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  logo_url: string | null;
  cover_url: string | null;
  status: string | null; // ACTIVE | INACTIVE | ARCHIVED
  about: string | null;
  achievements: string | null;
  created_at: string;
  updated_at: string;
};

type TRoleDef = { key: string; label: string };
type TAssign = {
  user_id: string;
  email: string | null;
  role_key: string;
  role_label: string;
  granted_at: string;
};

const toStr = (v: unknown) => (typeof v === "string" ? v : "");

/* =================================================================== */

export default async function ClubSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = (toStr(sp.tab) || "general") as "general" | "roles" | "advanced";
  const ok = toStr(sp.ok);
  const error = toStr(sp.error);

  const supabase = await createRSCClient();

  // ---- Kulüp (TIPLENMİŞ) ----
  const { data: club, error: cerr } = await supabase
    .from("clubs")
    .select(
      [
        "id",
        "slug",
        "name",
        "short_name",
        "city",
        "district",
        "phone",
        "email",
        "address",
        "logo_url",
        "cover_url",
        "status",
        "about",
        "achievements",
        "created_at",
        "updated_at",
      ].join(", ")
    )
    .eq("id", id)
    .maybeSingle<TClub>();

  // ---- Roller ----
  const { data: roleDefs } = await supabase
    .from("club_roles")
    .select("key,label")
    .order("label", { ascending: true });

  // RPC beklenen şema: list_club_assignments(p_club_id uuid)
  const { data: assigns } = await supabase.rpc("list_club_assignments", {
    p_club_id: id,
  });

  return (
    <main className="mx-auto max-w-5xl px-6 py-6">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Kulüp Ayarları</h1>
          <p className="mt-1 text-sm text-gray-500">
            {(club?.name || "Kulüp")} · ID: <span className="font-mono">{id.slice(0, 8)}…</span>
          </p>
        </div>
      </header>

      {(ok || error) && (
        <div
          className={`mb-3 rounded-lg border px-3 py-2 text-sm ${
            ok ? "border-green-300 bg-green-50 text-green-700" : "border-rose-300 bg-rose-50 text-rose-700"
          }`}
        >
          {ok ? "İşlem tamam." : error}
        </div>
      )}
      {cerr && (
        <div className="mb-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Hata: {cerr.message}
        </div>
      )}

      {/* Tabs */}
      <nav className="mb-3">
        <ul className="flex flex-wrap gap-2">
          {[
            { key: "general", label: "Genel" },
            { key: "roles", label: "Yetkililer" },
            { key: "advanced", label: "İleri" },
          ].map((s) => {
            const active = s.key === tab;
            const qs = new URLSearchParams({ tab: s.key }).toString();
            return (
              <li key={s.key}>
                <a
                  href={`?${qs}`}
                  className={`rounded-full px-3 py-1 text-sm ring-1 transition ${
                    active ? "bg-red-50 text-red-700 ring-red-300" : "bg-white text-gray-700 ring-gray-300 hover:bg-gray-50"
                  }`}
                >
                  {s.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* -------- GENEL -------- */}
      {tab === "general" && (
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-gray-900">Genel Bilgiler</h2>

          <form action={updateClubGeneral} className="grid gap-4 text-sm">
            <input type="hidden" name="club_id" value={id} />

            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Ad</span>
                <input
                  name="name"
                  defaultValue={club?.name ?? ""}
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Kısa Ad</span>
                <input
                  name="short_name"
                  defaultValue={club?.short_name ?? ""}
                  placeholder="İsteğe bağlı (örn. İZÜ SK)"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Slug</span>
                <input
                  name="slug"
                  defaultValue={club?.slug ?? ""}
                  placeholder="benzersiz-kulup-adı"
                  className="rounded-lg border border-gray-300 px-3 py-2 lowercase outline-none focus:border-red-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-4">
                <label className="grid gap-1">
                  <span className="text-xs text-gray-600">Şehir</span>
                  <input
                    name="city"
                    defaultValue={club?.city ?? ""}
                    className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-xs text-gray-600">İlçe</span>
                  <input
                    name="district"
                    defaultValue={club?.district ?? ""}
                    className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                  />
                </label>
              </div>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Telefon</span>
                <input
                  name="phone"
                  defaultValue={club?.phone ?? ""}
                  placeholder="+90 …"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">E-posta</span>
                <input
                  type="email"
                  name="email"
                  defaultValue={club?.email ?? ""}
                  placeholder="iletisim@kulup.org"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1 md:col-span-2">
                <span className="text-xs text-gray-600">Adres</span>
                <textarea
                  name="address"
                  rows={3}
                  defaultValue={club?.address ?? ""}
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Logo URL</span>
                <input
                  name="logo_url"
                  defaultValue={club?.logo_url ?? ""}
                  placeholder="https://…"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Kapak Görseli URL</span>
                <input
                  name="cover_url"
                  defaultValue={club?.cover_url ?? ""}
                  placeholder="https://…"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1 md:col-span-2">
                <span className="text-xs text-gray-600">Hakkında</span>
                <textarea
                  name="about"
                  rows={3}
                  defaultValue={club?.about ?? ""}
                  placeholder="Kulüp hakkında kısa bilgi…"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1 md:col-span-2">
                <span className="text-xs text-gray-600">Başarılar</span>
                <textarea
                  name="achievements"
                  rows={3}
                  defaultValue={club?.achievements ?? ""}
                  placeholder="Kupalar, dereceler, vb."
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Durum</span>
                <select
                  name="status"
                  defaultValue={(club?.status as string) ?? "ACTIVE"}
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
                Kaydet
              </button>
            </div>
          </form>
        </section>
      )}

      {/* -------- YETKİLİLER -------- */}
      {tab === "roles" && (
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-gray-900">Yetkililer / Roller</h2>

          <form action={assignClubRole} className="mb-4 grid gap-3 rounded-xl border bg-gray-50 p-4 text-sm">
            <input type="hidden" name="club_id" value={id} />
            <div className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-1">
                <span className="text-xs text-gray-600">E-posta</span>
                <input
                  name="email"
                  type="email"
                  placeholder="kisi@ornekkurum.com"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                  required
                />
              </label>
              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Rol</span>
                <select name="role_key" className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500">
                  {(roleDefs as TRoleDef[] | null)?.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label} ({r.key})
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-end justify-end">
                <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
                  Ata
                </button>
              </div>
            </div>
            <p className="text-xs text-gray-500">E-posta sistemde yoksa atama yapılmaz.</p>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-50 text-xs text-gray-500">
                <tr>
                  <th className="px-3 py-2">Kullanıcı</th>
                  <th className="w-[28%] px-3 py-2">Rol</th>
                  <th className="w-[22%] px-3 py-2">Veriliş</th>
                  <th className="w-[18%] px-3 py-2 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {(assigns as TAssign[] | null)?.map((r, i) => (
                  <tr key={`${r.user_id}-${r.role_key}`} className={`border-b last:border-0 ${i % 2 ? "bg-gray-50/30" : "bg-white"}`}>
                    <td className="px-3 py-2">
                      <div className="font-medium text-gray-900">{r.email ?? "—"}</div>
                      <div className="font-mono text-xs text-gray-500">{r.user_id.slice(0, 8)}…</div>
                    </td>
                    <td className="px-3 py-2">
                      {r.role_label}
                      <span className="text-xs text-gray-500"> ({r.role_key})</span>
                    </td>
                    <td className="px-3 py-2 text-gray-700">{new Date(r.granted_at).toLocaleString("tr-TR")}</td>
                    <td className="px-3 py-2">
                      <form action={removeClubRole} className="flex justify-end">
                        <input type="hidden" name="club_id" value={id} />
                        <input type="hidden" name="user_id" value={r.user_id} />
                        <input type="hidden" name="role_key" value={r.role_key} />
                        <button className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-rose-700 transition hover:bg-rose-100">
                          Sil
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
                {!((assigns as TAssign[] | null)?.length) && (
                  <tr>
                    <td colSpan={4} className="px-3 py-8 text-center text-gray-500">
                      Henüz rol eklenmemiş.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* -------- İLERİ -------- */}
      {tab === "advanced" && (
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-gray-900">İleri Ayarlar</h2>

          <form action={updateClubAdvanced} className="grid gap-4 text-sm">
            <input type="hidden" name="club_id" value={id} />
            {/* Şimdilik kulüp için ileri seviye özel alan yok; eklenirse burada güncellenir. */}
            <div className="flex justify-end gap-2">
              <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
                Kaydet
              </button>
            </div>
          </form>

          <div className="mt-6 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 p-4">
            <div>
              <div className="text-sm font-semibold text-amber-900">Kulübü arşivle</div>
              <div className="text-xs text-amber-800">Arşivlenen kulüp listelerde görünmez; veriler silinmez.</div>
            </div>
            <form action={archiveClub}>
              <input type="hidden" name="club_id" value={id} />
              <button className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-medium text-amber-800 transition hover:bg-amber-100">
                Arşivle
              </button>
            </form>
          </div>
        </section>
      )}
    </main>
  );
}
