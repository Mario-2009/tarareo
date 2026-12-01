import { cache } from "react";
import { getUser } from "@/lib/supabase/server";
import type { Entitlement } from "@/lib/entitlements";

export type FeatureRow = { key: string; name: string; kind: "bool" | "limit"; period: "none" | "month"; sort_order: number };

// Todos los límites del usuario en una sola consulta, una vez por petición.
export const getMyEntitlements = cache(async () => {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return [] as { feature: FeatureRow; e: Entitlement }[];
  const { data } = await supabase.rpc("get_my_entitlements");
  return ((data ?? []) as (FeatureRow & { allowed: boolean; limit_value: number | null; used: number })[]).map((r) => ({
    feature: { key: r.key, name: r.name, kind: r.kind, period: r.period, sort_order: r.sort_order },
    e: { allowed: r.allowed, limit: r.limit_value, used: r.used } as Entitlement,
  }));
});

// Perfil, plan y uso del usuario con sesión, leídos con sus propios permisos (reglas por fila).
export const getAccount = cache(async () => {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return null;
  const [{ data: profile }, entitlements] = await Promise.all([
    supabase.from("profiles").select("display_name, status, plan_id, plans(name)").eq("id", user.id).single(),
    getMyEntitlements(),
  ]);
  const plan = (profile?.plans as unknown as { name?: string } | null)?.name ?? "";
  return { supabase, user, profile, planName: plan, entitlements };
});
