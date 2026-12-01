import Link from "next/link";
import type { Metadata } from "next";
import { eur, requirePerm } from "@/lib/admin";
import { createPlan, deletePlan, makeDefaultPlan, updatePlan } from "../actions";
import { Notice } from "@/components/bingo/Notice";
import { ConfirmButton } from "@/components/bingo/ConfirmButton";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const metadata: Metadata = { title: "Planes y precios" };

type Plan = { id: string; name: string; description: string; price_monthly_cents: number; price_yearly_cents: number; trial_days: number; badge: string; is_active: boolean; is_featured: boolean; is_default: boolean; sort_order: number };

function PlanFields({ p }: { p?: Plan }) {
  const input = "field font-normal";
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Nombre<input name="name" defaultValue={p?.name} required maxLength={40} className={input} /></label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Etiqueta <span className="font-normal text-muted">p. ej. «Más popular»</span><input name="badge" defaultValue={p?.badge} maxLength={30} className={input} /></label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Descripción<input name="description" defaultValue={p?.description} maxLength={300} className={input} /></label>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">€ al mes<input name="monthly" inputMode="decimal" defaultValue={p ? (p.price_monthly_cents / 100).toString() : "0"} className={input} /></label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">€ al año<input name="yearly" inputMode="decimal" defaultValue={p ? (p.price_yearly_cents / 100).toString() : "0"} className={input} /></label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Días de prueba<input name="trial" type="number" min={0} max={365} defaultValue={p?.trial_days ?? 0} className={input} /></label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Orden<input name="sort_order" type="number" defaultValue={p?.sort_order ?? 10} className={input} /></label>
      </div>
      <div className="flex flex-wrap gap-5">
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="is_active" defaultChecked={p?.is_active ?? false} disabled={!p} className="size-5 accent-[var(--c-primary)]" />Activo (se muestra y se puede contratar)</label>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="is_featured" defaultChecked={p?.is_featured} className="size-5 accent-[var(--c-primary)]" />Destacado</label>
      </div>
      <p className="text-xs text-muted">Deja un precio a 0 para no ofrecer esa periodicidad. Con los dos a 0, el plan es gratuito. El cobro online llega en la siguiente fase.</p>
    </>
  );
}

export default async function PlanesPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { supabase } = await requirePerm("plans");
  const [{ aviso }, { data }] = await Promise.all([
    searchParams,
    supabase.from("plans").select("*").order("sort_order").order("created_at"),
  ]);
  const plans = (data ?? []) as Plan[];
  return (
    <>
      <h1 className="font-display text-[32px] font-bold tracking-tight">Planes y precios</h1>
      <Notice aviso={aviso} />
      <p className="text-muted">La página pública de precios se genera con estos planes. Lo que incluye cada uno se decide en <Link href="/admin/funciones" className="font-semibold text-primary">Funciones y límites</Link>.</p>
      {plans.map((p) => (
        <details key={p.id} className="rounded-2xl bg-surface p-4">
          <summary className="flex cursor-pointer flex-wrap items-center gap-2">
            <b className="text-lg">{p.name}</b>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${p.is_active ? "bg-primary text-[#0E1116]" : "bg-[#2E3442]"}`}>{p.is_active ? "Activo" : "Inactivo"}</span>
            {p.is_default && <span className="rounded-full bg-[#2E3442] px-2 py-0.5 text-xs font-semibold">Por defecto</span>}
            {p.is_featured && <span className="rounded-full bg-[#2E3442] px-2 py-0.5 text-xs font-semibold">Destacado</span>}
            <span className="ml-auto text-sm text-muted">{p.price_monthly_cents || p.price_yearly_cents ? [p.price_monthly_cents && `${eur(p.price_monthly_cents)}/mes`, p.price_yearly_cents && `${eur(p.price_yearly_cents)}/año`].filter(Boolean).join(" · ") : "Gratis"}</span>
          </summary>
          <form action={updatePlan.bind(null, p.id)} className="mt-4 flex flex-col gap-3">
            <PlanFields p={p} />
            <div className="flex flex-wrap gap-2">
              <SubmitButton className="btn-primary !min-h-11 text-[15px]">Guardar</SubmitButton>
            </div>
          </form>
          <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
            {!p.is_default && <form action={makeDefaultPlan.bind(null, p.id)}><SubmitButton className="tap rounded-xl border border-line px-3 text-sm font-semibold">Usar para cuentas nuevas</SubmitButton></form>}
            {!p.is_default && <ConfirmButton action={deletePlan.bind(null, p.id)} label="Borrar plan" confirmLabel="Sí, borrar" className="tap rounded-xl border border-line px-3 text-sm font-semibold" />}
          </div>
        </details>
      ))}
      <details className="rounded-2xl border-2 border-dashed border-line p-4">
        <summary className="cursor-pointer font-semibold">Crear un plan</summary>
        <form action={createPlan} className="mt-4 flex flex-col gap-3">
          <PlanFields />
          <SubmitButton className="btn-primary self-start">Crear plan</SubmitButton>
        </form>
      </details>
    </>
  );
}
