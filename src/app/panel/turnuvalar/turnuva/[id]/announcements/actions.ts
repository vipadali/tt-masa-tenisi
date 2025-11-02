// src/app/panel/turnuvalar/turnuva/[id]/announcements/actions.ts
"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { createRSCClient } from "@/lib/supabase/server";

const basePath = (tid: string) => `/panel/turnuvalar/turnuva/${tid}/announcements`;

async function flash(type: "success" | "error", text: string, path: string = "/") {
  const store = await cookies(); // Next 15: async
  store.set("flash", JSON.stringify({ type, text }), {
    path,
    maxAge: 8,
    httpOnly: false,
  });
}

const toStr = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const toNullable = (v: unknown) => {
  const s = toStr(v);
  return s.length ? s : null;
};
type Status = "draft" | "published" | "archived";
const toStatus = (v: unknown): Status => {
  const s = toStr(v).toLowerCase();
  return s === "published" ? "published" : s === "archived" ? "archived" : "draft";
};
const toTzOrNull = (v: unknown) => {
  const s = toStr(v);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};
function slugifyTR(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
    .replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^\w\s-]/g, "")
    .trim().replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}

export async function createAnnouncement(formData: FormData) {
  "use server";
  const tournament_id = toStr(formData.get("tournament_id"));
  const title = toStr(formData.get("title"));
  const slugInput = toStr(formData.get("slug"));
  const summary = toNullable(formData.get("summary"));
  const content = toNullable(formData.get("content"));
  const image_url = toNullable(formData.get("image_url"));
  const status = toStatus(formData.get("status"));
  const published_at = toTzOrNull(formData.get("published_at"));

  if (!tournament_id) redirect("/panel");

  const newPath = `${basePath(tournament_id)}/new`;
  if (!title) {
    await flash("error", "Başlık zorunlu.", newPath);
    redirect(newPath);
  }

  const slug = slugInput || (title ? slugifyTR(title) : "");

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
    const msg = error.code === "23505" ? "Bu ‘slug’ zaten var." : `Kaydetme hatası: ${error.message}`;
    await flash("error", msg, newPath);
    redirect(newPath);
  }

  await flash("success", "Duyuru oluşturuldu.", basePath(tournament_id));
  redirect(basePath(tournament_id));
}

export async function updateAnnouncement(formData: FormData) {
  "use server";
  const id = toStr(formData.get("id"));
  const tournament_id = toStr(formData.get("tournament_id"));
  const title = toStr(formData.get("title"));
  const slugInput = toStr(formData.get("slug"));
  const summary = toNullable(formData.get("summary"));
  const content = toNullable(formData.get("content"));
  const image_url = toNullable(formData.get("image_url"));
  const status = toStatus(formData.get("status"));
  const published_at = toTzOrNull(formData.get("published_at"));

  if (!id || !tournament_id) redirect("/panel");

  const editPath = `${basePath(tournament_id)}/${id}/edit`;
  if (!title) {
    await flash("error", "Başlık zorunlu.", editPath);
    redirect(editPath);
  }

  const slug = slugInput || (title ? slugifyTR(title) : "");

  const supabase = await createRSCClient();
  const { error } = await supabase
    .from("tournament_announcements")
    .update({ title, slug: slug || null, summary, content, image_url, status, published_at })
    .eq("id", id)
    .eq("tournament_id", tournament_id);

  if (error) {
    const msg = error.code === "23505" ? "Bu ‘slug’ zaten var." : `Güncelleme hatası: ${error.message}`;
    await flash("error", msg, editPath);
    redirect(editPath);
  }

  await flash("success", "Duyuru güncellendi.", editPath);
  redirect(editPath);
}

export async function deleteAnnouncement(formData: FormData) {
  "use server";
  const id = toStr(formData.get("id"));
  const tournament_id = toStr(formData.get("tournament_id"));
  if (!id || !tournament_id) redirect("/panel");

  const editPath = `${basePath(tournament_id)}/${id}/edit`;

  const supabase = await createRSCClient();
  const { error } = await supabase
    .from("tournament_announcements")
    .delete()
    .eq("id", id)
    .eq("tournament_id", tournament_id);

  if (error) {
    await flash("error", `Silme hatası: ${error.message}`, editPath);
    redirect(editPath);
  }

  await flash("success", "Duyuru silindi.", basePath(tournament_id));
  redirect(basePath(tournament_id));
}
