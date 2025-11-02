// src/app/panel/kulupler/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getUserOrRedirect, assertSuperAdmin } from "@/lib/authz";
import { toStr } from "@/lib/normalizer";
import { createActionClient } from "@/lib/supabase/server";

function isNextRedirect(e: unknown) {
  return !!(e && typeof e === "object" && "digest" in (e as any));
}

/* ─────────────────────────────
   Slug helpers (TR-aware)
   ───────────────────────────── */
function toSlug(s: string) {
  return s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/--+/g, "-");
}

async function uniqueClubSlug(base: string) {
  const supabase = await createActionClient();
  const seed = toSlug(base);
  const { data } = await supabase.from("clubs").select("slug").ilike("slug", `${seed}%`);
  const taken = new Set((data ?? []).map((r: any) => r.slug as string));
  if (!taken.has(seed)) return seed;
  let i = 2;
  while (taken.has(`${seed}-${i}`)) i++;
  return `${seed}-${i}`;
}

/* ─────────────────────────────
   CREATE
   ───────────────────────────── */
export async function createClub(fd: FormData): Promise<void> {
  try {
    const { user } = await getUserOrRedirect();
    await assertSuperAdmin(user.id);

    const name = toStr(fd.get("name"));
    if (!name) redirect("/panel/kulupler/new?error=required_name");

    const rawSlug = toStr(fd.get("slug"));
    const desiredSlug = rawSlug ? toSlug(rawSlug) : toSlug(name);
    const slug = await uniqueClubSlug(desiredSlug);

    const supabase = await createActionClient();
    const { error } = await supabase.from("clubs").insert({
      name,
      short_name: toStr(fd.get("short_name")),
      slug,
      city: toStr(fd.get("city")),
      district: toStr(fd.get("district")),
      phone: toStr(fd.get("phone")),
      email: toStr(fd.get("email")),
      address: toStr(fd.get("address")),
      logo_url: toStr(fd.get("logo_url")),
      cover_url: toStr(fd.get("cover_url")),
      status: toStr(fd.get("status")) ?? "ACTIVE",
      about: toStr(fd.get("about")),
      achievements: toStr(fd.get("achievements")),
    });

    if (error) redirect(`/panel/kulupler/new?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/kulupler");
    redirect("/panel/kulupler?ok=created");
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/kulupler/new?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

/* ─────────────────────────────
   UPDATE
   ───────────────────────────── */
export async function updateClub(fd: FormData): Promise<void> {
  const id = toStr(fd.get("id")) ?? "";
  try {
    const { user } = await getUserOrRedirect();
    await assertSuperAdmin(user.id);
    if (!id) redirect("/panel/kulupler?error=missing_id");

    const patch: Record<string, unknown> = {};
    const f = (k: string) => toStr(fd.get(k));

    // Slug güncellemesi (ad değişiminde de tetiklenebilir)
    const name = f("name");
    const rawSlug = f("slug");
    if (rawSlug !== null || name !== null) {
      const desired = rawSlug ? toSlug(rawSlug) : name ? toSlug(name) : null;
      if (desired) {
        const supa = await createActionClient();
        const { data: cur } = await supa.from("clubs").select("slug").eq("id", id).maybeSingle();
        patch.slug = desired === cur?.slug ? desired : await uniqueClubSlug(desired);
      }
    }

    // Diğer alanlar (boş gelirse null, gelmezse dokunma)
    const setIfPresent = (k: string) => {
      const v = f(k);
      if (v !== null) patch[k] = v;
    };
    [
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
    ].forEach(setIfPresent);

    const supabase = await createActionClient();
    const { error } = await supabase.from("clubs").update(patch).eq("id", id);
    if (error) redirect(`/panel/kulupler/kulup/${id}?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/kulupler");
    revalidatePath(`/panel/kulupler/kulup/${id}`);
    redirect(`/panel/kulupler/kulup/${id}?ok=updated`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/kulupler/kulup/${id}?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

/* ─────────────────────────────
   DELETE
   ───────────────────────────── */
export async function deleteClub(fd: FormData): Promise<void> {
  try {
    const { user } = await getUserOrRedirect();
    await assertSuperAdmin(user.id);

    const id = toStr(fd.get("id"));
    if (!id) redirect("/panel/kulupler?error=missing_id");

    const supabase = await createActionClient();
    const { error } = await supabase.from("clubs").delete().eq("id", id);
    if (error) redirect(`/panel/kulupler/kulup/${id}?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/kulupler");
    redirect("/panel/kulupler?ok=deleted");
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/kulupler?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}
