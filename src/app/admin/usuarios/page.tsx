import Link from "next/link";
import type { Metadata } from "next";
import { requirePerm } from "@/lib/admin";
import { updateUser } from "../actions";
import { Notice } from "@/components/bingo/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const metadata: Metadata = { title: "Usuarios" };

type U = { id: string; email: string; display_name: string; plan_id: string; plan_name: string; status: string; suspended_reason: string | null; role: string; created_at: string; last_sign_in_at: string | null; bingos: number; games: number; total: number };
const PAGE = 25;
const date = (d: string | null) => (d ? new Date(d).toLocaleDateString("es-ES") : "—");

export default async function UsuariosPage({ searchParams }: { searchParams: Promise<{ q?: string; plan?: string; estado?: string; p?: string; aviso?: string }> }) {
  const { supabase, user } = await requirePerm("users");
  const sp = await searchParams;
  const page = Math.max(0, Number(sp.p) || 0);
  const [{ data }, { data: plans }] = await Promise.all([
    supabase.rpc("admin_list_users", { p_search: (sp.q ?? "").slice(0, 100), p_plan: sp.plan ?? "", p_status: sp.estado ?? "", p_limit: PAGE, p_offset: page * PAGE }),
    supabase.from("plans").select("id, name").order("sort_order"),
  ]);
  const rows = (data ?? []) as U[];
  const total = rows[0]?.total ?? 0;
  const qs = (extra: Record<string, string>) => "?" + new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.plan ? { plan: sp.plan } : {}), ...(sp.estado ? { estado: sp.estado } : {}), ...extra }).toString();
  const back = `/admin/usuarios${qs(page ? { p: String(page) } : {})}`;

  return (
    <>
      <h1 className="font-display text-[32px] font-bold tracking-tight">Usuarios</h1>
      <Notice aviso={sp.aviso} />
      <form className="flex flex-wrap gap-2" role="search">
        <label className="sr-only" htmlFor="q">Buscar por correo o nombre</label>
        <input id="q" name="q" defaultValue={sp.q} placeholder="Buscar por correo o nombre" className="field min-w-0 flex-[1_1_220px]" />
        <select name="plan" defaultValue={sp.plan ?? ""} aria-label="Plan" className="field w-auto bg-bg"><option value="">Todos los planes</option>{(plans ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select name="estado" defaultValue={sp.estado ?? ""} aria-label="Estado" className="field w-auto bg-bg"><option value="">Cualquier estado</option><option value="active">Activas</option><option value="suspended">Suspendidas</option></select>
        <SubmitButton className="btn-ghost">Buscar</SubmitButton>
      </form>
      <p className="text-sm text-muted">{total} usuarios{total > PAGE ? ` · página ${page + 1} de ${Math.ceil(total / PAGE)}` : ""}</p>
      <ul className="flex flex-col gap-2">
        {rows.map((u) => (
          <li key={u.id}>
            <details className="rounded-2xl bg-surface p-4">
              <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
                <b className="min-w-0 truncate">{u.display_name || u.email}</b>
                <span className="text-sm text-muted">{u.email}</span>
                <span className="ml-auto flex gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-[#2E3442] px-2 py-0.5">{u.plan_name}</span>
                  {u.status === "suspended" && <span className="rounded-full bg-primary px-2 py-0.5 text-[#0E1116]">Suspendida</span>}
                </span>
              </summary>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                <div><dt className="text-muted">Alta</dt><dd>{date(u.created_at)}</dd></div>
                <div><dt className="text-muted">Último acceso</dt><dd>{date(u.last_sign_in_at)}</dd></div>
                <div><dt className="text-muted">Bingos</dt><dd>{u.bingos}</dd></div>
                <div><dt className="text-muted">Partidas</dt><dd>{u.games}</dd></div>
              </dl>
              {u.suspended_reason && <p className="mt-2 text-sm">Motivo de la suspensión: {u.suspended_reason}</p>}
              <form action={updateUser.bind(null, u.id, back)} className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1.5 text-sm font-semibold">Plan
                  <select name="plan" defaultValue={u.plan_id} className="field bg-bg font-normal">{(plans ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold">Rol
                  <select name="role" defaultValue={u.role} className="field bg-bg font-normal"><option value="user">Usuario</option><option value="verified_creator">Creador verificado</option><option value="moderator">Moderador</option></select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold">Estado
                  <select name="status" defaultValue={u.status} disabled={u.id === user.id} className="field bg-bg font-normal"><option value="active">Activa</option><option value="suspended">Suspendida</option></select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-3">Motivo (obligatorio para suspender; queda en el registro)
                  <input name="reason" defaultValue={u.suspended_reason ?? ""} maxLength={300} className="field font-normal" />
                </label>
                <SubmitButton className="btn-primary !min-h-11 self-start text-[15px] sm:col-span-3 sm:justify-self-start">Guardar</SubmitButton>
              </form>
            </details>
          </li>
        ))}
        {rows.length === 0 && <li className="text-muted">Ningún usuario coincide con la búsqueda.</li>}
      </ul>
      {total > PAGE && (
        <nav className="flex gap-2" aria-label="Páginas">
          {page > 0 && <Link href={`/admin/usuarios${qs({ p: String(page - 1) })}`} className="btn-ghost">Anterior</Link>}
          {(page + 1) * PAGE < total && <Link href={`/admin/usuarios${qs({ p: String(page + 1) })}`} className="btn-ghost">Siguiente</Link>}
        </nav>
      )}
    </>
  );
}
