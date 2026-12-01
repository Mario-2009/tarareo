import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getPublicState, qrSvg } from "@/lib/game/data";
import { getSite } from "@/lib/site";
import { Logo } from "@/components/Logo";
import { LiveRefresh } from "@/components/game/LiveRefresh";
import { Confetti } from "@/components/ui/Confetti";

export const metadata: Metadata = { title: "Pantalla", robots: { index: false } };

// Pantalla para la tele o el proyector. Solo lee el estado público de la partida.
export default async function PantallaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [pub, site] = await Promise.all([getPublicState(id), getSite()]);
  if (!pub) notFound();
  const h = await headers();
  const joinUrl = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}/jugar/${pub.code}`;
  const qr = pub.play_mode !== "impreso" && pub.status !== "terminada" ? await qrSvg(joinUrl) : null;
  const playing = pub.status === "en_juego";
  const lastWinner = pub.winners.at(-1);

  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-bg">
      <LiveRefresh channel={`screen-${id}`} tables={[{ table: "game_public", filter: `game_id=eq.${id}` }]} />
      <div className="mx-auto grid min-h-full max-w-[1800px] grid-rows-[auto_1fr_auto] gap-[2.5vh] p-[3vh] lg:grid-cols-[minmax(0,1fr)_minmax(280px,26vw)]">
        <header className="flex flex-wrap items-center justify-between gap-6 lg:col-span-2">
          <div className="flex items-center gap-[2vw]">
            <Logo name={site.brand.name} size={44} />
            <div className="border-l border-line pl-[2vw]">
              <div className="font-display text-[clamp(20px,2.2vw,40px)] font-bold">{pub.bingo_name}</div>
              <div className="text-[clamp(14px,1.3vw,24px)] text-muted">Ronda {Math.min(pub.round_index + 1, pub.round_count)} · se juega a {pub.round_rule === "linea" ? "línea" : "bingo"}</div>
            </div>
          </div>
          {pub.round_prize && <div className="text-[clamp(14px,1.3vw,24px)] text-muted">Premio: <b className="text-text">{pub.round_prize}</b></div>}
        </header>

        <main className="flex min-h-[40vh] flex-col justify-between rounded-[28px] bg-surface p-[clamp(20px,3vw,56px)]">
          <div className="flex items-baseline justify-between text-[clamp(16px,1.5vw,28px)] text-muted">
            <span>{pub.position ? <>Canción <b className="font-display text-[1.5em] text-text">{pub.position}</b> de {pub.total}</> : `${pub.total} canciones`}</span>
            <span>{pub.status === "pausada" ? "En pausa" : pub.status === "terminada" ? "Partida terminada" : pub.status === "preparada" ? "A punto de empezar" : ""}</span>
          </div>
          <div className="flex h-[18vh] items-end justify-center gap-[1.2vw]" aria-hidden="true">
            {[0.2, 0.7, 0.4, 0.9, 0.1, 0.6, 0.3].map((d, i) => (
              <span key={i} className={`eq w-[2.6vw] max-w-12 rounded-t-[10px] rounded-b ${i % 3 === 2 ? "bg-primary" : "bg-meter"}`}
                style={{ height: "100%", animationDelay: `-${d}s`, animationPlayState: playing ? "running" : "paused", transform: playing ? undefined : "scaleY(.35)" }} />
            ))}
          </div>
          <div key={`${pub.position}-${pub.current_title ?? ""}-${pub.status}`} className="title-in text-center">
            {pub.status === "terminada" ? (
              <div className="font-display text-[clamp(36px,5vw,96px)] font-bold leading-none">¡Gracias por jugar!</div>
            ) : pub.current_title ? (
              <>
                <div className="font-display text-[clamp(36px,5vw,96px)] font-bold leading-none tracking-tight">{pub.current_title}</div>
                <div className="mt-3 text-[clamp(18px,2vw,36px)] text-muted">{pub.current_artist}</div>
              </>
            ) : (
              <>
                <div className="font-display text-[clamp(36px,5vw,96px)] font-bold leading-none tracking-tight">{pub.position ? "¿La reconoces?" : "Prepara tu cartón"}</div>
                {pub.position > 0 && <div className="mt-3 text-[clamp(16px,1.6vw,30px)] text-muted">El título aparece al pasar a la siguiente</div>}
              </>
            )}
          </div>
        </main>

        <aside className="flex flex-col gap-[2vh]">
          {pub.pending_claims > 0 && (
            <div className="pulse rounded-[22px] border-2 border-primary p-5">
              <div className="font-display text-[clamp(28px,2.6vw,48px)] font-bold leading-none text-primary">¡Aviso!</div>
              <div className="mt-2 text-[clamp(14px,1.2vw,22px)] text-muted">El organizador lo está comprobando</div>
            </div>
          )}
          {lastWinner && (
            <div key={pub.winners.length} className="title-in relative rounded-[22px] bg-primary p-5 text-[#0E1116]">
              <Confetti />
              <div className="font-display text-[clamp(24px,2.2vw,40px)] font-bold leading-none">¡{lastWinner.kind === "linea" ? "Línea" : "Bingo"}!</div>
              <div className="mt-2 text-[clamp(16px,1.4vw,26px)]">Cartón {lastWinner.card}{lastWinner.name ? ` · ${lastWinner.name}` : ""}</div>
            </div>
          )}
          {qr && (
            <div className="flex items-center gap-4 rounded-[22px] bg-surface p-5">
              <div className="size-[clamp(96px,8vw,160px)] flex-none overflow-hidden rounded-xl bg-white p-1" dangerouslySetInnerHTML={{ __html: qr }} />
              <div>
                <div className="text-[clamp(13px,1.1vw,20px)] text-muted">Únete con el código</div>
                <div className="font-display text-[clamp(28px,2.6vw,52px)] font-bold tracking-[0.06em]">{pub.code}</div>
              </div>
            </div>
          )}
          {pub.winners.length > 1 && (
            <div className="rounded-[22px] bg-surface p-5 text-[clamp(14px,1.2vw,22px)]">
              <div className="text-muted">Ganadores</div>
              {pub.winners.map((w, i) => <div key={i}><b>Ronda {w.round + 1}</b> · cartón {w.card}{w.name ? ` · ${w.name}` : ""}</div>)}
            </div>
          )}
        </aside>

        <footer className="flex flex-wrap items-center gap-3 text-[clamp(14px,1.2vw,22px)] lg:col-span-2">
          {pub.recent.length > 0 && <span className="text-muted">Ya han sonado</span>}
          {pub.recent.slice(0, 4).map((r) => (
            <span key={r.n} className="rounded-xl bg-surface px-3.5 py-2"><b className="text-primary">{r.n}</b> {r.title} · {r.artist}</span>
          ))}
        </footer>
      </div>
    </div>
  );
}
