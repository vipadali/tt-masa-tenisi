"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getUserOrRedirect, assertSuperAdmin } from "@/lib/authz";
import { toStr } from "@/lib/normalizer";
import { createActionClient } from "@/lib/supabase/server";

/** Next redirect kontrolü */
function isNextRedirect(e: unknown) { return !!(e && typeof e === "object" && "digest" in (e as any)); }

/** basit slugify */
function toSlug(s: string) {
  return s
    .trim()
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // aksan, türkçe varyantlar
    .replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/--+/g, "-");
}

/** benzersiz slug üret (clubs.slug) */
async function uniqueClubSlug(base: string) {
  const supabase = await createActionClient();
  const seed = toSlug(base);
  // benzer slug'ları çek
  const { data } = await supabase
    .from("clubs")
    .select("slug")
    .ilike("slug", `${seed}%`);

  const taken = new Set((data ?? []).map((r: any) => r.slug as string));
  if (!taken.has(seed)) return seed;

  // seed-1, seed-2 ... bul
  let i = 2;
  while (taken.has(`${seed}-${i}`)) i++;
  return `${seed}-${i}`;
}

/** CREATE — void */
export async function createClub(formData: FormData): Promise<void> {
  try {
    const { user } = await getUserOrRedirect();
    await assertSuperAdmin(user.id);

    const name = toStr(formData.get("name"));
    if (!name) redirect("/panel/klupler/new?error=required_fields");

    // kullanıcı slug girdiyse düzelt; boşsa name'den üret
    const rawSlug = toStr(formData.get("slug"));
    const desiredSlug = rawSlug ? toSlug(rawSlug) : toSlug(name);
    const slug = await uniqueClubSlug(desiredSlug);

    const supabase = await createActionClient();
    const { error } = await supabase.from("clubs").insert({
      name,
      slug,
      city: toStr(formData.get("city")),
      district: toStr(formData.get("district")),
      phone: toStr(formData.get("phone")),
      email: toStr(formData.get("email")),
      address: toStr(formData.get("address")),
      logo_url: toStr(formData.get("logo_url")),
      cover_url: toStr(formData.get("cover_url")),
      status: toStr(formData.get("status")) ?? "ACTIVE",
    });
    if (error) redirect(`/panel/klupler/new?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/klupler");
    redirect("/panel/klupler?ok=created");
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/klupler/new?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

/** UPDATE — void */
export async function updateClub(formData: FormData): Promise<void> {
  const id = toStr(formData.get("id")) ?? "";
  try {
    const { user } = await getUserOrRedirect();
    await assertSuperAdmin(user.id);
    if (!id) redirect("/panel/klupler?error=missing_id");

    const patch: Record<string, unknown> = {};
    const fld = (k: string) => toStr(formData.get(k));

    // slug alanı boşsa name'den üret; doluysa normalize et
    const name = fld("name");
    const rawSlug = fld("slug");
    if (rawSlug !== null || name !== null) {
      const desired = rawSlug ? toSlug(rawSlug) : name ? toSlug(name) : null;
      if (desired) {
        // mevcut kaydın slug'ıyla çakışmıyorsa benzersiz üret
        const supa = await createActionClient();
        const { data: current } = await supa.from("clubs").select("slug").eq("id", id).maybeSingle();
        const candidate = desired === current?.slug ? desired : await uniqueClubSlug(desired);
        patch.slug = candidate;
      }
    }

    ["name","city","district","phone","email","address","logo_url","cover_url","status"].forEach(k => {
      const v = fld(k); if (v !== null) patch[k] = v;
    });

    const supabase = await createActionClient();
    const { error } = await supabase.from("clubs").update(patch).eq("id", id);
    if (error) redirect(`/panel/klupler/${id}?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/klupler"); revalidatePath(`/panel/klupler/${id}`);
    redirect(`/panel/klupler/${id}?ok=updated`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/klupler/${id}?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

/** DELETE — void */
export async function deleteClub(formData: FormData): Promise<void> {
  try {
    const { user } = await getUserOrRedirect();
    await assertSuperAdmin(user.id);

    const id = toStr(formData.get("id"));
    if (!id) redirect("/panel/klupler?error=missing_id");

    const supabase = await createActionClient();
    const { error } = await supabase.from("clubs").delete().eq("id", id);
    if (error) redirect(`/panel/klupler/${id}?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/klupler");
    redirect("/panel/klupler?ok=deleted");
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/klupler?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}
