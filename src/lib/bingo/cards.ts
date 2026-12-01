// Generador de cartones: únicos, equilibrados (cada canción aparece un número parecido de veces)
// y con el menor solape posible entre cartones. Determinista a partir de una semilla.

export type GeneratedCard = { number: number; song_ids: string[]; fingerprint: string };

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Huella del cartón: el mismo conjunto de canciones da la misma huella, sin importar el orden.
export function fingerprint(ids: string[]): string {
  const str = [...ids].sort().join(",");
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

// Número de cartones distintos posibles: combinaciones de n canciones tomadas de k en k (con tope).
export function maxDistinctCards(n: number, k: number, cap = 1_000_000): number {
  if (k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) {
    r = (r * (n - k + i)) / i;
    if (r > cap) return cap;
  }
  return Math.round(r);
}

export class CardGenerationError extends Error {}

export function generateCards(songIds: string[], cells: number, count: number, seed: number): GeneratedCard[] {
  const songs = [...new Set(songIds)];
  if (songs.length <= cells) throw new CardGenerationError(`Hacen falta al menos ${cells + 1} canciones distintas.`);
  if (maxDistinctCards(songs.length, cells) < count) throw new CardGenerationError("No hay suficientes canciones para tantos cartones distintos.");

  const rand = mulberry32(seed);
  const usage = new Map(songs.map((s) => [s, 0]));
  const sets: Set<string>[] = [];
  const seen = new Set<string>();
  const cards: GeneratedCard[] = [];
  const attempts = 24;

  for (let n = 1; n <= count; n++) {
    let best: { ids: string[]; fp: string; overlap: number } | null = null;
    for (let a = 0; a < attempts; a++) {
      // Primero las canciones menos usadas; el azar decide entre las que van empatadas.
      const ids = [...songs]
        .map((s) => ({ s, k: usage.get(s)! + rand() * 1.5 }))
        .sort((x, y) => x.k - y.k)
        .slice(0, cells)
        .map((x) => x.s);
      const fp = fingerprint(ids);
      if (seen.has(fp)) continue;
      let overlap = 0;
      for (const prev of sets) {
        let shared = 0;
        for (const id of ids) if (prev.has(id)) shared++;
        if (shared > overlap) overlap = shared;
        if (best && overlap >= best.overlap) break;
      }
      if (!best || overlap < best.overlap) best = { ids, fp, overlap };
      if (overlap <= Math.ceil(cells / 2)) break;
    }
    if (!best) throw new CardGenerationError("No se han podido generar cartones distintos. Añade más canciones.");
    // Orden de las casillas al azar dentro del cartón.
    const grid = [...best.ids];
    for (let i = grid.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [grid[i], grid[j]] = [grid[j], grid[i]];
    }
    for (const id of grid) usage.set(id, usage.get(id)! + 1);
    seen.add(best.fp);
    sets.push(new Set(grid));
    cards.push({ number: n, song_ids: grid, fingerprint: best.fp });
  }
  return cards;
}
