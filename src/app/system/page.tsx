import { createRSCClient } from "@/lib/supabase/server";

export default async function SystemHome() {
  const supabase = await createRSCClient();
  const { data: u } = await supabase.auth.getUser();

  // Örnek: aktif kullanıcının sistem rolleri
  const { data: roles } = await supabase
    .from("user_system_roles")
    .select("role_key,granted_at")
    .eq("user_id", u.user?.id ?? "00000000-0000-0000-0000-000000000000");

  return (
    <main className="space-y-3">
      <h2 className="text-xl font-semibold">System</h2>
      <pre className="rounded-md bg-gray-100 p-3 text-xs">
        {JSON.stringify({ user: u.user?.id ?? null, roles }, null, 2)}
      </pre>
    </main>
  );
}
