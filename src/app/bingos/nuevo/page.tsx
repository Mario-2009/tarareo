import type { Metadata } from "next";
import { createBingo } from "../actions";
import { Field, StepFooter } from "@/components/ui/Field";
import { Notice } from "@/components/bingo/Notice";

export const metadata: Metadata = { title: "Nuevo bingo" };

export default async function NuevoBingoPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { aviso } = await searchParams;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 px-5 py-6">
      <div className="text-sm text-muted">Paso 1 de 6 · Datos</div>
      <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight">¿Cómo se llama tu bingo?</h1>
      <Notice aviso={aviso} />
      <form action={createBingo} className="flex flex-col gap-4">
        <Field label="Nombre" name="name" required maxLength={120} placeholder="Cumple de Lucía" />
        <Field label="Temática" name="theme" maxLength={80} placeholder="Éxitos de los 2000" hint="Opcional. Te ayuda a encontrarlo después." />
        <details className="rounded-xl bg-surface p-4">
          <summary className="cursor-pointer font-semibold">Más detalles (opcional)</summary>
          <div className="mt-4 flex flex-col gap-4">
            <Field label="Descripción" name="description" textarea maxLength={1000} />
            <Field label="Categoría" name="category" maxLength={80} placeholder="Cumpleaños, boda, colegio…" />
            <Field label="Idioma de las canciones" name="language" maxLength={40} placeholder="Español" />
            <Field label="Público" name="audience" maxLength={80} placeholder="Familia, adolescentes, empresa…" />
          </div>
        </details>
        <StepFooter backHref="/mis-bingos" submitLabel="Crear y elegir canciones" />
      </form>
    </div>
  );
}
