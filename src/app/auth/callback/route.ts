import { NextResponse } from "next/server";

import { createActionClient } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") || "/";

  const supabase = await createActionClient();
  if (code) {
    await supabase.auth.exchangeCodeForSession(code);
  } else {
    return NextResponse.redirect(new URL("/login?error=No+code", url.origin));
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
