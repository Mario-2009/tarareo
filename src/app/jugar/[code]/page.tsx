import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { getPublicByCode } from "@/lib/game/data";
import { createClient } from "@/lib/supabase/server";
import { claimAction, joinAction } from "../actions";
import { tokenCookie } from "@/lib/game/cookie";
import { PlayCard } from "@/components/game/PlayCard";
import { LiveRefresh } from "@/components/game/LiveRefresh";
import { Notice } from "@/components/bingo/Notice";
import { Confetti } from "@/components/ui/Confetti";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const metadata: Metadata = { title: "Mi cartón", robots: { index: false } };

type View = { participant_id: string; name: string; game_id: string; card_number: number; songs: { title: string; artist: string }[]; claims: { kind: string; status: string; valid: boolean; round: number }[] };

export default async function JugarCodePage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ aviso?: string }> }) {
  const [{ code }, { aviso }] = await Promise.all([params, searchParams]);
  const pub = await getPublicByCode(code);
  if (!pub) {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-4 px-5 py-8">
        <h1 className="font-display text-[28px] font-bold">No encontramos la partida</h1>
        <p className="text-muted">Revisa el código o pregunta al organizador. Puede que la partida ya haya terminado.</p>
        <Link href="/jugar" className="btn-primary">Probar otro código</Link>
      </div>
    );
  }
  const token = (await cookies()).get(tokenCookie(pub.game_id))?.value;
  let view: View | null = null;
  if (token) {
    const supabase = await createClient();
    const { data } = (await supabase?.rpc("participant_view", { p_token: token })) ?? { data: null };
    view = data as View | null;
  }

  if (!view) {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-5 px-5 py-8">
        <div><span className="text-sm text-muted">Partida {code}</span><h1 className="font-display text-[30px] font-bold leading-tight">{pub.bingo_name}</h1></div>
        <Notice aviso={aviso} />
        <form action={joinAction} className="flex flex-col gap-4">
          <input type="hidden" name="code" value={code} />
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Tu nombre
            <input name="name" required maxLength={40} autoComplete="given-name" className="field font-normal" />
          </label>
          <SubmitButton className="btn-primary">Recibir mi cartón</SubmitButton>
        </form>
      </div>
    );
  }

  const myRound = view.claims.filter((c) => c.round === pub.round_index);
  const waiting = myRound.some((c) => c.status === "pendiente");
  const canClaim = (pub.status === "en_juego" || pub.status === "pausada") && !waiting;
  const won = view.claims.filter((c) => c.status === "confirmado");
  const lastWinner = pub.winners.at(-1);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-3.5 px-4 pb-6">
      <LiveRefresh channel={`player-${view.participant_id}`} tables={[{ table: "game_public", filter: `game_id=eq.${pub.game_id}` }]} />
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0"><b className="block truncate">{pub.bingo_name}</b><span className="text-[13px] text-muted">Ronda {Math.min(pub.round_index + 1, pub.round_count)} · se juega a {pub.round_rule === "linea" ? "línea" : "bingo"}</span></div>
        <span className="flex-none rounded-[10px] bg-surface px-2.5 py-2 font-display text-[15px] font-bold">Cartón {String(view.card_number).padStart(3, "0")}</span>
      </div>
      <Notice aviso={aviso} />
      <div className="flex items-center gap-3.5 rounded-2xl bg-[#232836] px-4 py-3.5">
        <div className="flex h-6 items-end gap-[3px]" aria-hidden="true">
          {[12, 24, 16, 20].map((h, i) => <span key={i} className={`w-1 rounded-sm bg-primary ${pub.status === "en_juego" ? "eq" : ""}`} style={{ height: h, animationDelay: `-${i * 0.3}s` }} />)}
        </div>
        <div>
          <b className="text-[15px]">
            {pub.status === "preparada" ? "Esperando a que empiece" : pub.status === "terminada" ? "Partida terminada" : pub.status === "pausada" ? "Partida en pausa" : `Sonando la canción ${pub.position}`}
          </b>
          <div className="text-[13px] text-muted">{pub.current_title ? `${pub.current_title} · ${pub.current_artist}` : "Si la tienes en tu cartón, tócala para marcarla"}</div>
        </div>
      </div>
      {won.length > 0 && <p key={won.length} role="status" className="title-in relative rounded-xl bg-primary px-4 py-3 font-semibold text-[#0E1116]"><Confetti />¡Has ganado {won.map((w) => (w.kind === "linea" ? "una línea" : "el bingo")).join(" y ")}!</p>}
      {!won.length && lastWinner && pub.status !== "preparada" && <p className="rounded-xl bg-surface px-4 py-2.5 text-sm">Último premio: {lastWinner.kind === "linea" ? "línea" : "bingo"} del cartón {lastWinner.card}.</p>}
      <PlayCard id={view.participant_id} songs={view.songs} />
      <p className="text-center text-[13px] text-muted">{waiting ? "Tu aviso está en revisión." : "El organizador comprueba cada aviso con las canciones que ya han sonado."}</p>
      <div className="grid grid-cols-2 gap-2.5">
        <form action={claimAction.bind(null, code, pub.game_id, "linea")}>
          <SubmitButton disabled={!canClaim || pub.round_rule !== "linea"} className="min-h-14 w-full rounded-2xl bg-primary font-display text-xl font-bold text-[#0E1116] disabled:opacity-40">¡Línea!</SubmitButton>
        </form>
        <form action={claimAction.bind(null, code, pub.game_id, "bingo")}>
          <SubmitButton disabled={!canClaim} className="min-h-14 w-full rounded-2xl border-2 border-text font-display text-xl font-bold disabled:opacity-40">¡Bingo!</SubmitButton>
        </form>
      </div>
    </div>
  );
}
