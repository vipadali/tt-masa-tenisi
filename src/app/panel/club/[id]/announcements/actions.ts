"use server";

import { redirect } from "next/navigation";
import * as XLSX from "xlsx";

import { createRSCClient } from "@/lib/supabase/server";

/* ---------------- helpers ---------------- */
const s = (v: any) => (typeof v === "string" ? v.trim() : String(v ?? "").trim());
const toNullable = (v: any) => {
  const t = s(v);
  return t ? t : null;
};
const slugify = (str: string) =>
  s(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 120);

function toStatus(v: any): "published" | "draft" | "archived" {
  const t = s(v).toLowerCase();
  if (["published", "yayinda", "yayında", "yayin"].includes(t)) return "published";
  if (["archived", "arsiv", "arşiv"].includes(t)) return "archived";
  return "draft";
}

// datetime-local, ISO veya Excel seri sayısını ISO string'e çevir
function toIsoDate(v: any): string | null {
  const raw = s(v);
  if (!raw) return null;

  // Excel seri sayısı
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const n = Number(raw);
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const ms = Math.round(n * 86400000);
    return new Date(excelEpoch.getTime() + ms).toISOString();
  }

  // datetime-local (YYYY-MM-DDTHH:mm) veya ISO
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/* ---------------- slug benzersizleştirme ---------------- */
/**
 * GLOBAL unique constraint (club bağımsız) varken slug'ı benzersiz yapar.
 * excludeId: update sırasında mevcut kaydı hariç tutmak için.
 */
async function ensureUniqueSlug(
  supabase: Awaited<ReturnType<typeof createRSCClient>>,
  baseSlug: string,
  excludeId?: string | null
): Promise<string> {
  let attempt = 0;
  let slug = baseSlug;
   
  while (true) {
    const { data } = await supabase
      .from("club_announcements")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();

    if (data && data.id && data.id !== excludeId) {
      attempt += 1;
      slug = `${baseSlug}-${attempt}`;
      continue;
    }
    return slug;
  }
}

/* ================== CREATE ================== */
export async function createAnnouncement(fd: FormData) {
  const club_id = s(fd.get("club_id"));
  const title = s(fd.get("title"));
  if (!club_id) redirect("/panel");
  if (!title) redirect(`/panel/club/${club_id}/announcements/new?error=required_title`);

  const supabase = await createRSCClient();

  const base = toNullable(fd.get("slug")) || slugify(title);
  const slug = await ensureUniqueSlug(supabase, base, null);

  const payload = {
    club_id,
    title,
    slug,
    summary: toNullable(fd.get("summary")),
    content: toNullable(fd.get("content")),
    image_url: toNullable(fd.get("image_url")),
    status: toStatus(fd.get("status")),
    published_at: toIsoDate(fd.get("published_at")),
  };

  const { data, error } = await supabase
    .from("club_announcements")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    redirect(`/panel/club/${club_id}/announcements/new?error=${encodeURIComponent(error.message)}`);
  }
  redirect(`/panel/club/${club_id}/announcements/${data!.id}?ok=1`);
}

