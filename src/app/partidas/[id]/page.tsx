import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { getGame, qrSvg, searchLinks } from "@/lib/game/data";
import { controlAction, organizerClaimAction, resolveClaimAction } from "../actions";
import { Player } from "@/components/game/Player";
import { LiveRefresh } from "@/components/game/LiveRefresh";
import { Notice } from "@/components/bingo/Notice";
import { ConfirmButton } from "@/components/bingo/ConfirmButton";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const metadata: Metadata = { title: "Partida", robots: { index: false } };

const STATUS = { preparada: "Preparada", en_juego: "En juego", pausada: "En pausa", terminada: "Terminada" } as const;

export default async function PartidaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string }> }) {
  const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
  const { game, songs, participants, claims, pub } = await getGame(id);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const joinUrl = `${origin}/jugar/${game.code}`;
  const qr = game.play_mode !== "impreso" ? await qrSvg(joinUrl) : null;
  const current = songs.find((s) => s.position === game.position) ?? null;
  const played = songs.filter((s) => s.position < game.position).reverse();
  const pendingSongs = songs.filter((s) => s.position > game.position);
  const round = game.rounds[game.round_index] ?? game.rounds.at(-1)!;
  const pending = claims.filter((c) => c.status === "pendiente");
  const finished = game.status === "terminada";

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-5">
      <LiveRefresh channel={`organizer-${id}`} tables={[
        { table: "claims", filter: `game_id=eq.${id}` },
        { table: "participants", filter: `game_id=eq.${id}` },
        { table: "game_public", filter: `game_id=eq.${id}` },
      ]} />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <b className="text-lg">{pub.bingo_name}</b>
          <div className="text-sm text-muted">
            {STATUS[game.status]} · Ronda {Math.min(game.round_index + 1, game.rounds.length)} de {game.rounds.length}: {round.name} ({round.rule === "linea" ? "se juega a línea" : "se juega a bingo"}){round.prize ? ` · Premio: ${round.prize}` : ""}
          </div>
        </div>
        <a href={`/pantalla/${id}`} target="_blank" rel="noreferrer" className="tap gap-2 rounded-xl bg-surface px-3 text-sm font-semibold">Abrir pantalla pública ↗</a>
      </header>
      <Notice aviso={aviso} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Player gameId={id} song={current ? { position: current.position, title: current.title, artist: current.artist, audioUrl: current.audioUrl } : null}
            total={songs.length} status={game.status} fragment={game.fragment_seconds} mode={game.music_mode}
            links={current ? searchLinks(current.title, current.artist) : []} />

          <form action={controlAction.bind(null, id, "show_title", game.show_title ? 0 : 1)} className="flex items-center justify-between gap-3 rounded-xl bg-surface px-4 py-2">
            <span className="text-[15px]">Título en la pantalla pública: <b>{game.show_title ? "visible" : "oculto"}</b></span>
            <SubmitButton className="tap rounded-xl px-3 text-sm font-semibold text-primary">{game.show_title ? "Ocultar" : "Mostrar"}</SubmitButton>
          </form>

          <section className="flex flex-col gap-3" aria-labelledby="avisos">
            <h2 id="avisos" className="font-semibold">Avisos {pending.length > 0 && <span className="ml-1 rounded-full bg-primary px-2 text-sm text-[#0E1116]">{pending.length}</span>}</h2>
            {pending.map((c) => (
              <div key={c.id} className="pulse animate-in flex flex-col gap-2.5 rounded-[18px] border-2 border-primary p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <b className="font-display text-xl">¡{c.kind === "linea" ? "Línea" : "Bingo"}! · Cartón {String(c.card_number).padStart(3, "0")}</b>
                  <span className="text-sm text-muted">{c.name ?? "Cartón impreso"}</span>
                </div>
                <p className={`text-[15px] ${c.valid ? "" : "text-primary"}`}>{c.valid ? "✓ Comprobado: todas sus canciones ya han sonado." : "✗ No es válido: le faltan canciones por sonar."}</p>
                <div className="grid grid-cols-[1fr_1.6fr] gap-2">
                  <form action={resolveClaimAction.bind(null, id, c.id, false)}><SubmitButton className="btn-ghost w-full !border-line">Rechazar</SubmitButton></form>
                  <form action={resolveClaimAction.bind(null, id, c.id, true)}><SubmitButton disabled={!c.valid} className="btn-primary w-full disabled:opacity-40">Confirmar ganador</SubmitButton></form>
                </div>
              </div>
            ))}
            {!finished && (
              <form action={organizerClaimAction.bind(null, id)} className="flex flex-wrap items-end gap-2 rounded-xl bg-surface p-3">
                <label className="flex flex-col gap-1 text-sm font-semibold">Cartón impreso nº
                  <input name="card" type="number" min={1} required className="field w-28 font-normal" />
                </label>
                <select name="kind" defaultValue={round.rule} aria-label="Qué canta" className="field w-auto bg-bg">
                  {round.rule === "linea" && <option value="linea">Línea</option>}
                  <option value="bingo">Bingo</option>
                </select>
                <SubmitButton className="btn-ghost">Comprobar</SubmitButton>
              </form>
            )}
            {claims.filter((c) => c.status !== "pendiente").length > 0 && (
              <ul className="text-sm text-muted">
                {claims.filter((c) => c.status !== "pendiente").map((c) => (
                  <li key={c.id}>{c.status === "confirmado" ? "Ganador:" : "Rechazado:"} {c.kind === "linea" ? "Línea" : "Bingo"} · cartón {c.card_number}{c.name ? ` · ${c.name}` : ""}</li>
                ))}
              </ul>
            )}
          </section>
          {!finished && (
            <ConfirmButton action={controlAction.bind(null, id, "finish", undefined)} label="Terminar partida" confirmLabel="Sí, terminar" className="tap self-start rounded-xl border border-line px-4 font-semibold" />
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <section className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
            <span className="text-sm text-muted">{game.play_mode === "impreso" ? "Código de la partida" : "Para unirse"}</span>
            <div className="flex items-center gap-4">
              {qr && <div className="size-28 flex-none overflow-hidden rounded-xl bg-white p-1" dangerouslySetInnerHTML={{ __html: qr }} />}
              <div>
                <div className="font-display text-4xl font-bold tracking-[0.08em]">{game.code}</div>
                {qr && <div className="break-all text-xs text-muted">{joinUrl}</div>}
              </div>
            </div>
          </section>
          {game.play_mode !== "impreso" && (
            <details className="rounded-2xl bg-surface p-4" open={participants.length > 0}>
              <summary className="cursor-pointer font-semibold">Jugadores ({participants.length})</summary>
              <ul className="mt-2 grid gap-1 text-[15px]">
                {participants.map((p) => <li key={p.id} className="flex justify-between gap-2"><span className="truncate">{p.name}</span><span className="text-muted">cartón {p.card}</span></li>)}
                {participants.length === 0 && <li className="text-muted">Aún no ha entrado nadie.</li>}
              </ul>
            </details>
          )}
          <details className="rounded-2xl bg-surface p-4" open>
            <summary className="cursor-pointer font-semibold">Ya han sonado ({played.length})</summary>
            <ol className="mt-2 grid gap-1 text-[15px]">
              {played.map((s) => <li key={s.position}><b className="text-primary">{s.position}</b> {s.title} <span className="text-muted">· {s.artist}</span></li>)}
            </ol>
          </details>
          <details className="rounded-2xl bg-surface p-4">
            <summary className="cursor-pointer font-semibold">Pendientes ({pendingSongs.length})</summary>
            <ol className="mt-2 grid gap-1 text-[15px]">
              {pendingSongs.map((s) => <li key={s.position}><b className="text-muted">{s.position}</b> {s.title} <span className="text-muted">· {s.artist}</span></li>)}
            </ol>
          </details>
          <Link href={`/bingos/${game.bingo_id}/revisar`} className="tap px-1 text-sm text-muted">Volver al bingo</Link>
        </aside>
      </div>
    </div>
  );
}
