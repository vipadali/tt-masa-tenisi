"use client";

import { useRouter } from "next/navigation";
import React, { useState, useTransition, ChangeEvent } from "react";

import { approveRequest, rejectRequest, deleteRequest } from "./actions";

/* ————— Onay ————— */
export const ApproveForm: React.FC<{ id: string }> = ({ id }) => {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-2">
      <textarea
        value={note}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setNote(e.target.value)}
        placeholder="Admin notu (opsiyonel)"
        className="h-9 w-64 resize-none rounded-md border p-2 text-sm"
      />
      <button
        type="button"
        onClick={() =>
          startTransition(async () => {
            try {
              await approveRequest(id, note || undefined);
              router.refresh();
              alert("Onaylandı ve kulüp oluşturuldu. Talep sahibi admin olarak atandı.");
            } catch (e: any) {
              alert(e?.message ?? "Onay hatası");
            }
          })
        }
        disabled={isPending}
        className="h-9 rounded-md bg-green-600 px-3 text-white disabled:opacity-60"
      >
        {isPending ? "Onaylanıyor..." : "Onayla"}
      </button>
    </div>
  );
};

/* ————— Reddet ————— */
export const RejectForm: React.FC<{ id: string }> = ({ id }) => {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-2">
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Red gerekçesi"
        className="h-9 w-64 resize-none rounded-md border p-2 text-sm"
      />
      <button
        type="button"
        onClick={() =>
          startTransition(async () => {
            try {
              await rejectRequest(id, note.trim());
              router.refresh();
              alert("Talep reddedildi.");
            } catch (e: any) {
              alert(e?.message ?? "Red hatası");
            }
          })
        }
        disabled={isPending || !note.trim()}
        className="h-9 rounded-md bg-yellow-600 px-3 text-white disabled:opacity-60"
      >
        {isPending ? "Reddediliyor..." : "Reddet"}
      </button>
    </div>
  );
};

/* ————— Sil ————— */
export const DeleteButton: React.FC<{ id: string }> = ({ id }) => {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      onClick={() =>
        startTransition(async () => {
          const ok = confirm("Bu talebi silmek istediğinizden emin misiniz?");
          if (!ok) return;
          try {
            await deleteRequest(id);
            router.refresh();
            alert("Talep silindi.");
          } catch (e: any) {
            alert(e?.message ?? "Silme hatası");
          }
        })
      }
      disabled={isPending}
      className="h-9 rounded-md bg-red-600 px-3 text-white disabled:opacity-60"
    >
      {isPending ? "Siliniyor..." : "Sil"}
    </button>
  );
};
