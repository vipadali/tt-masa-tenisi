// src/app/api/tournaments/[id]/media/route.ts
import { NextRequest, NextResponse } from "next/server";

import { getClient } from "@/app/turnuvalar/[slug]/_lib/supa"; // sende neredeyse

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params; // ✅ Next 15: params Promise

  const supabase = await getClient();
  const { data, error } = await supabase
    .from("tournament_media")
    .select("id, title, url, type, source, published_at")
    .eq("tournament_id", id)
    .order("published_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ items: data ?? [] });
}
