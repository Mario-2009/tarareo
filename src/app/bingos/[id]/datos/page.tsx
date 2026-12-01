import { getBingo } from "@/lib/bingo/data";
import { updateDatos } from "../../actions";
import { Field, StepFooter } from "@/components/ui/Field";
import { Notice } from "@/components/bingo/Notice";

export default async function DatosPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string }> }) {
  const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
  const { bingo } = await getBingo(id);
  return (
    <>
      <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight">Datos del bingo</h1>
      <Notice aviso={aviso} />
      <form action={updateDatos.bind(null, bingo.id)} className="flex flex-col gap-4">
        <Field label="Nombre" name="name" required maxLength={120} defaultValue={bingo.name} />
        <Field label="Temática" name="theme" maxLength={80} defaultValue={bingo.theme} />
        <Field label="Descripción" name="description" textarea maxLength={1000} defaultValue={bingo.description} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Categoría" name="category" maxLength={80} defaultValue={bingo.category} />
          <Field label="Idioma" name="language" maxLength={40} defaultValue={bingo.language} />
          <Field label="Público" name="audience" maxLength={80} defaultValue={bingo.audience} />
        </div>
        <StepFooter backHref="/mis-bingos" submitLabel="Guardar y seguir" />
      </form>
    </>
  );
}
