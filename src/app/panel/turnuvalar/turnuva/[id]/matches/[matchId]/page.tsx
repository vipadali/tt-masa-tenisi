// src/app/panel/turnuvalar/turnuva/[id]/matches/[matchId]/page.tsx
import Link from "next/link";
import { redirect } from "next/navigation";

import { createRSCClient } from "@/lib/supabase/server";

type PageProps = {
  params: Promise<{ id: string; matchId: string }>;
};

type Player = { id: string; full_name: string };

export const metadata = { title: "Maçı Düzenle" };

export default async function EditMatchPage({ params }: PageProps) {
  const { id, matchId } = await params;
  const supabase = await createRSCClient();

  // Maçı çek
  const { data: m, error: me } = await supabase
    .from("tournament_matches")
    .select("id,left_player_id,right_player_id,score_str,division,stage,status")
    .eq("tournament_id", id)
    .eq("id", matchId)
    .maybeSingle();

  if (me || !m) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-8">
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {me ? `Hata: ${me.message}` : "Kayıt bulunamadı."}
        </div>
        <div className="mt-4">
          <Link  href={`/panel/turnuvalar/turnuva/${id}/matches`} className="text-sm text-red-700 underline">
            ← Listeye dön
          </Link >
        </div>
      </main>
    );
  }

  // Oyuncular (dropdown için)
  const { data: players } = await supabase
    .from("tournament_players")
    .select("id,full_name")
    .eq("tournament_id", id)
    .order("full_name");

  // ❗ Server Action: EXPORT YOK — component içinde tanımlı
  const updateMatch = async (formData: FormData) => {
    "use server";

    const tournament_id = String(formData.get("tournament_id") || "");
    const match_id = String(formData.get("match_id") || "");

    const left_player_id = (formData.get("left_player_id") as string) || null;
    const right_player_id = (formData.get("right_player_id") as string) || null;
    const score_str = (formData.get("score_str") as string) || null;
    const division = (formData.get("division") as string) || null; // MEN/WOMEN/MIXED/UNKNOWN
    const stage = (formData.get("stage") as string) || null;
    const status = (formData.get("status") as string) || null;     // SCHEDULED/IN_PROGRESS/COMPLETED/WALKOVER/CANCELLED

    if (!tournament_id || !match_id) {
      redirect(`/panel/turnuvalar/turnuva/${tournament_id}/matches?err=Eksik+parametre`);
    }

    const sb = await createRSCClient();
    const { error } = await sb
      .from("tournament_matches")
      .update({ left_player_id, right_player_id, score_str, division, stage, status })
      .eq("id", match_id)
      .eq("tournament_id", tournament_id);

    if (error) {
      redirect(
        `/panel/turnuvalar/turnuva/${tournament_id}/matches?` +
          new URLSearchParams({ err: error.message }).toString()
      );
    }

    redirect(`/panel/turnuvalar/turnuva/${tournament_id}/matches?ok=updated`);
  };

  return (
    <main className="mx-auto max-w-2xl px-6 py-8">
      <h1 className="text-xl font-semibold text-gray-900">Maçı Düzenle</h1>
      <p className="mt-1 text-sm text-gray-500">
        Oyuncuları değiştir, skor gir, kategori / aşama / durum güncelle.
      </p>

      <form action={updateMatch} className="mt-6 grid gap-4 rounded-2xl border bg-white p-6 shadow-sm">
        <input type="hidden" name="tournament_id" value={id} />
        <input type="hidden" name="match_id" value={m.id} />

        <label className="grid gap-1 text-sm">
          <span className="text-xs text-gray-500">Sol Oyuncu</span>
          <select
            name="left_player_id"
            defaultValue={m.left_player_id ?? ""}
            className="rounded-lg border border-gray-300 px-3 py-2"
          >
            <option value="">—</option>
            {(players as Player[] | null ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-xs text-gray-500">Sağ Oyuncu</span>
          <select
            name="right_player_id"
            defaultValue={m.right_player_id ?? ""}
            className="rounded-lg border border-gray-300 px-3 py-2"
          >
            <option value="">—</option>
            {(players as Player[] | null ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-xs text-gray-500">Skor</span>
          <input
            name="score_str"
            defaultValue={m.score_str ?? ""}
            placeholder="3-1"
            className="rounded-lg border border-gray-300 px-3 py-2"
          />
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-xs text-gray-500">Kategori</span>
          <select
            name="division"
            defaultValue={m.division}
            className="rounded-lg border border-gray-300 px-3 py-2"
          >
            <option value="MEN">Erkek</option>
            <option value="WOMEN">Kadın</option>
            <option value="MIXED">Karma</option>
            <option value="UNKNOWN">Bilinmiyor</option>
          </select>
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-xs text-gray-500">Aşama / Tur</span>
          <input
            name="stage"
            defaultValue={m.stage ?? ""}
            placeholder="Grup A / Çeyrek Final ..."
            className="rounded-lg border border-gray-300 px-3 py-2"
          />
        </label>

        <label className="grid gap-1 text-sm">
          <span className="text-xs text-gray-500">Durum</span>
          <select
            name="status"
            defaultValue={m.status}
            className="rounded-lg border border-gray-300 px-3 py-2"
          >
            <option value="SCHEDULED">Planlandı</option>
            <option value="IN_PROGRESS">Devam Ediyor</option>
            <option value="COMPLETED">Tamamlandı</option>
            <option value="WALKOVER">Hükmen</option>
            <option value="CANCELLED">İptal</option>
          </select>
        </label>

        <div className="mt-2 flex justify-end gap-2">
          <a
            href={`/panel/turnuvalar/turnuva/${id}/matches`}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            Vazgeç
          </a>
          <button className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700">
            Kaydet
          </button>
        </div>
      </form>
    </main>
  );
}
