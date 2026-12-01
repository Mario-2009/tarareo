import Link from "next/link";
import { getBingo } from "@/lib/bingo/data";
import { markReady } from "../../actions";
import { GAME_TYPES, PLAY_MODES, songAdvice } from "@/lib/bingo/config";
import { findDuplicates } from "@/lib/bingo/songs";
import { StepFooter } from "@/components/ui/Field";
import { Notice } from "@/components/bingo/Notice";

export default async function RevisarPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string }> }) {
  const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
  const { bingo, songs } = await getBingo(id);
  const advice = songAdvice(bingo.card_size, songs.length);
  const dups = findDuplicates(songs).size;
  const rows: [string, string, string][] = [
    ["Nombre", bingo.name, "datos"],
    ["Canciones", `${songs.length}${dups ? ` · ${dups} posibles duplicados` : ""}`, "canciones"],
    ["Cartones", `${bingo.card_count} de ${bingo.card_size}`, "cartones"],
    ["Modalidad", PLAY_MODES[bingo.play_mode], "partida"],
    ["Partida", `${GAME_TYPES[bingo.game_type]}${bingo.rounds.length ? ` · ${bingo.rounds.length} rondas` : ""}`, "partida"],
  ];
  return (
    <>
      <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight">Revisa tu bingo</h1>
      <Notice aviso={aviso} />
      <dl className="rounded-2xl bg-surface px-4">
        {rows.map(([k, v, step]) => (
          <div key={k} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
            <dt className="w-28 flex-none text-sm text-muted">{k}</dt>
            <dd className="min-w-0 flex-1">{v}</dd>
            <Link href={`/bingos/${bingo.id}/${step}`} className="tap rounded-lg px-2 text-sm font-semibold text-primary">Cambiar</Link>
          </div>
        ))}
      </dl>
      {!advice.ok && <p role="alert" className="rounded-xl border border-primary px-4 py-3">{advice.message}</p>}
      <div className="flex flex-col items-start gap-3 rounded-2xl bg-surface p-4">
        <b>¿Todo listo?</b>
        <p className="text-[15px] text-muted">Dirige la partida desde el móvil: los invitados entran con un código o un QR, y la pantalla pública se puede proyectar en la tele.</p>
        <Link href={`/partidas/nueva/${bingo.id}`} className="btn-primary">Empezar partida</Link>
        <span className="text-sm text-muted">Compartir el bingo con otros organizadores: próximamente.</span>
      </div>
      <form action={markReady.bind(null, bingo.id)}>
        <StepFooter backHref={`/bingos/${bingo.id}/partida`} submitLabel={bingo.status === "listo" ? "Guardar" : "Marcar como listo"} />
      </form>
    </>
  );
}
