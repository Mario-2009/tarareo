"use client";

import { useFormStatus } from "react-dom";
import { Spinner } from "./Loader";

// Botón de envío que responde al momento: muestra que está trabajando y no deja pulsar dos veces.
export function SubmitButton({ children, pendingText, className = "btn-primary", ...rest }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} disabled={pending || rest.disabled} aria-busy={pending} className={`${className} gap-2 disabled:opacity-60`}>
      {pending ? <><Spinner />{pendingText ?? children}</> : children}
    </button>
  );
}

// Botón de icono (añadir, quitar): mientras trabaja, la fila se atenúa.
export function IconSubmit({ children, label, className = "" }: { children: React.ReactNode; label: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button aria-label={label} disabled={pending} aria-busy={pending} className={`${className} disabled:opacity-60`}>
      {pending ? <Spinner /> : children}
    </button>
  );
}
