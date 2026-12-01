"use client";

import { useState } from "react";
import { SubmitButton } from "@/components/ui/SubmitButton";

// Botón de dos pasos para acciones que no se pueden deshacer.
export function ConfirmButton({ action, label, confirmLabel, className = "" }: { action: () => Promise<void>; label: string; confirmLabel: string; className?: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return <button type="button" onClick={() => setAsking(true)} className={className}>{label}</button>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <form action={action}><SubmitButton className={`${className} !border-primary !text-primary`}>{confirmLabel}</SubmitButton></form>
      <button type="button" onClick={() => setAsking(false)} className="tap rounded-xl px-3 text-muted">Cancelar</button>
    </span>
  );
}
