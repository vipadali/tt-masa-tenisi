import { createRSCClient } from "@/lib/supabase/server";

export function getClient() {
  return createRSCClient();
}
