import { NextResponse } from "next/server";

import { createActionClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const url = new URL(req.url);
  const supabase = await createActionClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/", url.origin));
}
