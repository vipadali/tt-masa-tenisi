// src/app/panel/tournament/[id]/settings/page.tsx
import React from "react";

import {
  updateTournamentGeneral,
  assignTournamentRole,
  removeTournamentRole,
  updateTournamentAdvanced,
  archiveTournament,
} from "./actions";

import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Turnuva Ayarları" };

/** ---- Types ---- */
type TTournament = {
  id: string;
  slug: string | null;
  name: string;
  city: string | null;
  venue: string | null;
  type: string;
  status: string;
  starts_at: string | null;
  ends_at: string | null;
  poster_url: string | null;
  year: number | null;
  created_at: string;
  updated_at: string;
  // NEW — Contact/Facility
  venue_address: string | null;
  venue_info: string | null;
  parking_info: string | null;
  entrance_info: string | null;
  emergency_info: string | null;
  coordinator_name: string | null;
  coordinator_email: string | null;
  coordinator_phone: string | null;
  map_embed_url: string | null;
  contact_updated_at: string | null;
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

/** Datetime -> <input type="datetime-local"> compatible string */
function toLocalDt(v?: string | null) {
  if (!v) return "";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default async function SettingsPage({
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

  // ---- Turnuva (TIPLENMİŞ) ----
  const { data: tour, error: terr } = await supabase
    .from("tournaments")
    .select(
      [
        "id",
        "slug",
        "name",
        "city",
        "venue",
        "type",
        "status",
        "starts_at",
        "ends_at",
        "poster_url",
        "year",
        "created_at",
        "updated_at",
        "venue_address",
        "venue_info",
        "parking_info",
        "entrance_info",
        "emergency_info",
        "coordinator_name",
        "coordinator_email",
        "coordinator_phone",
        "map_embed_url",
        "contact_updated_at",
      ].join(", ")
    )
    .eq("id", id)
    .maybeSingle<TTournament>();

  // ---- Roller ----
  const { data: roleDefs } = await supabase
    .from("tournament_roles")
    .select("key,label")
    .order("label", { ascending: true });

  const { data: assigns } = await supabase.rpc("list_tournament_assignments", {
    p_tournament_id: id,
  });

  return (
    <main className="mx-auto max-w-5xl px-6 py-6">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Turnuva Ayarları</h1>
          <p className="mt-1 text-sm text-gray-500">
            {(tour?.name || "Turnuva")} · ID: <span className="font-mono">{id.slice(0, 8)}…</span>
          </p>
        </div>
      </header>

      {(ok || error) && (
        <div
          className={`mb-3 rounded-lg border px-3 py-2 text-sm ${
            ok
              ? "border-green-300 bg-green-50 text-green-700"
              : "border-rose-300 bg-rose-50 text-rose-700"
          }`}
        >
          {ok ? "İşlem tamam." : error}
        </div>
      )}
      {terr && (
        <div className="mb-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Hata: {terr.message}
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
                    active
                      ? "bg-red-50 text-red-700 ring-red-300"
                      : "bg-white text-gray-700 ring-gray-300 hover:bg-gray-50"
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

          <form action={updateTournamentGeneral} className="grid gap-4 text-sm">
            <input type="hidden" name="tournament_id" value={id} />

            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Ad</span>
                <input
                  name="name"
                  defaultValue={tour?.name ?? ""}
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Slug</span>
                <input
                  name="slug"
                  defaultValue={tour?.slug ?? ""}
                  placeholder="benzersiz-kısa-ad"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Şehir</span>
                <input
                  name="city"
                  defaultValue={tour?.city ?? ""}
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Salon / Venue</span>
                <input
                  name="venue"
                  defaultValue={tour?.venue ?? ""}
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Başlangıç</span>
                <input
                  type="datetime-local"
                  name="starts_at"
                  defaultValue={toLocalDt(tour?.starts_at)}
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Bitiş</span>
                <input
                  type="datetime-local"
                  name="ends_at"
                  defaultValue={toLocalDt(tour?.ends_at)}
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Poster URL</span>
                <input
                  name="poster_url"
                  defaultValue={tour?.poster_url ?? ""}
                  placeholder="https://…"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-4">
                <label className="grid gap-1">
                  <span className="text-xs text-gray-600">Yıl</span>
                  <input
                    name="year"
                    type="number"
                    defaultValue={tour?.year ?? ""}
                    className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-xs text-gray-600">Tür</span>
                  <select
                    name="type"
                    defaultValue={(tour?.type as string) ?? "ozel"}
                    className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                  >
                    <option value="ozel">ozel</option>
                    <option value="resmi">resmi</option>
                    <option value="lig">lig</option>
                  </select>
                </label>
              </div>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Durum</span>
                <select
                  name="status"
                  defaultValue={(tour?.status as string) ?? "draft"}
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                >
                  <option value="draft">draft</option>
                  <option value="published">published</option>
                  <option value="archived">archived</option>
                </select>
              </label>
            </div>

            {/* --- Tesis & İletişim --- */}
            <hr className="my-2" />
            <h3 className="text-sm font-semibold text-gray-900">Tesis & İletişim</h3>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-1 md:col-span-2">
                <span className="text-xs text-gray-600">Tesis Adresi</span>
                <input
                  name="venue_address"
                  defaultValue={tour?.venue_address ?? ""}
                  placeholder="Sinan Erdem Spor Salonu, Bakırköy/İstanbul"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Ulaşım / Ek Bilgi</span>
                <textarea
                  name="venue_info"
                  defaultValue={tour?.venue_info ?? ""}
                  rows={3}
                  placeholder="Metro M1A — Ataköy/Şirinevler + 10 dk yürüyüş"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Otopark Bilgisi</span>
                <textarea
                  name="parking_info"
                  defaultValue={tour?.parking_info ?? ""}
                  rows={3}
                  placeholder="400 araç kapasiteli"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Giriş Kuralları</span>
                <textarea
                  name="entrance_info"
                  defaultValue={tour?.entrance_info ?? ""}
                  rows={3}
                  placeholder="Sporcu/Antrenör ayrı turnikeler"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Acil Durum Bilgisi</span>
                <textarea
                  name="emergency_info"
                  defaultValue={tour?.emergency_info ?? ""}
                  rows={3}
                  placeholder="Tesis ilk yardım noktası giriş katında"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>

              <div className="grid gap-4">
                <label className="grid gap-1">
                  <span className="text-xs text-gray-600">Koordinatör Adı</span>
                  <input
                    name="coordinator_name"
                    defaultValue={tour?.coordinator_name ?? ""}
                    placeholder="Ahmet Yılmaz"
                    className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                  />
                </label>

                <label className="grid gap-1">
                  <span className="text-xs text-gray-600">Koordinatör E-posta</span>
                  <input
                    type="email"
                    name="coordinator_email"
                    defaultValue={tour?.coordinator_email ?? ""}
                    placeholder="iletisim@ornek.org"
                    className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                  />
                </label>

                <label className="grid gap-1">
                  <span className="text-xs text-gray-600">Koordinatör Telefon</span>
                  <input
                    name="coordinator_phone"
                    defaultValue={tour?.coordinator_phone ?? ""}
                    placeholder="+90 555 000 00 00"
                    className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                  />
                </label>

                <label className="grid gap-1 md:col-span-2">
                  <span className="text-xs text-gray-600">Google Maps Embed URL</span>
                  <input
                    name="map_embed_url"
                    defaultValue={tour?.map_embed_url ?? ""}
                    placeholder="https://www.google.com/maps/embed?pb=…"
                    className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                  />
                  <span className="text-[11px] text-gray-500">
                    Harita → “Paylaş” → “Haritayı yerleştir” → Embed URL (https://…/maps/embed?pb=…)
                  </span>
                </label>

                {tour?.contact_updated_at && (
                  <p className="text-[11px] text-gray-500">
                    İletişim alanları son güncelleme:{" "}
                    {new Date(tour.contact_updated_at).toLocaleString("tr-TR")}
                  </p>
                )}
              </div>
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

          <form
            action={assignTournamentRole}
            className="mb-4 grid gap-3 rounded-xl border bg-gray-50 p-4 text-sm"
          >
            <input type="hidden" name="tournament_id" value={id} />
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
                <select
                  name="role_key"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                >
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
                  <tr
                    key={`${r.user_id}-${r.role_key}`}
                    className={`border-b last:border-0 ${i % 2 ? "bg-gray-50/30" : "bg-white"}`}
                  >
                    <td className="px-3 py-2">
                      <div className="font-medium text-gray-900">{r.email ?? "—"}</div>
                      <div className="font-mono text-xs text-gray-500">{r.user_id.slice(0, 8)}…</div>
                    </td>
                    <td className="px-3 py-2">
                      {r.role_label}
                      <span className="text-xs text-gray-500"> ({r.role_key})</span>
                    </td>
                    <td className="px-3 py-2 text-gray-700">
                      {new Date(r.granted_at).toLocaleString("tr-TR")}
                    </td>
                    <td className="px-3 py-2">
                      <form action={removeTournamentRole} className="flex justify-end">
                        <input type="hidden" name="tournament_id" value={id} />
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

          <form action={updateTournamentAdvanced} className="grid gap-4 text-sm">
            <input type="hidden" name="tournament_id" value={id} />
            <div className="grid gap-4 md:grid-cols-3">
              <label className="grid gap-1">
                <span className="text-xs text-gray-600">Puanlama</span>
                <select
                  name="scoring"
                  defaultValue="ITTF"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                >
                  <option value="ITTF">ITTF</option>
                  <option value="Custom">Custom</option>
                  <option value="None">None</option>
                </select>
              </label>
              <label className="grid gap-1">
                <span className="text-xs text-gray-600">K-Factor</span>
                <input
                  name="k_factor"
                  type="number"
                  step="1"
                  placeholder="32"
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-red-500"
                />
              </label>
              <label className="flex items-center gap-2 pt-6">
                <input type="checkbox" name="active" className="h-4 w-4" />
                <span className="text-sm text-gray-700">Turnuva aktif</span>
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <button className="rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
                Kaydet
              </button>
            </div>
          </form>

          <div className="mt-6 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 p-4">
            <div>
              <div className="text-sm font-semibold text-amber-900">Turnuvayı arşivle</div>
              <div className="text-xs text-amber-800">
                Arşivlenen turnuva listelerde görünmez; veriler silinmez.
              </div>
            </div>
            <form action={archiveTournament}>
              <input type="hidden" name="tournament_id" value={id} />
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
