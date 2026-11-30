import { cache } from "react";
import { getUser } from "@/lib/supabase/server";
import type { Entitlement } from "@/lib/entitlements";

export type FeatureRow = { key: string; name: string; kind: "bool" | "limit"; period: "none" | "month"; sort_order: number };

// Perfil, plan y uso del usuario con sesión, leídos con sus propios permisos (reglas por fila).
export const getAccount = cache(async () => {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return null;
  const [{ data: profile }, { data: features }] = await Promise.all([
    supabase.from("profiles").select("display_name, status, plan_id, plans(name)").eq("id", user.id).single(),
    supabase.from("features").select("key, name, kind, period, sort_order").eq("is_enabled", true).order("sort_order"),
  ]);
  const rows = (features ?? []) as FeatureRow[];
  const entitlements = await Promise.all(
    rows.map(async (f) => {
      const { data } = await supabase.rpc("get_entitlement", { p_user: user.id, p_feature: f.key });
      const r = Array.isArray(data) ? data[0] : data;
      const e: Entitlement = { allowed: Boolean(r?.allowed), limit: r?.limit_value ?? null, used: r?.used ?? 0 };
      return { feature: f, e };
    }),
  );
  const plan = (profile?.plans as unknown as { name?: string } | null)?.name ?? "";
  return { supabase, user, profile, planName: plan, entitlements };
});
