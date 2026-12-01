import { getBingo, getCards, getEntitlement } from "@/lib/bingo/data";
import { updateCartones } from "../../actions";
import { deleteCardsAction, generateCardsAction } from "../../card-actions";
import { CARD_SIZES, songAdvice, type CardSize } from "@/lib/bingo/config";
import { CardGenerationError, generateCards } from "@/lib/bingo/cards";
import { resolveDesign } from "@/lib/bingo/design";
import { designUrls } from "@/lib/bingo/assets";
import { Field, StepFooter } from "@/components/ui/Field";
import { Notice } from "@/components/bingo/Notice";
import { CardView } from "@/components/bingo/CardView";
import { ConfirmButton } from "@/components/bingo/ConfirmButton";
import { SubmitButton } from "@/components/ui/SubmitButton";

const seedFrom = (id: string) => parseInt(id.replace(/-/g, "").slice(0, 8), 16);

export default async function CartonesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string; n?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { supabase, bingo, songs } = await getBingo(id);
  const size = bingo.card_size as CardSize;
  const cells = CARD_SIZES[size];
  const design = resolveDesign(bingo.design, bingo.name);
  const [{ batch, cards }, monthly, pdf, urls] = await Promise.all([
    getCards(bingo.id, { from: 1, to: 6 }), getEntitlement("cartones_mes"), getEntitlement("pdf"), designUrls(supabase, design),
  ]);
  const byId = new Map(songs.map((s) => [s.id, s]));
  const left = monthly.limit == null ? null : Math.max(0, monthly.limit - monthly.used);
  const advice = songAdvice(size, songs.length);

  let preview: { number: number; song_ids: string[] }[] = [];
  if (!batch && advice.ok) {
    try { preview = generateCards(songs.map((s) => s.id), cells, Math.min(2, bingo.card_count), seedFrom(bingo.id)); } catch (e) { if (!(e instanceof CardGenerationError)) throw e; }
  }
  const shown = batch ? cards : preview;

  return (
    <>
      <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight">Cartones</h1>
      <Notice aviso={sp.aviso} n={sp.n} />

      <form action={updateCartones.bind(null, bingo.id)} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">Tamaño del cartón</legend>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(CARD_SIZES) as CardSize[]).map((s) => {
              const a = songAdvice(s, songs.length);
              return (
                <label key={s} className={`flex flex-col gap-1 rounded-xl border-[1.5px] border-line p-3 has-[:checked]:border-primary lift ${batch && s !== size ? "opacity-50" : "cursor-pointer"}`}>
                  <input type="radio" name="card_size" value={s} defaultChecked={size === s} disabled={Boolean(batch) && s !== size} className="sr-only" />
                  <b className="font-display text-2xl">{s}</b>
                  <span className="text-sm text-muted">{CARD_SIZES[s]} casillas</span>
                  <span className={`text-xs ${a.ok ? "text-muted" : "text-primary"}`}>{a.ok ? `Mínimo ${a.min} ✓` : `Necesitas ${a.min}`}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1"><Field label="¿Cuántos cartones?" name="card_count" type="number" min={1} max={1000} defaultValue={bingo.card_count} required /></div>
          <SubmitButton className="btn-ghost">Guardar</SubmitButton>
        </div>
        {left != null && <p className="text-sm text-muted">Te quedan {left} cartones este mes (tu plan permite {monthly.limit}). Regenerar también cuenta.</p>}
      </form>

      <section className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
        {batch ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b className="text-lg">{batch.card_count} cartones generados</b>
              <span className="text-sm text-muted">{new Date(batch.created_at).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" })}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <ConfirmButton action={generateCardsAction.bind(null, bingo.id)} label="Regenerar" confirmLabel={`Sí, crear ${bingo.card_count} nuevos`} className="tap rounded-xl border border-line px-3 text-sm font-semibold" />
              <ConfirmButton action={deleteCardsAction.bind(null, bingo.id)} label="Borrar cartones" confirmLabel="Sí, borrar" className="tap rounded-xl border border-line px-3 text-sm font-semibold" />
            </div>
          </>
        ) : (
          <>
            <b className="text-lg">Vista previa</b>
            <p className="text-sm text-muted">{advice.ok ? "Así quedarán. Estos dos no se guardan: al generar se crean todos, distintos entre sí." : advice.message}</p>
            <form action={generateCardsAction.bind(null, bingo.id)}>
              <SubmitButton disabled={!advice.ok} className="btn-primary w-full disabled:opacity-50 sm:w-auto">Generar {bingo.card_count} cartones</SubmitButton>
            </form>
          </>
        )}
        {shown.length > 0 && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {shown.map((c) => (
              <CardView key={c.number} design={design} cells={cells} number={c.number} {...urls}
                songs={c.song_ids.map((sid) => { const s = byId.get(sid); return s ? { title: s.title, artist: s.artist } : null; })} />
            ))}
          </div>
        )}
        {batch && batch.card_count > shown.length && <p className="text-sm text-muted">Se muestran los {shown.length} primeros. Todos van en el PDF.</p>}
      </section>

      {batch && (
        <section className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-line p-4">
          <b className="text-lg">Descargar en PDF</b>
          {!pdf.allowed ? <p className="text-muted">La descarga en PDF no está incluida en tu plan.</p> : (
            <form action={`/bingos/${bingo.id}/pdf`} method="get" className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1.5 text-sm font-semibold">Papel
                  <select name="papel" defaultValue="a4" className="field bg-bg font-normal"><option value="a4">A4</option><option value="letter">Carta (EE. UU.)</option></select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold">Cartones por hoja
                  <select name="porhoja" defaultValue="2" className="field bg-bg font-normal">{[1, 2, 4, 6].map((n) => <option key={n} value={n}>{n}</option>)}</select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold">Márgenes
                  <select name="margen" defaultValue="10" className="field bg-bg font-normal"><option value="6">Estrechos</option><option value="10">Normales</option><option value="16">Anchos</option></select>
                </label>
                <Field label="Desde el cartón" name="desde" type="number" min={1} max={batch.card_count} defaultValue={1} />
                <Field label="Hasta el cartón" name="hasta" type="number" min={1} max={batch.card_count} defaultValue={batch.card_count} />
              </div>
              <SubmitButton className="btn-primary w-full sm:w-auto">Descargar PDF</SubmitButton>
              <p className="text-sm text-muted">Imprime al 100 % (sin «ajustar a la página») para que las líneas de corte coincidan.</p>
            </form>
          )}
        </section>
      )}
      <StepFooter backHref={`/bingos/${bingo.id}/canciones`} nextHref={`/bingos/${bingo.id}/diseno`} />
    </>
  );
}
