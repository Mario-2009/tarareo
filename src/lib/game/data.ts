import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { createClient, getUser } from "@/lib/supabase/server";

export type GamePublic = {
  game_id: string; code: string; bingo_name: string; status: "preparada" | "en_juego" | "pausada" | "terminada"; play_mode: string;
  position: number; total: number; round_index: number; round_count: number; round_name: string; round_rule: "linea" | "bingo";
  round_prize: string; show_title: boolean; current_title: string | null; current_artist: string | null;
  recent: { n: number; title: string; artist: string }[];
  winners: { round: number; kind: string; card: number; name: string; prize: string }[];
  pending_claims: number;
};

export async function getPublicState(gameId: string) {
  const supabase = await createClient();
  if (!supabase || !/^[0-9a-f-]{36}$/.test(gameId)) return null;
  const { data } = await supabase.from("game_public").select("*").eq("game_id", gameId).maybeSingle();
  return data as GamePublic | null;
}

export async function getPublicByCode(code: string) {
  const supabase = await createClient();
  if (!supabase || !/^[0-9]{6}$/.test(code)) return null;
  const { data } = await supabase.from("game_public").select("*").eq("code", code).neq("status", "terminada").maybeSingle();
  return data as GamePublic | null;
}

export type OrganizerSong = { position: number; id: string; title: string; artist: string; audio_path: string | null; audioUrl?: string };

// Todo lo que necesita el organizador. Si la partida no es suya, la base de datos no la devuelve.
export async function getGame(id: string) {
  const { supabase, user } = await getUser();
  if (!supabase || !user || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: game } = await supabase.from("games").select("*").eq("id", id).maybeSingle();
  if (!game) notFound();
  const [{ data: songRows }, { data: participants }, { data: claims }, pub] = await Promise.all([
    supabase.from("game_songs").select("position, songs(id, title, artist, audio_path)").eq("game_id", id).order("position"),
    supabase.from("participants").select("id, name, joined_at, cards(number)").eq("game_id", id).order("joined_at"),
    supabase.from("claims").select("id, card_number, kind, round_index, valid, status, created_at, participants(name)").eq("game_id", id).order("created_at", { ascending: false }),
    getPublicState(id),
  ]);
  const songs: OrganizerSong[] = (songRows ?? []).map((r) => ({ position: r.position, ...(r.songs as unknown as Omit<OrganizerSong, "position">) }));
  if (game.music_mode === "mp3") {
    const paths = songs.map((s) => s.audio_path).filter((p): p is string => Boolean(p));
    if (paths.length) {
      const { data } = await supabase.storage.from("audios").createSignedUrls(paths, 4 * 3600);
      for (const s of songs) s.audioUrl = data?.find((d) => d.path === s.audio_path)?.signedUrl ?? undefined;
    }
  }
  return {
    game: game as { id: string; bingo_id: string; code: string; status: GamePublic["status"]; position: number; round_index: number; rounds: { name: string; rule: string; prize: string }[]; show_title: boolean; fragment_seconds: number; music_mode: "app" | "mp3"; play_mode: string },
    songs,
    participants: (participants ?? []).map((p) => ({ id: p.id as string, name: p.name as string, card: (p.cards as unknown as { number: number } | null)?.number ?? null })),
    claims: (claims ?? []).map((c) => ({ ...c, name: (c.participants as unknown as { name: string } | null)?.name ?? null })) as { id: string; card_number: number; kind: "linea" | "bingo"; round_index: number; valid: boolean; status: string; created_at: string; name: string | null }[],
    pub: pub!,
  };
}

export async function qrSvg(url: string) {
  return QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0E1116", light: "#FFFFFF" } });
}

export function searchLinks(title: string, artist: string) {
  const q = encodeURIComponent(`${artist} ${title}`.trim());
  return [
    { label: "Spotify", href: `https://open.spotify.com/search/${q}` },
    { label: "YouTube Music", href: `https://music.youtube.com/search?q=${q}` },
  ];
}
