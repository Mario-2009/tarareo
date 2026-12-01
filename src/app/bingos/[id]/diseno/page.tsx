import { getBingo } from "@/lib/bingo/data";
import { StepFooter } from "@/components/ui/Field";

export default async function DisenoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { bingo } = await getBingo(id);
  return (
    <>
      <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight">Diseño</h1>
      <div className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-dashed border-line p-6">
        <b>Próximamente</b>
        <p className="text-muted">El editor de diseño (colores, tipografías, fondos, logo y plantillas) llega junto con los cartones y el PDF. Por ahora los cartones usan el estilo de Tarareo.</p>
      </div>
      <StepFooter backHref={`/bingos/${bingo.id}/cartones`} nextHref={`/bingos/${bingo.id}/partida`} />
    </>
  );
}
