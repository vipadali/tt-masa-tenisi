// Basit UI çevirileri (DB değerleri değişmez)
export function tGender(v?: string | null) {
  switch ((v ?? "").toLowerCase()) {
    case "male": return "Erkek";
    case "female": return "Kadın";
    default: return "—";
  }
}

export function tAthleteStatus(v?: string | null) {
  switch ((v ?? "").toUpperCase()) {
    case "ACTIVE": return "Aktif";
    case "INACTIVE": return "Pasif";
    default: return "—";
  }
}

export function tAnnouncementStatus(v?: string | null) {
  switch ((v ?? "").toLowerCase()) {
    case "draft": return "Taslak";
    case "published": return "Yayında";
    case "archived": return "Arşiv";
    default: return "—";
  }
}
