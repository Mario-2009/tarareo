import { cache } from "react";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import type { CardSize } from "./config";

export type Round = { name: string; rule: "linea" | "bingo"; prize: string };
export type Bingo = {
  id: string; name: string; description: string; theme: string; category: string; language: string; audience: string;
  card_size: CardSize; card_count: number; play_mode: "digital" | "impreso" | "ambos";
  game_type: "clasico" | "lineas" | "completo" | "rondas"; rounds: Round[]; status: "borrador" | "listo";
  created_at: string; updated_at: string;
};
export type Song = { id: string; title: string; artist: string; album: string; year: number | null; genre: string; language: string; owner_id: string | null };

const SONG_COLS = "id,title,artist,album,year,genre,language,owner_id";

// Bingo propio con su lista de canciones. Si no es tuyo, la base de datos no lo devuelve y se responde 404.
export const getBingo = cache(async (id: string) => {
  const { supabase, user } = await getUser();
  if (!supabase || !user || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [{ data: bingo }, { data: rows }] = await Promise.all([
    supabase.from("bingos").select("*").eq("id", id).maybeSingle(),
    supabase.from("bingo_songs").select(`position, added_at, songs(${SONG_COLS})`).eq("bingo_id", id).order("added_at"),
  ]);
  if (!bingo) notFound();
  const songs = (rows ?? []).map((r) => r.songs as unknown as Song).filter(Boolean);
  return { supabase, user, bingo: bingo as Bingo, songs };
});

export async function getLibrary(filters: { q?: string; decada?: string; genero?: string; idioma?: string; artista?: string }) {
  const { supabase } = await getUser();
  if (!supabase) return { songs: [] as Song[], facets: { decades: [], genres: [], languages: [], artists: [] } };
  const { data } = await supabase.from("songs").select(SONG_COLS).order("artist").order("title").limit(2000);
  const all = (data ?? []) as Song[];
  const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => Boolean(x)))].sort((a, b) => a.localeCompare(b, "es"));
  const facets = {
    decades: uniq(all.map((s) => (s.year ? `${Math.floor(s.year / 10) * 10}` : null))),
    genres: uniq(all.map((s) => s.genre)),
    languages: uniq(all.map((s) => s.language)),
    artists: uniq(all.map((s) => s.artist)),
  };
  const q = filters.q?.trim().toLowerCase();
  const songs = all.filter((s) =>
    (!q || [s.title, s.artist, s.album].some((v) => v.toLowerCase().includes(q))) &&
    (!filters.decada || (s.year != null && `${Math.floor(s.year / 10) * 10}` === filters.decada)) &&
    (!filters.genero || s.genre === filters.genero) &&
    (!filters.idioma || s.language === filters.idioma) &&
    (!filters.artista || s.artist === filters.artista));
  return { songs, facets };
}
