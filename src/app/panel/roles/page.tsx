import {
  grantSystemRole,
  revokeSystemRole,
  grantClubRole,
  revokeClubRole,
  grantTournamentRole,
  revokeTournamentRole,
} from "./actions";

import { getUserOrRedirect, assertSuperAdmin } from "@/lib/authz";
import { createRSCClient } from "@/lib/supabase/server";

export const metadata = { title: "Kullanıcı Roller - SuperAdmin" };

/** Basit tipler (RPC/select dönüşleri için) */
type UserLite = { id: string; email: string; created_at: string };
type ClubLite = { id: string; name: string };
type TournamentLite = { id: string; name: string; year: number | null };
type SysRole = { user_id: string; role_key: string };
type ClubRole = { user_id: string; club_id: string; role_key: string };
type TourRole = { user_id: string; tournament_id: string; role_key: string };

function RoleBadge({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center rounded-md bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-700 ring-1 ring-red-100">
      {children}
    </span>
  );
}

export default async function RolesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const ok = typeof sp.ok === "string" ? sp.ok : "";
  const error = typeof sp.error === "string" ? decodeURIComponent(sp.error) : "";

  const { user } = await getUserOrRedirect();
  await assertSuperAdmin(user.id);

  const supabase = await createRSCClient();

  // Kullanıcı arama (email ile)
  const { data: usersRaw, error: uerr } = await supabase.rpc("find_user_by_email", {
    p_q: q || null,
    p_limit: 50,
  });
  if (uerr) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Hata: {uerr.message}
        </div>
      </main>
    );
  }
  const users = (usersRaw ?? []) as UserLite[];

  // Referans listeleri
  const [{ data: clubsRaw }, { data: tournamentsRaw }] = await Promise.all([
    supabase.from("clubs").select("id,name").order("name"),
    supabase.from("tournaments").select("id,name,year").order("year", { ascending: false }),
  ]);
  const clubs = (clubsRaw ?? []) as ClubLite[];
  const tournaments = (tournamentsRaw ?? []) as TournamentLite[];

  // Kullanıcı rollerini toplu çek
  const userIds = users.map((u: UserLite) => u.id);
  const [sysRolesRes, clubRolesRes, tourRolesRes] = await Promise.all([
    supabase.from("user_system_roles").select("user_id,role_key").in("user_id", userIds),
    supabase.from("user_club_roles").select("user_id,club_id,role_key").in("user_id", userIds),
    supabase.from("user_tournament_roles").select("user_id,tournament_id,role_key").in("user_id", userIds),
  ]);
  const sysRoles = (sysRolesRes.data ?? []) as SysRole[];
  const clubRoles = (clubRolesRes.data ?? []) as ClubRole[];
  const tourRoles = (tourRolesRes.data ?? []) as TourRole[];

  // Yardımcılar
  const sysOf = (uid: string) => sysRoles.filter((r) => r.user_id === uid).map((r) => r.role_key);
  const clubsOf = (uid: string) => clubRoles.filter((r) => r.user_id === uid);
  const toursOf = (uid: string) => tourRoles.filter((r) => r.user_id === uid);

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      {/* Başlık */}
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Kullanıcı Roller</h1>
        <p className="mt-1 text-sm text-gray-500">
          Kullanıcılara atanmış rollerin yönetimi. Email ile arama yaparak kullanıcı seçin.
        </p>
      </header>

      {/* Flash */}
      {!!ok && (
        <div className="mb-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          İşlem: {ok}
        </div>
      )}
      {!!error && (
        <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Arama */}
      <form method="get" className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            name="q"
            defaultValue={q}
            placeholder="E-posta ile ara…"
            className="w-80 rounded-lg border border-gray-300 bg-white px-3 py-2 outline-none transition focus:border-red-500 max-sm:w-full"
          />
          <button className="inline-flex items-center rounded-lg bg-red-600 px-3 py-2 font-medium text-white shadow-sm transition hover:bg-red-700">
            Ara
          </button>
          {q && (
            <a
              href="/panel/roles"
              className="inline-flex items-center rounded-lg border border-gray-300 px-3 py-2 font-medium text-gray-800 transition hover:bg-gray-50"
            >
              Temizle
            </a>
          )}
        </div>
      </form>

      {/* Masaüstü: Özet tablo */}
      <section className="mt-4 hidden rounded-2xl border bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b bg-gray-50/80 text-xs text-gray-500 backdrop-blur">
              <tr>
                <th className="px-4 py-2">Kullanıcı (E-posta)</th>
                <th className="px-4 py-2">Sistem</th>
                <th className="px-4 py-2">Kulüp</th>
                <th className="px-4 py-2">Turnuva</th>
                <th className="px-4 py-2">Kayıt</th>
                <th className="w-28 px-4 py-2 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u, i) => {
                const sys = sysOf(u.id);
                const cCount = clubsOf(u.id).length;
                const tCount = toursOf(u.id).length;
                return (
                  <tr
                    key={u.id}
                    className={`border-b last:border-0 transition ${
                      i % 2 === 1 ? "bg-gray-50/30" : "bg-white"
                    } hover:bg-gray-50`}
                  >
                    <td className="px-4 py-2 font-medium text-gray-900">{u.email}</td>
                    <td className="px-4 py-2">
                      {sys.length ? sys.map((r) => <RoleBadge key={r}>{r}</RoleBadge>) : <span className="text-gray-500">—</span>}
                    </td>
                    <td className="px-4 py-2 text-gray-700">{cCount || "—"}</td>
                    <td className="px-4 py-2 text-gray-700">{tCount || "—"}</td>
                    <td className="px-4 py-2 text-gray-700">{new Date(u.created_at).toLocaleString("tr-TR")}</td>
                    <td className="px-4 py-2 text-right">
                      <a
                        href={`#u-${u.id}`}
                        className="text-red-700 underline decoration-red-300 underline-offset-2 hover:text-red-800"
                      >
                        Yönet
                      </a>
                    </td>
                  </tr>
                );
              })}
              {!users.length && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                    E-posta ile arama yapın.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mobil + Detay: Yönetim kartları */}
      <ul className="mt-4 grid gap-4 md:gap-6">
        {users.map((u) => {
          const sys = sysOf(u.id);
          const cRoles = clubsOf(u.id);
          const tRoles = toursOf(u.id);

          return (
            <li key={u.id} id={`u-${u.id}`} className="space-y-4 rounded-2xl border bg-white p-4 shadow-sm">
              {/* Başlık */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-gray-900">{u.email}</div>
                  <div className="text-xs text-gray-500">{u.id}</div>
                </div>
                <div className="text-xs text-gray-500">
                  Kayıt: {new Date(u.created_at).toLocaleString("tr-TR")}
                </div>
              </div>

              {/* Sistem Rolü */}
              <section className="space-y-2">
                <div className="text-sm font-semibold">Sistem Rolü</div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm">
                    SuperAdmin: {sys.includes("SuperAdmin") ? "✓" : "—"}
                  </span>
                  {sys.includes("SuperAdmin") ? (
                    <form action={revokeSystemRole} className="ml-auto">
                      <input type="hidden" name="user_id" value={u.id} />
                      <input type="hidden" name="role_key" value="SuperAdmin" />
                      <button className="rounded border border-red-300 bg-white px-3 py-1.5 text-sm text-red-700 hover:bg-red-50">
                        Geri Al
                      </button>
                    </form>
                  ) : (
                    <form action={grantSystemRole} className="ml-auto">
                      <input type="hidden" name="user_id" value={u.id} />
                      <input type="hidden" name="role_key" value="SuperAdmin" />
                      <button className="rounded bg-red-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-red-700">
                        Ver
                      </button>
                    </form>
                  )}
                </div>
              </section>

              {/* Kulüp Yetkileri */}
              <section className="space-y-2">
                <div className="text-sm font-semibold">Kulüp Yetkisi</div>
                <div className="flex flex-wrap items-center gap-2">
                  <form action={grantClubRole} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="user_id" value={u.id} />
                    <input type="hidden" name="role_key" value="ClubAdmin" />
                    <select name="club_id" className="rounded-lg border border-gray-300 px-2 py-1.5">
                      {clubs.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button className="rounded bg-red-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-red-700">
                      Ver
                    </button>
                  </form>
                </div>

                <ul className="space-y-1 text-sm text-gray-700">
                  {cRoles.length ? (
                    cRoles.map((cr) => {
                      const cname = clubs.find((c) => c.id === cr.club_id)?.name ?? cr.club_id;
                      return (
                        <li key={`${cr.user_id}-${cr.club_id}-${cr.role_key}`} className="flex items-center gap-2">
                          <RoleBadge>ClubAdmin</RoleBadge>
                          <span>{cname}</span>
                          <form action={revokeClubRole} className="ml-auto">
                            <input type="hidden" name="user_id" value={u.id} />
                            <input type="hidden" name="club_id" value={cr.club_id} />
                            <input type="hidden" name="role_key" value={cr.role_key} />
                            <button className="rounded border border-red-300 bg-white px-2 py-1 text-xs text-red-700 hover:bg-red-50">
                              Sil
                            </button>
                          </form>
                        </li>
                      );
                    })
                  ) : (
                    <li className="text-xs text-gray-500">Kayıt yok.</li>
                  )}
                </ul>
              </section>

              {/* Turnuva Yetkileri */}
              <section className="space-y-2">
                <div className="text-sm font-semibold">Turnuva Yetkisi</div>
                <div className="flex flex-wrap items-center gap-2">
                  <form action={grantTournamentRole} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="user_id" value={u.id} />
                    <input type="hidden" name="role_key" value="TournamentAdmin" />
                    <select name="tournament_id" className="rounded-lg border border-gray-300 px-2 py-1.5">
                      {tournaments.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                          {t.year ? ` (${t.year})` : ""}
                        </option>
                      ))}
                    </select>
                    <button className="rounded bg-red-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-red-700">
                      Ver
                    </button>
                  </form>
                </div>

                <ul className="space-y-1 text-sm text-gray-700">
                  {tRoles.length ? (
                    tRoles.map((tr) => {
                      const tname = tournaments.find((t) => t.id === tr.tournament_id)?.name ?? tr.tournament_id;
                      return (
                        <li key={`${tr.user_id}-${tr.tournament_id}-${tr.role_key}`} className="flex items-center gap-2">
                          <RoleBadge>TournamentAdmin</RoleBadge>
                          <span>{tname}</span>
                          <form action={revokeTournamentRole} className="ml-auto">
                            <input type="hidden" name="user_id" value={u.id} />
                            <input type="hidden" name="tournament_id" value={tr.tournament_id} />
                            <input type="hidden" name="role_key" value={tr.role_key} />
                            <button className="rounded border border-red-300 bg-white px-2 py-1 text-xs text-red-700 hover:bg-red-50">
                              Sil
                            </button>
                          </form>
                        </li>
                      );
                    })
                  ) : (
                    <li className="text-xs text-gray-500">Kayıt yok.</li>
                  )}
                </ul>
              </section>
            </li>
          );
        })}

        {!users.length && (
          <li className="rounded-2xl border bg-white p-6 text-center text-sm text-gray-600">
            Arama sonucunu burada göreceksiniz.
          </li>
        )}
      </ul>
    </main>
  );
}
