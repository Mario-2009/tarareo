import type { Metadata } from "next";
import { can, requirePerm } from "@/lib/admin";

export const metadata: Metadata = { title: "Registro de cambios" };

type L = { id: number; created_at: string; actor_id: string | null; action: string; detail: Record<string, unknown> };

function summary(detail: Record<string, unknown>) {
  const c = detail.cambios as Record<string, { antes?: unknown; despues?: unknown }> | undefined;
  if (c && typeof c === "object" && Object.values(c).every((v) => v && typeof v === "object" && "despues" in v)) {
    return Object.entries(c).filter(([k]) => !["updated_at", "data"].includes(k))
      .map(([k, v]) => `${k}: ${JSON.stringify(v.antes)} → ${JSON.stringify(v.despues)}`).join(" · ") || (c.data ? "Contenido de la web publicado" : "");
  }
  return Object.entries(detail).filter(([, v]) => v != null).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(" · ");
}

export default async function RegistroPage() {
  const { supabase, perms } = await requirePerm("audit");
  const [{ data }, admins] = await Promise.all([
    supabase.from("audit_log").select("id, created_at, actor_id, action, detail").order("id", { ascending: false }).limit(200),
    can(perms, "roles") ? supabase.rpc("admin_list_admins") : Promise.resolve({ data: [] }),
  ]);
  const who = new Map(((admins.data ?? []) as { user_id: string; email: string }[]).map((a) => [a.user_id, a.email]));
  return (
    <>
      <h1 className="font-display text-[32px] font-bold tracking-tight">Registro de cambios</h1>
      <p className="text-muted">Los últimos 200 cambios de configuración y de usuarios. Se anotan solos y no se pueden editar.</p>
      <ul className="flex flex-col">
        {(data as L[] | null ?? []).map((l) => (
          <li key={l.id} className="grid gap-1 border-b border-line py-3 sm:grid-cols-[150px_1fr]">
            <span className="text-sm text-muted">{new Date(l.created_at).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" })}</span>
            <div className="min-w-0">
              <b>{l.action}</b> <span className="text-sm text-muted">· {l.actor_id ? (who.get(l.actor_id) ?? `${l.actor_id.slice(0, 8)}…`) : "sistema"}</span>
              <p className="break-words text-sm text-muted">{summary(l.detail)}</p>
            </div>
          </li>
        ))}
        {!data?.length && <li className="text-muted">Todavía no hay cambios registrados.</li>}
      </ul>
    </>
  );
}
