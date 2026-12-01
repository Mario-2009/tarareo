// Utilidades puras para la lista de canciones: leer listas pegadas, detectar duplicados y elegir al azar.

export type SongInput = { title: string; artist: string };

const SEPARATORS = [" – ", " — ", " - ", "\t", " | "];

// Una canción por línea, en formato «Artista – Título». Sin separador, la línea entera es el título.
export function parseSongList(text: string): { songs: SongInput[]; skipped: number } {
  const songs: SongInput[] = [];
  let skipped = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\s*(\d+[.)]\s*|[-*•]\s+)/, "").trim();
    if (!line) continue;
    const sep = SEPARATORS.find((s) => line.includes(s));
    let artist = "";
    let title = line;
    if (sep) {
      const i = line.indexOf(sep);
      artist = line.slice(0, i).trim();
      title = line.slice(i + sep.length).trim();
    }
    if (!title || title.length > 200 || artist.length > 200) { skipped++; continue; }
    songs.push({ title, artist });
  }
  return { songs: songs.slice(0, 500), skipped: skipped + Math.max(0, songs.length - 500) };
}

// Clave para comparar: sin mayúsculas, acentos, paréntesis («(Remastered)», «(feat. …)») ni signos.
export function songKey(s: SongInput): string {
  const norm = (v: string) =>
    v.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/\(.*?\)|\[.*?\]/g, " ")
      .replace(/\b(feat|ft)\.?\s.*$/, " ")
      .replace(/[^a-z0-9ñ]+/g, " ").trim();
  return `${norm(s.title)}|${norm(s.artist)}`;
}

// Devuelve, para cada canción, el título de la que la repite (o null).
export function findDuplicates<T extends SongInput & { id: string }>(list: T[]): Map<string, string> {
  const seen = new Map<string, T>();
  const dup = new Map<string, string>();
  for (const s of list) {
    const k = songKey(s);
    const prev = seen.get(k);
    if (prev) dup.set(s.id, prev.title);
    else seen.set(k, s);
  }
  return dup;
}

// Mezcla de Fisher-Yates; la fuente aleatoria se puede inyectar para las pruebas.
export function pickRandom<T>(items: T[], n: number, rand: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, Math.max(0, n));
}

export function decadeOf(year: number | null | undefined): string | null {
  return year ? `${Math.floor(year / 10) * 10}` : null;
}
