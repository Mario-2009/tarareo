"use server";

import { getUser } from "@/lib/supabase/server";
import { parseVideoTitle, playlistIdFrom } from "@/lib/bingo/youtube";

type Result = { lines: string; count: number; skipped: number } | { error: string };

// Lee una lista pública de YouTube con la API oficial y devuelve «Artista – Título» por línea
// para que el usuario la revise antes de añadirla. La clave de la API solo vive en el servidor.
export async function fetchYoutubePlaylist(link: string): Promise<Result> {
  const { user } = await getUser();
  if (!user) return { error: "Inicia sesión de nuevo." };
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return { error: "La importación desde YouTube todavía no está activada en esta web." };
  const id = playlistIdFrom(String(link ?? "").slice(0, 500));
  if (!id) return { error: "Pega el enlace de una lista de YouTube (tiene que llevar «list=»)." };

  const lines: string[] = [];
  let skipped = 0;
  let page = "";
  for (let i = 0; i < 10; i++) {
    const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
    url.search = new URLSearchParams({ part: "snippet", maxResults: "50", playlistId: id, key, ...(page ? { pageToken: page } : {}) }).toString();
    const res = await fetch(url, { cache: "no-store" });
    if (res.status === 404) return { error: "No encontramos esa lista. Comprueba que sea pública o no listada." };
    if (!res.ok) return { error: "YouTube no ha respondido. Inténtalo de nuevo en un momento." };
    const data = (await res.json()) as { nextPageToken?: string; items?: { snippet?: { title?: string; videoOwnerChannelTitle?: string } }[] };
    for (const it of data.items ?? []) {
      const parsed = parseVideoTitle(it.snippet?.title ?? "", it.snippet?.videoOwnerChannelTitle ?? "");
      if (!parsed) { skipped++; continue; }
      lines.push(parsed.artist ? `${parsed.artist} – ${parsed.title}` : parsed.title);
    }
    if (!data.nextPageToken) break;
    page = data.nextPageToken;
  }
  return { lines: lines.join("\n"), count: lines.length, skipped };
}
