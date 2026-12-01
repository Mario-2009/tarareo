import type { Metadata } from "next";
import { joinAction } from "./actions";
import { Notice } from "@/components/bingo/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const metadata: Metadata = { title: "Unirme a una partida" };

export default async function JugarPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { aviso } = await searchParams;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-5 px-5 py-8">
      <h1 className="font-display text-[32px] font-bold leading-tight tracking-tight">Unirme a una partida</h1>
      <Notice aviso={aviso} />
      <form action={joinAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Código de la partida
          <input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="off"
            className="field text-center font-display !text-3xl tracking-[0.2em]" placeholder="000000" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Tu nombre
          <input name="name" required maxLength={40} autoComplete="given-name" className="field font-normal" />
        </label>
        <SubmitButton className="btn-primary">Entrar</SubmitButton>
      </form>
      <p className="text-sm text-muted">No hace falta crear una cuenta ni instalar nada.</p>
    </div>
  );
}
