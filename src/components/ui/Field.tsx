import Link from "next/link";
import { SubmitButton } from "@/components/ui/SubmitButton";
export function Field({ label, name, defaultValue, hint, required, maxLength, placeholder, textarea, type = "text", min, max }: {
  label: string; name: string; defaultValue?: string | number | null; hint?: string; required?: boolean; maxLength?: number;
  placeholder?: string; textarea?: boolean; type?: string; min?: number; max?: number;
}) {
  const common = { name, required, maxLength, placeholder, defaultValue: defaultValue ?? "", className: "field font-normal" };
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      {label}
      {textarea ? <textarea {...common} rows={3} className="field min-h-24 py-3 font-normal" /> : <input {...common} type={type} min={min} max={max} />}
      {hint && <span className="font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function Select({ label, name, defaultValue, options }: { label: string; name: string; defaultValue?: string; options: Record<string, string> }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      {label}
      <select name={name} defaultValue={defaultValue} className="field bg-bg font-normal">
        {Object.entries(options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

// Barra inferior del asistente: siempre al alcance del pulgar en móvil.
export function StepFooter({ backHref, submitLabel, nextHref }: { backHref?: string; submitLabel?: string; nextHref?: string }) {
  return (
    <div className="sticky bottom-0 -mx-5 mt-2 grid grid-cols-[1fr_2fr] gap-2.5 border-t border-line bg-bg px-5 py-3 md:static md:mx-0 md:border-0 md:px-0">
      {backHref ? <Link href={backHref} className="btn-ghost">Atrás</Link> : <span />}
      {submitLabel ? <SubmitButton className="btn-primary">{submitLabel}</SubmitButton> : nextHref ? <Link href={nextHref} className="btn-primary">Siguiente</Link> : <span />}
    </div>
  );
}
