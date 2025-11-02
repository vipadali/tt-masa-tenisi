"use server";

import { redirect } from "next/navigation";

import { createActionClient } from "@/lib/supabase/server";

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "").trim();
  const next = String(formData.get("next") ?? "/");

  if (!email || !password) redirect("/login?error=Eksik+bilgi");

  const supabase = await createActionClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) redirect(`/login?error=${encodeURIComponent(error.message)}`);
  redirect(next);
}
