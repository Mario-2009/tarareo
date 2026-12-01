import type { Metadata } from "next";
import Link from "next/link";
import { getBingo, getCards, getEntitlement } from "@/lib/bingo/data";
import { createGameAction } from "../../actions";
import { Notice } from "@/components/bingo/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const metadata: Metadata = { title: "Nueva partida" };

export default async function NuevaPartidaPage({ params, searchParams }: { params: Promise<{ bingoId: string }>; searchParams: Promise<{ aviso?: string }> }) {
  const [{ bingoId }, { aviso }] = await Promise.all([params, searchParams]);
  const [{ bingo, songs }, { batch }, games] = await Promise.all([getBingo(bingoId), getCards(bingoId, { from: 1, to: 1 }), getEntitlement("partidas_mes")]);
  const withAudio = songs.filter((s) => s.audio_path).length;
  const left = games.limit == null ? null : Math.max(0, games.limit - games.used);
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 px-5 py-6">
      <div>
        <span className="text-sm text-muted">{bingo.name}</span>
        <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight">Empezar una partida</h1>
      </div>
      <Notice aviso={aviso} />
      {!batch ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border-[1.5px] border-dashed border-line p-5">
          <p>Primero genera los cartones: cada jugador necesita uno, en papel o en el móvil.</p>
          <Link href={`/bingos/${bingo.id}/cartones`} className="btn-primary">Ir a Cartones</Link>
        </div>
      ) : (
        <form action={createGameAction.bind(null, bingo.id)} className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">¿Cómo sonará la música?</legend>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] border-line p-4 has-[:checked]:border-primary lift">
              <input type="radio" name="music" value="app" defaultChecked className="mt-1 size-5 accent-[var(--c-primary)]" />
              <span><b>Desde tu app de música</b><span className="block text-sm text-muted">La web te dice qué canción toca y te da un enlace para abrirla en Spotify o YouTube Music.</span></span>
            </label>
            <label className={`flex items-start gap-3 rounded-xl border-[1.5px] border-line p-4 has-[:checked]:border-primary lift ${withAudio ? "cursor-pointer" : "opacity-50"}`}>
              <input type="radio" name="music" value="mp3" disabled={!withAudio} className="mt-1 size-5 accent-[var(--c-primary)]" />
              <span><b>Con tus MP3</b><span className="block text-sm text-muted">{withAudio ? `${withAudio} de ${songs.length} canciones tienen MP3; las demás se ponen desde tu app.` : "Este bingo no tiene MP3. Puedes subirlos en el paso Canciones."}</span></span>
            </label>
          </fieldset>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Duración de cada fragmento (segundos)
            <input type="number" name="fragment" min={5} max={600} defaultValue={30} className="field font-normal" />
          </label>
          <label className="flex min-h-11 items-center gap-3 text-[15px]">
            <input type="checkbox" name="show_title" className="size-5 accent-[var(--c-primary)]" />
            Mostrar el título de la canción en la pantalla pública mientras suena
          </label>
          {left != null && <p className="text-sm text-muted">Te quedan {left} partidas este mes.</p>}
          <SubmitButton disabled={left === 0} className="btn-primary disabled:opacity-50">Crear partida</SubmitButton>
        </form>
      )}
    </div>
  );
}
