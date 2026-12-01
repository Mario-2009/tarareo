import { FONTS, type Design } from "@/lib/bingo/design";

// Cartón en pantalla. Mismo diseño y proporciones que el PDF.
// Los tamaños van en «cqw» (porcentaje del ancho del cartón) para que se vea igual de grande o de pequeño.
export function CardView({ design, songs, cells, number, logoUrl, backgroundUrl }: {
  design: Design; songs: ({ title: string; artist: string } | null)[]; cells: number; number?: number;
  logoUrl?: string; backgroundUrl?: string; compact?: boolean;
}) {
  const side = Math.sqrt(cells);
  const cq = (n: number) => `${n}cqw`;
  return (
    <div className="relative overflow-hidden" style={{ containerType: "inline-size", background: design.background, color: design.text, border: `2px solid ${design.primary}`, fontFamily: FONTS[design.font].css, aspectRatio: "0.8", display: "flex", flexDirection: "column" }}>
     <div className="flex flex-1 flex-col" style={{ padding: cq(3), gap: cq(2.2) }}>
      {backgroundUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={backgroundUrl} alt="" className="pointer-events-none absolute inset-0 size-full object-cover" style={{ opacity: 0.25 }} />
      )}
      <div className="relative flex items-start gap-2">
        {logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="Logo" style={{ maxHeight: cq(11), maxWidth: cq(18), objectFit: "contain" }} />
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold" style={{ fontSize: cq(5.4), lineHeight: 1.1 }}>{design.title}</div>
          {design.subtitle && <div className="truncate" style={{ fontSize: cq(3.3) }}>{design.subtitle}</div>}
        </div>
        {number != null && <div className="font-bold whitespace-nowrap" style={{ color: design.primary, fontSize: cq(3.8) }}>Nº {String(number).padStart(3, "0")}</div>}
      </div>
      <div className="relative grid flex-1" style={{ gridTemplateColumns: `repeat(${side}, minmax(0, 1fr))`, gap: cq(0.9) }}>
        {Array.from({ length: cells }, (_, i) => {
          const song = songs[i];
          return (
            <div key={i} className="flex min-w-0 flex-col items-center justify-center overflow-hidden text-center"
              style={{ background: design.cell, border: `1px solid ${design.primary}`, padding: cq(0.9) }}>
              {song ? (
                <>
                  <b className="line-clamp-3 break-words" style={{ fontSize: cq(side === 5 ? 2.5 : side === 4 ? 3 : 3.8), lineHeight: 1.12 }}>{song.title}</b>
                  {design.showArtist && song.artist && <span className="mt-0.5 line-clamp-1" style={{ fontSize: cq(side === 5 ? 1.8 : 2.1) }}>{song.artist}</span>}
                </>
              ) : null}
            </div>
          );
        })}
      </div>
      {design.footer && <div className="relative truncate text-center" style={{ fontSize: cq(2.8) }}>{design.footer}</div>}
     </div>
    </div>
  );
}
