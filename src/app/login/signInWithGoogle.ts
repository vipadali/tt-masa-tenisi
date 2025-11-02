"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { createActionClient } from "@/lib/supabase/server";

export async function signInWithGoogle(formData: FormData) {
  const origin = (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const next = String(formData.get("next") ?? "/");

  const supabase = await createActionClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { access_type: "offline", prompt: "consent" }
    },
  });

  if (error || !data?.url) redirect(`/login?error=${encodeURIComponent(error?.message || "oauth_url_missing")}`);
  redirect(data.url);
}
