"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getUserOrRedirect, assertSuperAdmin } from "@/lib/authz";
import { toStr, toInt } from "@/lib/normalizer";
import { createActionClient } from "@/lib/supabase/server";

function isNextRedirect(e: unknown) { return !!(e && typeof e === "object" && "digest" in (e as any)); }

function toSlug(s: string) {
  return s.trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/--+/g, "-");
}

async function uniqueTournamentSlug(base: string) {
  const supabase = await createActionClient();
  const seed = toSlug(base);
  const { data } = await supabase.from("tournaments").select("slug").ilike("slug", `${seed}%`);
  const taken = new Set((data ?? []).map((r: any) => r.slug as string));
  if (!taken.has(seed)) return seed;
  let i = 2; while (taken.has(`${seed}-${i}`)) i++; return `${seed}-${i}`;
}

export async function createTournament(fd: FormData): Promise<void> {
  try {
    const { user } = await getUserOrRedirect(); await assertSuperAdmin(user.id);

    const name = toStr(fd.get("name"));
    if (!name) redirect("/panel/turnuvalar/new?error=required_fields");

    const rawSlug = toStr(fd.get("slug"));
    const desiredSlug = rawSlug ? toSlug(rawSlug) : toSlug(name);
    const slug = await uniqueTournamentSlug(desiredSlug);

    const supabase = await createActionClient();
    const { error } = await supabase.from("tournaments").insert({
      name,
      slug,
      year: toInt(fd.get("year")),
      city: toStr(fd.get("city")),
      venue: toStr(fd.get("venue")),
      type: toStr(fd.get("type")) ?? "ozel",
      status: toStr(fd.get("status")) ?? "draft",
      starts_at: toStr(fd.get("starts_at")),
      ends_at: toStr(fd.get("ends_at")),
      poster_url: toStr(fd.get("poster_url")),
    });
    if (error) redirect(`/panel/turnuvalar/new?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/turnuvalar");
    redirect("/panel/turnuvalar?ok=created");
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/turnuvalar/new?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

export async function updateTournament(fd: FormData): Promise<void> {
  const id = toStr(fd.get("id")) ?? "";
  try {
    const { user } = await getUserOrRedirect(); await assertSuperAdmin(user.id);
    if (!id) redirect("/panel/turnuvalar?error=missing_id");

    const patch: Record<string, unknown> = {};
    const f = (k: string) => toStr(fd.get(k));

    const name = f("name");
    const rawSlug = f("slug");
    if (rawSlug !== null || name !== null) {
      const desired = rawSlug ? toSlug(rawSlug) : name ? toSlug(name) : null;
      if (desired) {
        const supa = await createActionClient();
        const { data: cur } = await supa.from("tournaments").select("slug").eq("id", id).maybeSingle();
        patch.slug = desired === cur?.slug ? desired : await uniqueTournamentSlug(desired);
      }
    }

    const yearStr = fd.get("year");
    if (yearStr !== null) patch.year = toInt(yearStr);
    ["name","city","venue","type","status","starts_at","ends_at","poster_url"].forEach(k => {
      const v = f(k); if (v !== null) patch[k] = v;
    });

    const supabase = await createActionClient();
    const { error } = await supabase.from("tournaments").update(patch).eq("id", id);
    if (error) redirect(`/panel/turnuvalar/${id}?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/turnuvalar"); revalidatePath(`/panel/turnuvalar/${id}`);
    redirect(`/panel/turnuvalar/${id}?ok=updated`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/turnuvalar/${id}?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}

export async function deleteTournament(fd: FormData): Promise<void> {
  try {
    const { user } = await getUserOrRedirect(); await assertSuperAdmin(user.id);

    const id = toStr(fd.get("id"));
    if (!id) redirect("/panel/turnuvalar?error=missing_id");

    const supabase = await createActionClient();
    const { error } = await supabase.from("tournaments").delete().eq("id", id);
    if (error) redirect(`/panel/turnuvalar/${id}?error=${encodeURIComponent(error.message)}`);

    revalidatePath("/panel/turnuvalar");
    redirect("/panel/turnuvalar?ok=deleted");
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(`/panel/turnuvalar?error=${encodeURIComponent(e?.message ?? "unknown_error")}`);
  }
}
