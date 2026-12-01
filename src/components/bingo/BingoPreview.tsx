import { CARD_SIZES, songAdvice, type CardSize } from "@/lib/bingo/config";
import type { Bingo, Song } from "@/lib/bingo/data";

// Vista previa del bingo mientras se crea: datos y cómo se verán las casillas.
// Los cartones definitivos (únicos y numerados) se generan en la fase 3.
export function BingoPreview({ bingo, songs }: { bingo: Bingo; songs: Song[] }) {
  const size = bingo.card_size as CardSize;
  const cells = CARD_SIZES[size];
  const cols = Math.sqrt(cells);
  const sample = songs.slice(0, cells);
  const advice = songAdvice(size, songs.length);
  return (
    <aside aria-label="Vista previa" className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
      <div className="flex items-baseline justify-between gap-2">
        <b className="font-display text-lg">{bingo.name}</b>
        <span className="text-sm text-muted whitespace-nowrap">{songs.length} canciones</span>
      </div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cells }, (_, i) => {
          const s = sample[i];
          return (
            <div key={i} className={`min-h-14 rounded-lg p-1.5 text-[11.5px] leading-tight ${s ? "bg-[#232836]" : "border border-dashed border-line"}`}>
              {s && <><b className="block text-[12px]">{s.title}</b><span className="text-muted">{s.artist}</span></>}
            </div>
          );
        })}
      </div>
      <p className={`text-sm ${advice.ok ? "text-muted" : "text-primary"}`}>{advice.message}</p>
      <p className="text-xs text-muted">Vista previa con las primeras canciones. Los cartones únicos se generan en el siguiente bloque de desarrollo.</p>
    </aside>
  );
}
