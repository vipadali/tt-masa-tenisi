"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getUserOrRedirect, hasClubAdmin } from "@/lib/authz";
import { toStr, toInt } from "@/lib/normalizer";
import { createActionClient } from "@/lib/supabase/server";

function isNextRedirect(e: unknown) {
  return !!(e && typeof e === "object" && "digest" in (e as any));
}

export async function createFacility(fd: FormData): Promise<void> {
  const clubId = toStr(fd.get("club_id")) ?? "";
  try {
    const { user } = await getUserOrRedirect();
    if (!(await hasClubAdmin(user.id, clubId))) {
      redirect(`/panel/kulupler/kulup/${clubId}/facilities?error=forbidden`);
    }

    const name = toStr(fd.get("name"));
    if (!name) {
      redirect(`/panel/kulupler/kulup/${clubId}/facilities/new?error=required_name`);
    }

    const supabase = await createActionClient();
    const { error } = await supabase.from("facilities").insert({
      club_id: clubId,
      name,
      slug: toStr(fd.get("slug")) || null, // DB trigger yine otomatik üretebilir
      city: toStr(fd.get("city")),
      district: toStr(fd.get("district")),
      address: toStr(fd.get("address")),
      phone: toStr(fd.get("phone")),
      email: toStr(fd.get("email")),
      table_count: toInt(fd.get("table_count")),
      map_url: toStr(fd.get("map_url")),
      photo_url: toStr(fd.get("photo_url")),
      status: toStr(fd.get("status")) ?? "ACTIVE",
    });
    if (error) {
      redirect(
        `/panel/kulupler/kulup/${clubId}/facilities/new?error=${encodeURIComponent(error.message)}`
      );
    }

    revalidatePath(`/panel/kulupler/kulup/${clubId}/facilities`);
    redirect(`/panel/kulupler/kulup/${clubId}/facilities?ok=created`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(
      `/panel/kulupler/kulup/${clubId}/facilities/new?error=${encodeURIComponent(
        e?.message ?? "unknown_error"
      )}`
    );
  }
}

export async function updateFacility(fd: FormData): Promise<void> {
  const clubId = toStr(fd.get("club_id")) ?? "";
  const id = toStr(fd.get("id")) ?? "";
  try {
    const { user } = await getUserOrRedirect();
    if (!(await hasClubAdmin(user.id, clubId))) {
      redirect(`/panel/kulupler/kulup/${clubId}/facilities?error=forbidden`);
    }
    if (!id) {
      redirect(`/panel/kulupler/kulup/${clubId}/facilities?error=missing_id`);
    }

    const patch: Record<string, unknown> = {};
    const f = (k: string) => toStr(fd.get(k));

    ["name","slug","city","district","address","phone","email","map_url","photo_url","status"].forEach((k) => {
      const v = f(k);
      if (v !== null) patch[k] = v;
    });
    const table_count = toInt(fd.get("table_count"));
    if (table_count !== null) patch.table_count = table_count;

    const supabase = await createActionClient();
    const { error } = await supabase
      .from("facilities")
      .update(patch)
      .eq("id", id)
      .eq("club_id", clubId);

    if (error) {
      redirect(
        `/panel/kulupler/kulup/${clubId}/facilities/${id}?error=${encodeURIComponent(error.message)}`
      );
    }

    revalidatePath(`/panel/kulupler/kulup/${clubId}/facilities`);
    revalidatePath(`/panel/kulupler/kulup/${clubId}/facilities/${id}`);
    redirect(`/panel/kulupler/kulup/${clubId}/facilities/${id}?ok=updated`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(
      `/panel/kulupler/kulup/${clubId}/facilities/${id}?error=${encodeURIComponent(
        e?.message ?? "unknown_error"
      )}`
    );
  }
}

export async function deleteFacility(fd: FormData): Promise<void> {
  const clubId = toStr(fd.get("club_id")) ?? "";
  const id = toStr(fd.get("id")) ?? "";
  try {
    const { user } = await getUserOrRedirect();
    if (!(await hasClubAdmin(user.id, clubId))) {
      redirect(`/panel/kulupler/kulup/${clubId}/facilities?error=forbidden`);
    }
    if (!id) {
      redirect(`/panel/kulupler/kulup/${clubId}/facilities?error=missing_id`);
    }

    const supabase = await createActionClient();
    const { error } = await supabase
      .from("facilities")
      .delete()
      .eq("id", id)
      .eq("club_id", clubId);

    if (error) {
      redirect(
        `/panel/kulupler/kulup/${clubId}/facilities/${id}?error=${encodeURIComponent(error.message)}`
      );
    }

    revalidatePath(`/panel/kulupler/kulup/${clubId}/facilities`);
    redirect(`/panel/kulupler/kulup/${clubId}/facilities?ok=deleted`);
  } catch (e: any) {
    if (isNextRedirect(e)) throw e;
    redirect(
      `/panel/kulupler/kulup/${clubId}/facilities?error=${encodeURIComponent(
        e?.message ?? "unknown_error"
      )}`
    );
  }
}
