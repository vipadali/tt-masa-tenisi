"use server";

import { redirect } from "next/navigation";

import { createRSCClient } from "@/lib/supabase/server";

/** Helpers */
const toStr = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const toNullable = (v: unknown) => {
  const s = toStr(v);
  return s.length ? s : null;
};
const toStatus = (v: unknown): "draft" | "published" | "archived" => {
  const s = toStr(v).toLowerCase();
  return s === "published" ? "published" : s === "archived" ? "archived" : "draft";
};
/** datetime-local → timestamptz (ISO) | null */
const toTzOrNull = (v: unknown) => {
  const s = toStr(v);
  if (!s) return null;
  // "YYYY-MM-DDTHH:mm" -> treat as local, convert to ISO
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
};
/** Türkçe karakter uyumlu slugify */
function slugifyTR(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** CREATE */
export async function createAnnouncement(fd: FormData) {
  const tournament_id = toStr(fd.get("tournament_id"));
  const title = toStr(fd.get("title"));
  const slugInput = toStr(fd.get("slug"));
  const summary = toNullable(fd.get("summary"));
  const content = toNullable(fd.get("content"));
  const image_url = toNullable(fd.get("image_url"));
  const status = toStatus(fd.get("status"));
  const published_at = toTzOrNull(fd.get("published_at"));

  if (!tournament_id) redirect("/panel"); // güvenli kaçış
  if (!title) {
    redirect(
      `/panel/tournament/${tournament_id}/announcements/new?` +
        new URLSearchParams({ error: "required_title" }).toString(),
    );
  }

  const slug =
    slugInput || (title ? slugifyTR(title) : "");

  const supabase = await createRSCClient();
  const { error } = await supabase.from("tournament_announcements").insert({
    tournament_id,
    title,
    slug: slug || null,
    summary,
    content,
    image_url,
    status,
    published_at,
  });

  if (error) {
    const msg =
      error.code === "23505" ? "Bu ‘slug’ zaten var." : `Kaydetme hatası: ${error.message}`;
    redirect(
      `/panel/tournament/${tournament_id}/announcements/new?` +
        new URLSearchParams({ error: encodeURIComponent(msg) }).toString(),
    );
  }

  redirect(`/panel/tournament/${tournament_id}/announcements?ok=1`);
}

/** UPDATE */
export async function updateAnnouncement(fd: FormData) {
  const id = toStr(fd.get("id"));
  const tournament_id = toStr(fd.get("tournament_id"));
  const title = toStr(fd.get("title"));
  const slugInput = toStr(fd.get("slug"));
  const summary = toNullable(fd.get("summary"));
  const content = toNullable(fd.get("content"));
  const image_url = toNullable(fd.get("image_url"));
  const status = toStatus(fd.get("status"));
  const published_at = toTzOrNull(fd.get("published_at"));

  if (!id || !tournament_id) redirect("/panel");
  if (!title) {
    redirect(
      `/panel/tournament/${tournament_id}/announcements/${id}/edit?` +
        new URLSearchParams({ error: encodeURIComponent("Başlık zorunlu.") }).toString(),
    );
  }

  const slug = slugInput || (title ? slugifyTR(title) : "");

  const supabase = await createRSCClient();
  const { error } = await supabase
    .from("tournament_announcements")
    .update({
      title,
      slug: slug || null,
      summary,
      content,
      image_url,
      status,
      published_at,
    })
    .eq("id", id)
    .eq("tournament_id", tournament_id);

  if (error) {
    const msg =
      error.code === "23505" ? "Bu ‘slug’ zaten var." : `Güncelleme hatası: ${error.message}`;
    redirect(
      `/panel/tournament/${tournament_id}/announcements/${id}/edit?` +
        new URLSearchParams({ error: encodeURIComponent(msg) }).toString(),
    );
  }

  redirect(
    `/panel/tournament/${tournament_id}/announcements/${id}/edit?` +
      new URLSearchParams({ ok: "1" }).toString(),
  );
}

/** DELETE */
export async function deleteAnnouncement(fd: FormData) {
  const id = toStr(fd.get("id"));
  const tournament_id = toStr(fd.get("tournament_id"));
  if (!id || !tournament_id) redirect("/panel");

  const supabase = await createRSCClient();
  const { error } = await supabase
    .from("tournament_announcements")
    .delete()
    .eq("id", id)
    .eq("tournament_id", tournament_id);

  if (error) {
    redirect(
      `/panel/tournament/${tournament_id}/announcements/${id}/edit?` +
        new URLSearchParams({ error: encodeURIComponent(error.message) }).toString(),
    );
  }

  redirect(`/panel/tournament/${tournament_id}/announcements?ok=1`);
}
