import { getBingo } from "@/lib/bingo/data";
import { updateCartones } from "../../actions";
import { CARD_SIZES, songAdvice, type CardSize } from "@/lib/bingo/config";
import { Field, StepFooter } from "@/components/ui/Field";
import { Notice } from "@/components/bingo/Notice";

export default async function CartonesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string }> }) {
  const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
  const { bingo, songs } = await getBingo(id);
  return (
    <>
      <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight">Cartones</h1>
      <Notice aviso={aviso} />
      <form action={updateCartones.bind(null, bingo.id)} className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">Tamaño del cartón</legend>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(CARD_SIZES) as CardSize[]).map((s) => {
              const a = songAdvice(s, songs.length);
              return (
                <label key={s} className="flex cursor-pointer flex-col gap-1 rounded-xl border-[1.5px] border-line p-3 has-[:checked]:border-primary">
                  <input type="radio" name="card_size" value={s} defaultChecked={bingo.card_size === s} className="sr-only" />
                  <b className="font-display text-2xl">{s}</b>
                  <span className="text-sm text-muted">{CARD_SIZES[s]} canciones por cartón</span>
                  <span className={`text-xs ${a.ok ? "text-muted" : "text-primary"}`}>{a.ok ? `Mínimo ${a.min} ✓` : `Necesitas ${a.min}`}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <Field label="¿Cuántos cartones?" name="card_count" type="number" min={1} max={1000} defaultValue={bingo.card_count} hint="Uno por jugador o por mesa. Podrás cambiarlo antes de generarlos." required />
        <p className="rounded-xl bg-surface p-4 text-[15px] text-muted">La generación de cartones únicos y la descarga en PDF están en desarrollo: llegan en el siguiente bloque. Lo que elijas aquí se guarda para entonces.</p>
        <StepFooter backHref={`/bingos/${bingo.id}/canciones`} submitLabel="Guardar y seguir" />
      </form>
    </>
  );
}
