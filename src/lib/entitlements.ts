// Lectura del plan y los límites de un usuario. La decisión real (permitir o bloquear)
// la toma la base de datos en consume_usage(); esto solo sirve para mostrarlo.
export type Entitlement = { allowed: boolean; limit: number | null; used: number };

export type LimitStatus = "not_included" | "unlimited" | "ok" | "near" | "reached";

export function limitStatus(e: Entitlement): LimitStatus {
  if (!e.allowed) return "not_included";
  if (e.limit === null) return "unlimited";
  if (e.used >= e.limit) return "reached";
  if (e.limit > 0 && e.used / e.limit >= 0.8) return "near";
  return "ok";
}

export function usagePercent(e: Entitlement): number {
  if (!e.allowed || e.limit === null || e.limit === 0) return 0;
  return Math.min(100, Math.round((e.used / e.limit) * 100));
}

export function formatLimit(e: Entitlement): string {
  if (!e.allowed) return "No incluido";
  if (e.limit === null) return `${e.used} · sin límite`;
  return `${e.used} de ${e.limit}`;
}
