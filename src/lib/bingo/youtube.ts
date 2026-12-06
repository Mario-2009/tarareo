// Convierte los títulos de vídeos de YouTube en «artista» y «título».
// Los títulos de YouTube no siguen un formato fijo, así que el resultado se revisa antes de añadirlo.

export function playlistIdFrom(input: string): string | null {
  const text = input.trim();
  try {
    const url = new URL(text);
    if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(url.hostname)) return null;
    const id = url.searchParams.get("list");
    return id && /^[A-Za-z0-9_-]{10,64}$/.test(id) ? id : null;
  } catch {
    return /^(PL|OLAK5uy_|UU|FL|RD|LL)[A-Za-z0-9_-]{8,62}$/.test(text) ? text : null;
  }
}

const NOISE = /\s*[([](?:[^)\]]*?\b(?:official|oficial|video|vídeo|videoclip|audio|lyrics?|letra|visualizer|hd|hq|4k|remaster(?:ed)?|live|en vivo|en directo|clip)\b[^)\]]*)[)\]]/gi;

function clean(s: string) {
  return s
    .replace(NOISE, "")
    .replace(/\s*\|\s*.*$/, "")
    .replace(/\s+(?:official|oficial)\s+(?:music\s+)?(?:video|vídeo|audio)\s*$/i, "")
    .replace(/["“”]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function cleanChannel(c: string) {
  return c.replace(/\s*-\s*Topic$/i, "").replace(/VEVO$/i, "").replace(/\s*(?:Official|Oficial)$/i, "").trim();
}

export function parseVideoTitle(title: string, channel: string): { artist: string; title: string } | null {
  if (!title || /^(?:Deleted|Private) video$/i.test(title) || /^Vídeo (?:eliminado|privado)$/i.test(title)) return null;
  const t = clean(title);
  const sep = t.match(/\s+[-–—]\s+/);
  if (sep && sep.index !== undefined) {
    const artist = t.slice(0, sep.index).trim();
    const song = t.slice(sep.index + sep[0].length).trim();
    if (artist && song) return { artist, title: song.replace(/\s+[-–—]\s+.*$/, "") };
  }
  return { artist: cleanChannel(channel), title: t };
}
