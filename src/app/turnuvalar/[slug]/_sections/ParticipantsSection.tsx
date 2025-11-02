// src/app/turnuvalar/[slug]/_sections/ParticipantsSection.tsx
import { foldTR } from "../_lib/format";
import { getClient } from "../_lib/supa";
import { Tournament } from "../_lib/types";

export default async function ParticipantsSection({
  t,
  sp,
}: {
  t: Tournament;
  sp: { [k: string]: string | string[] | undefined };
}) {
  const supabase = await getClient();

  const mq = (sp.mq ?? "").toString().trim();
  const gender = (sp.gender ?? "").toString().trim();

  let query = supabase
    .from("tournament_players")
    .select("id, full_name, club_name, gender")
    .eq("tournament_id", t.id)
    .order("full_name", { ascending: true });

  if (gender && gender !== "ALL") {
    query = query.eq("gender", gender);
  }

  const { data } = await query;
  let players = data ?? [];

  // Türkçe-insensitive arama
  if (mq) {
    const q = foldTR(mq);
    players = players.filter(
      (p) =>
        foldTR(p.full_name).includes(q) ||
        foldTR(p.club_name ?? "").includes(q)
    );
  }

  return (
    <div className="grid md:grid-cols-[320px,1fr] gap-6">
      {/* Filtre paneli */}
      <form
        action={`/turnuvalar/${t.slug ?? t.id}`}
        className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-4 h-fit"
      >
        <h3 className="font-semibold mb-3">Filtreler</h3>

        <label className="text-sm text-gray-600">İsim / Kulüp</label>
        <input
          name="mq"
          defaultValue={mq}
          placeholder="Ad, soyad veya kulüp"
          className="mt-1 mb-3 w-full border rounded-lg px-3 py-2 text-sm"
        />

        <label className="text-sm text-gray-600">Cinsiyet</label>
        <select
          name="gender"
          defaultValue={gender}
          className="mt-1 mb-4 w-full border rounded-lg px-2 py-2 text-sm"
        >
          <option value="ALL">Tümü</option>
          <option value="F">Kız</option>
          <option value="M">Erkek</option>
        </select>

        <input type="hidden" name="tab" value="katilimcilar" />

        <div className="flex gap-2">
          <button className="h-9 flex-1 rounded-md bg-red-600 px-4 text-white hover:bg-red-700">
            Uygula
          </button>
          <a
            href={`/turnuvalar/${t.slug ?? t.id}?tab=katilimcilar`}
            className="h-9 flex-1 inline-flex items-center justify-center rounded-md border px-4 hover:bg-gray-50"
          >
            Temizle
          </a>
        </div>
      </form>

      {/* Liste */}
            {/* Sağ: kırmızı başlıklı liste */}
      <div className="bg-white rounded-2xl ring-1 ring-gray-200 overflow-hidden">
        {/* Header */}
        <div className="hidden md:grid grid-cols-[140px,1.2fr,86px,1.2fr,90px,100px] items-center text-[13px] font-semibold text-gray-50 uppercase tracking-wide bg-red-600 px-4 py-2 border-b">
        </div> <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-red-600 text-white text-[13px] font-semibold uppercase tracking-wide">
              <th className="px-4 py-3 text-left w-12">#</th>
              <th className="px-4 py-3 text-left">Oyuncu</th>
              <th className="px-4 py-3 text-left">Kulüp</th>
              <th className="px-4 py-3 text-left w-24">Cinsiyet</th>
            </tr>
          </thead>
          <tbody>
            {players.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-gray-600">
                  Kayıt bulunamadı.
                </td>
              </tr>
            ) : (
              players.map((p, i) => (
                <tr
                  key={p.id}
                  className={`border-b border-gray-200 hover:bg-red-50/40 ${
                    i % 2 === 0 ? "bg-white" : "bg-gray-50"
                  }`}
                >
                  <td className="px-4 py-3 tabular-nums">{i + 1}</td>
                  <td className="px-4 py-3 font-semibold text-gray-900 uppercase">
                    {p.full_name}
                  </td>
                  <td className="px-4 py-3 text-gray-700">{p.club_name ?? "—"}</td>
                  <td className="px-4 py-3">
                    {p.gender === "F" ? "Kız" : p.gender === "M" ? "Erkek" : "—"}  {/* <-- DÜZELTİLDİ */}
                    </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
