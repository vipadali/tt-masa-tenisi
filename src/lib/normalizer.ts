export function toUUID(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s) ? s : null;
}
export function toInt(v: unknown): number | null {
  const n = Number(String(v ?? "").trim());
  return Number.isFinite(n) && Number.isInteger(n) ? n : null;
}
export function toStr(v: unknown): string | null {
  const s = String(v ?? "").trim();
  return s.length ? s : null;
}