/* ================== UPDATE ================== */
export async function updateAnnouncement(fd: FormData) {
  const id = s(fd.get("id"));
  const club_id = s(fd.get("club_id"));
  if (!id || !club_id) redirect("/panel");

  const supabase = await createRSCClient();

  const title = s(fd.get("title"));
  if (!title) redirect(`/panel/club/${club_id}/announcements/${id}?error=required_title`);

  const base = toNullable(fd.get("slug")) || slugify(title);
  const slug = await ensureUniqueSlug(supabase, base, id); // mevcut kaydı hariç tut

  const payload = {
    title,
    slug,
    summary: toNullable(fd.get("summary")),
    content: toNullable(fd.get("content")),
    image_url: toNullable(fd.get("image_url")),
    status: toStatus(fd.get("status")),
    published_at: toIsoDate(fd.get("published_at")),
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("club_announcements")
    .update(payload)
    .eq("id", id)
    .eq("club_id", club_id);

  if (error) {
    redirect(`/panel/club/${club_id}/announcements/${id}?error=${encodeURIComponent(error.message)}`);
  }
  redirect(`/panel/club/${club_id}/announcements/${id}?ok=1`);
}

/* ================== DELETE ================== */
export async function deleteAnnouncement(fd: FormData) {
  const id = s(fd.get("id"));
  const club_id = s(fd.get("club_id"));
  if (!id || !club_id) redirect("/panel");

  const supabase = await createRSCClient();
  const { error } = await supabase
    .from("club_announcements")
    .delete()
    .eq("id", id)
    .eq("club_id", club_id);

  if (error) {
    redirect(`/panel/club/${club_id}/announcements/${id}?error=${encodeURIComponent(error.message)}`);
  }
  redirect(`/panel/club/${club_id}/announcements?ok=1`);
}

/* ================== IMPORT (Excel) ================== */
/**
 * Excel sütunları:
 * - title (zorunlu)
 * - slug (ops.)
 * - summary, content, image_url (ops.)
 * - status: draft/published/archived veya TR karşılıkları
 * - published_at: ISO, datetime-local, ya da Excel seri sayı
 *
 * Kural:
 * - Aynı kulüpte aynı slug varsa: UPDATE
 * - Yoksa: slug global benzersiz yapılarak INSERT
 */
export async function importAnnouncementsFromXlsx(fd: FormData) {
  const club_id = s(fd.get("club_id"));
  const file = fd.get("file") as File | null;
  if (!club_id) redirect("/panel");
  if (!file) redirect(`/panel/club/${club_id}/announcements?error=${encodeURIComponent("Dosya seçilmedi.")}`);

  // Excel oku
  let rows: any[] = [];
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buf, { type: "buffer" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(ws, { defval: "" }) as any[];
  } catch (e: any) {
    redirect(`/panel/club/${club_id}/announcements?error=${encodeURIComponent("Excel okunamadı: " + (e?.message || e))}`);
  }
  if (!rows.length) {
    redirect(`/panel/club/${club_id}/announcements?error=${encodeURIComponent("Excel dosyasında satır yok.")}`);
  }

  const supabase = await createRSCClient();

  let ok = 0, updated = 0, skipped = 0, failed = 0;

  for (const r of rows) {
    const title = s(r.title || r.baslik || r["başlık"]);
    if (!title) { skipped++; continue; }

    const base = toNullable(r.slug) || slugify(title);

    // Önce kulüp içinde aynı slug var mı? Varsa UPDATE
    const { data: ex, error: qerr } = await supabase
      .from("club_announcements")
      .select("id")
      .eq("club_id", club_id)
      .eq("slug", base)
      .maybeSingle();

    const payload = {
      club_id,
      title,
      slug: base, // UPDATE durumunda base kalır; INSERT'te benzersizleştireceğiz
      summary: toNullable(r.summary || r.ozet || r["özet"]),
      content: toNullable(r.content || r.icerik || r["içerik"]),
      image_url: toNullable(r.image_url || r["gorsel"] || r["görsel"]),
      status: toStatus(r.status || r.durum),
      published_at: toIsoDate(r.published_at || r["yayin"] || r["yayın"]),
      updated_at: new Date().toISOString(),
    };

    if (qerr) { failed++; continue; }

    try {
      if (ex?.id) {
        const { error: uerr } = await supabase
          .from("club_announcements")
          .update(payload)
          .eq("id", ex.id);
        if (uerr) failed++; else updated++;
      } else {
        // INSERT öncesi global unique için benzersizleştir
        const uniqueSlug = await ensureUniqueSlug(supabase, base, null);
        const { error: ierr } = await supabase
          .from("club_announcements")
          .insert({ ...payload, slug: uniqueSlug });
        if (ierr) failed++; else ok++;
      }
    } catch {
      failed++;
    }
  }

  redirect(`/panel/club/${club_id}/announcements?ok=${ok}&updated=${updated}&skipped=${skipped}&failed=${failed}`);
}
