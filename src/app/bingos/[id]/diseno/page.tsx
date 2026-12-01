import { getBingo, getEntitlement, getTemplates } from "@/lib/bingo/data";
import { saveDesign, saveTemplate } from "../../card-actions";
import { CARD_SIZES } from "@/lib/bingo/config";
import { designSchema, resolveDesign } from "@/lib/bingo/design";
import { designUrls } from "@/lib/bingo/assets";
import { StepFooter } from "@/components/ui/Field";
import { Notice } from "@/components/bingo/Notice";
import { DesignEditor } from "@/components/bingo/DesignEditor";
import { SubmitButton } from "@/components/ui/SubmitButton";

export default async function DisenoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string }> }) {
  const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
  const { supabase, bingo, songs } = await getBingo(id);
  const design = resolveDesign(bingo.design, bingo.name);
  const [templates, premium, advanced, urls] = await Promise.all([
    getTemplates(), getEntitlement("plantillas_premium"), getEntitlement("personalizacion"), designUrls(supabase, design),
  ]);
  const options = templates.map((t) => {
    const d = designSchema.partial().parse(t.design);
    return { id: t.id, name: t.name, own: t.owner_id !== null, locked: t.is_premium && !premium.allowed,
      // JSON quita los valores vacíos para que una plantilla no borre lo que no define.
      design: JSON.parse(JSON.stringify({ primary: d.primary, background: d.background, text: d.text, cell: d.cell, font: d.font, showArtist: d.showArtist })) };
  });

  return (
    <>
      <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight">Diseño del cartón</h1>
      <Notice aviso={aviso} />
      <DesignEditor initial={design} templates={options} cells={CARD_SIZES[bingo.card_size]} sample={songs.map((s) => ({ title: s.title, artist: s.artist }))}
        urls={urls} action={saveDesign.bind(null, bingo.id)} canBackground={advanced.allowed} />
      <details className="rounded-xl bg-surface p-4">
        <summary className="cursor-pointer font-semibold">Guardar este diseño como plantilla</summary>
        {advanced.allowed ? (
          <form action={saveTemplate.bind(null, bingo.id)} className="mt-3 flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="template_name">Nombre de la plantilla</label>
            <input id="template_name" name="template_name" required maxLength={60} placeholder="Nombre de la plantilla" className="field min-w-0 flex-[1_1_200px]" />
            <SubmitButton className="btn-ghost">Guardar plantilla</SubmitButton>
          </form>
        ) : <p className="mt-2 text-sm text-muted">Guardar plantillas propias es parte de la personalización avanzada, disponible en un plan superior.</p>}
      </details>
      <StepFooter backHref={`/bingos/${bingo.id}/cartones`} nextHref={`/bingos/${bingo.id}/partida`} />
    </>
  );
}
