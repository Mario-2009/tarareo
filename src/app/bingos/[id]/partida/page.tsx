import { getBingo, type Round } from "@/lib/bingo/data";
import { updatePartida } from "../../actions";
import { GAME_TYPES, PLAY_MODES } from "@/lib/bingo/config";
import { Select, StepFooter } from "@/components/ui/Field";
import { Notice } from "@/components/bingo/Notice";

export default async function PartidaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string }> }) {
  const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
  const { bingo } = await getBingo(id);
  const rounds: Round[] = [...bingo.rounds, { name: "", rule: "linea", prize: "" }, { name: "", rule: "bingo", prize: "" }];
  return (
    <>
      <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight">Cómo se juega</h1>
      <Notice aviso={aviso} />
      <form action={updatePartida.bind(null, bingo.id)} className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">Modalidad</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {Object.entries(PLAY_MODES).map(([v, l]) => (
              <label key={v} className="flex min-h-14 cursor-pointer items-center rounded-xl border-[1.5px] border-line px-4 has-[:checked]:border-primary lift">
                <input type="radio" name="play_mode" value={v} defaultChecked={bingo.play_mode === v} className="sr-only" />{l}
              </label>
            ))}
          </div>
        </fieldset>
        <Select label="Tipo de partida" name="game_type" defaultValue={bingo.game_type} options={GAME_TYPES} />
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-semibold">Rondas y premios <span className="font-normal text-muted">(opcional; deja en blanco las que no uses)</span></legend>
          {rounds.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-xl bg-surface p-3 sm:grid-cols-[1.2fr_auto_1.5fr]">
              <input name="round_name" defaultValue={r.name} placeholder={`Ronda ${i + 1}`} maxLength={60} aria-label={`Nombre de la ronda ${i + 1}`} className="field" />
              <select name="round_rule" defaultValue={r.rule} aria-label={`Se gana con, ronda ${i + 1}`} className="field w-auto bg-bg">
                <option value="linea">Línea</option><option value="bingo">Bingo</option>
              </select>
              <input name="round_prize" defaultValue={r.prize} placeholder="Premio" maxLength={120} aria-label={`Premio de la ronda ${i + 1}`} className="field col-span-2 sm:col-span-1" />
            </div>
          ))}
        </fieldset>
        <StepFooter backHref={`/bingos/${bingo.id}/diseno`} submitLabel="Guardar y revisar" />
      </form>
    </>
  );
}
