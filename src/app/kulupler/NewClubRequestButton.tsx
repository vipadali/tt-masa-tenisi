// src/app/kulupler/NewClubRequestButton.tsx
"use client";

import React, { useEffect, useRef, useState } from "react";

import { submitClubRequest } from "./actions";

const ROLES = ["Başkan", "Asbaşkan", "Genel Sekreter", "Yönetici", "Antrenör", "Temsilci"];

export default function NewClubRequestButton({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  // ESC ile kapat — hook koşulsuz çağrılıyor; içeride guard var
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Auth değilse hiçbir şey render etme (hook’lar yukarıda zaten çağrıldı)
  if (!isAuthenticated) return null;

  // backdrop tıklamasıyla kapat (iç kart tıklamasını yoksay)
  const onBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className="h-9 rounded-md bg-red-600 px-3 text-white hover:bg-red-700"
        onClick={() => setOpen(true)}
      >
        Yeni Kulüp Talebi
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={onBackdropClick}
          aria-modal="true"
          role="dialog"
          aria-labelledby="new-club-title"
        >
          <div
            ref={dialogRef}
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl outline-none overflow-y-auto max-h-[90vh]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="new-club-title" className="text-lg font-semibold">
                Yeni Kulüp Talebi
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
                  // slug'ı kesin küçük harfe çevir
                  const slug = (fd.get("requested_slug") as string | null)?.toLowerCase() ?? "";
                  fd.set("requested_slug", slug);
                  await submitClubRequest(fd);
                  alert("Talebiniz alındı. Onay sonrası bilgilendirileceksiniz.");
                  setOpen(false);
                } catch (e: unknown) {
                  const msg =
                    typeof e === "object" && e && "message" in e ? String((e as any).message) : "Talep oluşturulamadı.";
                  alert(msg);
                } finally {
                  setSending(false);
                }
              }}
              className="grid gap-3"
            >
              {/* Kulüp + Görev */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium">Kulüp</label>
                  <input
                    name="requested_name"
                    required
                    placeholder="Kadıköy Spor Kulübü"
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
                    placeholder="ornek@kulup.org"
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
                  <input name="city" placeholder="İstanbul" className="mt-1 h-10 w-full rounded-md border px-3 text-sm" />
                </div>
                <div>
                  <label className="text-sm font-medium">İlçe</label>
                  <input name="district" placeholder="Kadıköy" className="mt-1 h-10 w-full rounded-md border px-3 text-sm" />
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
                  <span className="text-xs text-muted-foreground">PDF/JPG/PNG/WEBP • max 5MB</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">İmza sirküleri, yetki yazısı vb. yükleyin.</p>
              </div>

              {/* KVKK */}
              <label className="mt-1 flex items-center gap-2 text-sm">
                <input type="checkbox" name="consent" className="h-4 w-4" required /> KVKK ve doğruluk beyanını kabul ediyorum.
              </label>

              {/* Actions */}
              <div className="mt-2 flex justify-between">
                <button type="button" className="h-9 rounded-md border px-3 text-sm" onClick={() => setOpen(false)}>
                  Kapat
                </button>
                <button type="submit" disabled={sending} className="h-9 rounded-md bg-red-600 px-4 text-sm text-white disabled:opacity-60">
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
