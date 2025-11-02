//src\app\panel\club-requests\actions.ts
"use server";

import { createRSCClient } from "@/lib/supabase/server";

export async function approveRequest(id: string, note?: string) {
  const supabase = await createRSCClient();
  const { data, error } = await supabase.rpc("approve_club_request", {
    p_request_id: id,
    p_admin_note: note ?? null,
    p_admin_role_key: null, // tek imza varsa kaldırılabilir
  });
  if (error) throw new Error(error.message);
  return (data as string) ?? null;
}

export async function rejectRequest(id: string, note: string) {
  const supabase = await createRSCClient();
  const { error } = await supabase.rpc("reject_club_request", {
    p_request_id: id,
    p_admin_note: note,
  });
  if (error) throw new Error(error.message);
}

export async function deleteRequest(id: string) {
  const supabase = await createRSCClient();
  const { error } = await supabase.rpc("delete_club_request", {
    p_request_id: id,
  });
  if (error) throw new Error(error.message);
}
