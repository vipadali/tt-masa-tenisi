// src/app/panel/kulup-basvurulari/actions.ts
"use server";

import { createRSCClient } from "@/lib/supabase/server";

/**
 * Kulüp başvurusunu onaylar.
 * - approve_club_request(p_request_id uuid, p_admin_note text, p_admin_role_key text)
 * - Tek imza sistemi varsa p_admin_role_key null bırakılır.
 */
export async function approveRequest(id: string, note?: string) {
  const supabase = await createRSCClient();

  const { data, error } = await supabase.rpc("approve_club_request", {
    p_request_id: id,
    p_admin_note: note ?? null,
    p_admin_role_key: null,
  });

  if (error) throw new Error(error.message);
  return (data as string) ?? null; // Dönen ID veya bilgi mesajı
}

/**
 * Kulüp başvurusunu reddeder.
 * - reject_club_request(p_request_id uuid, p_admin_note text)
 */
export async function rejectRequest(id: string, note: string) {
  const supabase = await createRSCClient();

  const { error } = await supabase.rpc("reject_club_request", {
    p_request_id: id,
    p_admin_note: note,
  });

  if (error) throw new Error(error.message);
}

/**
 * Kulüp başvurusunu siler.
 * - delete_club_request(p_request_id uuid)
 */
export async function deleteRequest(id: string) {
  const supabase = await createRSCClient();

  const { error } = await supabase.rpc("delete_club_request", {
    p_request_id: id,
  });

  if (error) throw new Error(error.message);
}
