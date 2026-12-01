import type { Metadata } from "next";
import { requirePerm } from "@/lib/admin";
import { saveMatrix } from "../actions";
import { Notice } from "@/components/bingo/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const metadata: Metadata = { title: "Funciones y límites" };

type F = { key: string; name: string; kind: "bool" | "limit"; period: string; is_enabled: boolean; show_in_pricing: boolean };
type E = { plan_id: string; feature_key: string; enabled: boolean; limit_value: number | null };

export default async function FuncionesPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { supabase } = await requirePerm("features");
  const [{ aviso }, { data: plans }, { data: feats }, { data: ents }] = await Promise.all([
    searchParams,
    supabase.from("plans").select("id, name, is_active").order("sort_order"),
    supabase.from("features").select("key, name, kind, period, is_enabled, show_in_pricing").order("sort_order"),
    supabase.from("plan_entitlements").select("plan_id, feature_key, enabled, limit_value"),
  ]);
  const ent = (p: string, f: string) => (ents as E[] | null)?.find((e) => e.plan_id === p && e.feature_key === f);
  return (
    <>
      <h1 className="font-display text-[32px] font-bold tracking-tight">Funciones y límites</h1>
      <Notice aviso={aviso} />
      <p className="text-muted">Marca qué incluye cada plan. En los límites, deja la casilla vacía para «sin límite». Los cambios se aplican al momento en toda la web: la base de datos los comprueba en cada acción.</p>
      <form action={saveMatrix} className="flex flex-col gap-4">
        <div className="overflow-x-auto rounded-2xl bg-surface">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="p-3 font-semibold">Función</th>
                <th className="p-3 font-semibold">Activa</th>
                <th className="p-3 font-semibold">En precios</th>
                {(plans ?? []).map((p) => <th key={p.id} className="p-3 font-semibold">{p.name}{!p.is_active && <span className="block text-xs font-normal text-muted">inactivo</span>}</th>)}
              </tr>
            </thead>
            <tbody>
              {(feats as F[] | null ?? []).map((f) => (
                <tr key={f.key} className="border-b border-line last:border-0">
                  <td className="p-3">
                    <input name={`n:${f.key}`} defaultValue={f.name} maxLength={60} aria-label={`Nombre de ${f.name}`} className="field !min-h-10 font-semibold" />
                    <span className="mt-1 block text-xs text-muted">{f.kind === "limit" ? `Límite${f.period === "month" ? " mensual" : ""}` : "Sí o no"} · {f.key}</span>
                  </td>
                  <td className="p-3"><input type="checkbox" name={`on:${f.key}`} defaultChecked={f.is_enabled} aria-label={`${f.name} activa`} className="size-5 accent-[var(--c-primary)]" /></td>
                  <td className="p-3"><input type="checkbox" name={`pr:${f.key}`} defaultChecked={f.show_in_pricing} aria-label={`${f.name} en precios`} className="size-5 accent-[var(--c-primary)]" /></td>
                  {(plans ?? []).map((p) => {
                    const e = ent(p.id, f.key);
                    return (
                      <td key={p.id} className="p-3">
                        <div className="flex items-center gap-2">
                          <input type="checkbox" name={`e:${p.id}:${f.key}`} defaultChecked={e?.enabled ?? false} aria-label={`${f.name} en ${p.name}`} className="size-5 flex-none accent-[var(--c-primary)]" />
                          {f.kind === "limit" && <input name={`l:${p.id}:${f.key}`} type="number" min={0} defaultValue={e?.limit_value ?? ""} placeholder="∞" aria-label={`Límite de ${f.name} en ${p.name}`} className="field !min-h-10 w-24" />}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SubmitButton className="btn-primary self-start">Guardar cambios</SubmitButton>
      </form>
      <p className="text-sm text-muted">Desactivar una función la quita para todos los planes sin borrar su configuración. Las funciones nuevas (por ejemplo, la IA) aparecerán aquí cuando se programen.</p>
    </>
  );
}
