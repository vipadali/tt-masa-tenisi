import { getUserOrRedirect } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Klüplerim - ClubAdmin" };

export default async function MyClubsIndex() {
  const { user } = await getUserOrRedirect();
  const supabase = await createRSCClient();

  // SuperAdmin mi?
  const { data: isSA } = await supabase.rpc("is_superadmin", { p_user: user.id });

  let clubIds: string[] = [];
  if (isSA) {
    // SuperAdmin: tüm kulüpler
    const { data: allClubs, error } = await supabase
      .from("clubs")
      .select("id")
      .order("name");
    if (error) return <div className="text-sm text-red-600">Hata: {error.message}</div>;
    clubIds = (allClubs ?? []).map(c => c.id);
  } else {
    // ClubAdmin olduğu kulüpler
    const { data: roleRows, error } = await supabase
      .from("user_club_roles")
      .select("club_id")
      .eq("user_id", user.id)
      .eq("role_key", "ClubAdmin");
    if (error) return <div className="text-sm text-red-600">Hata: {error.message}</div>;
    clubIds = (roleRows ?? []).map(r => r.club_id);
  }

  if (clubIds.length === 0) {
    return (
      <main className="space-y-4">
        <h1 className="text-xl font-semibold">Klüplerim</h1>
        <div className="rounded-xl border bg-white p-4 text-sm text-gray-600">Yetkili olduğunuz kulüp bulunamadı.</div>
      </main>
    );
  }

  const { data: clubs, error: qerr } = await supabase
    .from("clubs")
    .select("id,name,city,status,logo_url")
    .in("id", clubIds)
    .order("name");
  if (qerr) return <div className="text-sm text-red-600">Hata: {qerr.message}</div>;

  return (
    <main className="space-y-4">
      <h1 className="text-xl font-semibold">Klüplerim{isSA ? " (SuperAdmin)" : ""}</h1>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {(clubs ?? []).map(c => (
          <li key={c.id} className="rounded-2xl border bg-white p-4">
            <div className="flex items-center gap-3">
              {c.logo_url ? (
                <img src={c.logo_url} alt={c.name} className="h-10 w-10 rounded object-cover" />
              ) : (
                <span className="inline-flex h-10 w-10 items-center justify-center rounded bg-gray-200 text-sm font-semibold">
                  {c.name?.[0]?.toUpperCase() ?? "C"}
                </span>
              )}
              <div>
                <div className="font-medium">{c.name}</div>
                <div className="text-xs text-gray-500">{c.city ?? "-"} · {c.status}</div>
              </div>
            </div>
            <div className="mt-3 text-right">
              <a className="text-sm underline" href={`/panel/club/${c.id}`}>Panele git</a>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
