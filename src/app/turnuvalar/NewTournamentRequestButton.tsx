// src/app/turnuvalar/NewTournamentRequestButton.tsx
"use client";

import React, { useEffect, useRef, useState } from "react";

import { submitTournamentRequest } from "./actions"; // <-- kendi action dosyanıza göre güncelleyin

type Props = { isAuthenticated: boolean | null };

const ROLES = ["Başkan", "Turnuva Düzenleyisi", "Organizatör"];

export default function NewTournamentRequestButton({ isAuthenticated }: Props) {
  // ---- Hooks: her zaman, aynı sırada çağrılır ----
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  // sadece mount bilgisini işaretle (SSR/CSR farkını giderir)
  useEffect(() => {
    setMounted(true);
  }, []);

  // ESC ile kapatma – hook hep çağrılıyor, içeride koşullu davranıyor
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const onBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) setOpen(false);
  };

  // ---- Render kararı: hook'lardan SONRA koşullu dönüş ----
  if (!mounted || !isAuthenticated) {
    return null;
  }

  // ---- UI ----
  return (
    <>
      <button
        type="button"
        className="h-9 rounded-md bg-red-600 px-3 text-white hover:bg-red-700"
        onClick={() => setOpen(true)}
      >
        Yeni Turnuva Talebi
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={onBackdropClick}
          aria-modal="true"
          role="dialog"
          aria-labelledby="new-tournament-title"
        >
          <div
            ref={dialogRef}
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl outline-none overflow-y-auto max-h-[90vh]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="new-tournament-title" className="text-lg font-semibold">
                Yeni Turnuva Talebi
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-1 text-sm text-gray-600 hover:bg-gray-100"
                aria-label="Kapat"
                title="Kapat"
              >
                ✕
              </button>
            </div>

            <form
              action={async (fd) => {
                setSending(true);
                try {
                  // slug güvenliği
                  const slug = (fd.get("requested_slug") as string | null)?.toLowerCase() ?? "";
                  if (slug) fd.set("requested_slug", slug);

                  await submitTournamentRequest(fd);
                  alert("Talebiniz alındı. Onay sonrası bilgilendirileceksiniz.");
                  setOpen(false);
                } catch (e: any) {
                  alert(e?.message ?? "Talep oluşturulamadı.");
                } finally {
                  setSending(false);
                }
              }}
              className="grid gap-3"
            >
              {/* Turnuva + Rol */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium">Turnuva Adı</label>
                  <input
                    name="requested_name"
                    required
                    placeholder="İBB Açık Masa Tenisi Turnuvası"
                    className="mt-1 h-10 w-full rounded-md border px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Göreviniz</label>
                  <select
                    name="applicant_role"
                    required
                    className="mt-1 h-10 w-full rounded-md border bg-white px-3 text-sm"
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Seçiniz…
                    </option>
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Slug + Web/Sosyal */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium">Kısa Ad (slug)</label>
                  <input
                    name="requested_slug"
                    placeholder="ibb-acik-2025"
                    className="mt-1 h-10 w-full rounded-md border px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Resmî Web / Sosyal Link</label>
                  <input
                    name="website_url"
                    placeholder="https://…"
                    className="mt-1 h-10 w-full rounded-md border px-3 text-sm"
                  />
                </div>
              </div>

              {/* Ad Soyad + E-posta */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium">Ad Soyad</label>
                  <input
                    name="applicant_full_name"
                    required
                    placeholder="Ad Soyad"
                    className="mt-1 h-10 w-full rounded-md border px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">E-posta</label>
                  <input
                    name="email"
                    type="email"
                    placeholder="ornek@kurum.org"
                    className="mt-1 h-10 w-full rounded-md border px-3 text-sm"
                  />
                </div>
              </div>

              {/* Telefon + Şehir/İlçe */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div>
                  <label className="text-sm font-medium">Telefon</label>
                  <input
                    name="phone"
                    placeholder="+90"
                    className="mt-1 h-10 w-full rounded-md border px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Şehir</label>
                  <input
                    name="city"
                    placeholder="İstanbul"
                    className="mt-1 h-10 w-full rounded-md border px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">İlçe</label>
                  <input
                    name="district"
                    placeholder="Kadıköy"
                    className="mt-1 h-10 w-full rounded-md border px-3 text-sm"
                  />
                </div>
              </div>

              {/* Açıklama */}
              <div>
                <label className="text-sm font-medium">Açıklama</label>
                <textarea
                  name="about"
                  placeholder="Kısa açıklama"
                  className="mt-1 min-h-[80px] w-full rounded-md border p-2 text-sm"
                />
              </div>

              {/* Yetki Kanıtı */}
              <div>
                <label className="text-sm font-medium">Yetki Kanıtı</label>
                <div className="mt-1 flex items-center gap-3">
                  <input
                    name="proof"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="block w-full rounded-md border text-sm file:mr-3 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-2"
                  />
                  <span className="text-xs text-gray-500">PDF/JPG/PNG/WEBP • max 5MB</span>
                </div>
                <p className="mt-1 text-xs text-gray-500">İmza sirküleri, yetki yazısı vb. yükleyin.</p>
              </div>

              {/* KVKK */}
              <label className="mt-1 flex items-center gap-2 text-sm">
                <input type="checkbox" name="consent" className="h-4 w-4" required /> KVKK ve doğruluk
                beyanını kabul ediyorum.
              </label>

              {/* Actions */}
              <div className="mt-2 flex justify-between">
                <button
                  type="button"
                  className="h-9 rounded-md border px-3 text-sm"
                  onClick={() => setOpen(false)}
                >
                  Kapat
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="h-9 rounded-md bg-red-600 px-4 text-sm text-white disabled:opacity-60"
                >
                  {sending ? "Gönderiliyor…" : "Talebi Gönder"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
