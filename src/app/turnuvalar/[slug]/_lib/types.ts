export type Tournament = {
  id: string;
  slug: string | null;
  name: string;
  // varsa kullandığın diğer başlıklar
  city: string | null;
  venue: string | null;
  type: string;
  status: string;
  starts_at: string | null;
  ends_at: string | null;
  poster_url: string | null;
  year: number | null;

  // İletişim / tesis
  venue_address: string | null;
  venue_info: string | null;
  parking_info: string | null;
  entrance_info: string | null;
  emergency_info: string | null;
  coordinator_name: string | null;
  coordinator_email: string | null;
  coordinator_phone: string | null;
  map_embed_url: string | null;
};

export type StageFilter =
  | "ALL" | "GROUP" | "R64" | "R32" | "R16" | "QF" | "SF" | "FINAL";

export type TAnnouncement = {
  id: string;
  slug: string | null;
  title: string;
  summary: string | null;
  image_url: string | null;
  published_at: string | null;
  status: string | null;
};

export type TPlayer = {
  id: string;
  full_name: string;
  gender: "F" | "M" | null;
  birth_year: number | null;
  club_name: string | null;
  status: string | null;
};

export type TRanking = {
  id: string;
  rank_no: number;
  points: number | null;
  division: string | null;
  player:
    | {
        full_name: string;
        club_name: string | null;
        gender: string | null;
        birth_year: number | null;
      }
    | null;
};

export type TMatch = {
  id: string;
  stage: string;
  round_no: number | null;
  group_name: string | null;
  match_no: number | null;
  left_player_id: string | null;
  right_player_id: string | null;
  table_no: number | null;
  scheduled_at: string | null;
  started_at?: string | null;
  finished_at: string | null;
  status: string;
  winner_player_id: string | null;
  score_str: string | null;
  division: string | null;
};
