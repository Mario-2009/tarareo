import type { Metadata } from "next";
import { PERMS, requirePerm } from "@/lib/admin";
import { addAdmin, changeAdminRole, removeAdmin, saveRolePermissions } from "../actions";
import { Notice } from "@/components/bingo/Notice";
import { ConfirmButton } from "@/components/bingo/ConfirmButton";
import { SubmitButton } from "@/components/ui/SubmitButton";

export const metadata: Metadata = { title: "Administradores" };

type A = { user_id: string; email: string; display_name: string; role_id: string; role_name: string };
type R = { id: string; name: string; permissions: string[]; locked: boolean };

export default async function AdministradoresPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { supabase, user } = await requirePerm("roles");
  const [{ aviso }, { data: admins }, { data: roles }] = await Promise.all([
    searchParams, supabase.rpc("admin_list_admins"), supabase.from("admin_roles").select("id, name, permissions, locked").order("locked", { ascending: false }),
  ]);
  const roleOptions = (roles as R[] | null ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>);
  return (
    <>
      <h1 className="font-display text-[32px] font-bold tracking-tight">Administradores</h1>
      <Notice aviso={aviso} />
      <ul className="flex flex-col gap-2">
        {(admins as A[] | null ?? []).map((a) => (
          <li key={a.user_id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface p-4">
            <div className="min-w-0 flex-[1_1_200px]"><b className="block truncate">{a.display_name || a.email}</b><span className="text-sm text-muted">{a.email}</span></div>
            {a.user_id === user.id ? <span className="text-sm text-muted">{a.role_name} · tú</span> : (
              <>
                <form action={changeAdminRole.bind(null, a.user_id)} className="flex gap-2">
                  <select name="role" defaultValue={a.role_id} aria-label={`Rol de ${a.email}`} className="field w-auto bg-bg">{roleOptions}</select>
                  <SubmitButton className="btn-ghost !min-h-12">Cambiar</SubmitButton>
                </form>
                <ConfirmButton action={removeAdmin.bind(null, a.user_id)} label="Quitar acceso" confirmLabel="Sí, quitar" className="tap rounded-xl border border-line px-3 text-sm font-semibold" />
              </>
            )}
          </li>
        ))}
      </ul>
      <form action={addAdmin} className="flex flex-wrap items-end gap-2 rounded-2xl border-2 border-dashed border-line p-4">
        <label className="flex min-w-0 flex-[1_1_240px] flex-col gap-1.5 text-sm font-semibold">Dar acceso a (correo de una cuenta registrada)
          <input name="email" type="email" required className="field font-normal" />
        </label>
        <select name="role" defaultValue="soporte" aria-label="Rol" className="field w-auto bg-bg">{roleOptions}</select>
        <SubmitButton className="btn-primary !min-h-12">Añadir</SubmitButton>
      </form>

      <form action={saveRolePermissions} className="flex flex-col gap-3">
        <h2 className="mt-2 font-semibold">Permisos de cada rol</h2>
        <div className="overflow-x-auto rounded-2xl bg-surface">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-line text-left"><th className="p-3">Permiso</th>{(roles as R[] | null ?? []).map((r) => <th key={r.id} className="p-3">{r.name}</th>)}</tr></thead>
            <tbody>
              {Object.entries(PERMS).map(([k, label]) => (
                <tr key={k} className="border-b border-line last:border-0">
                  <td className="p-3">{label}</td>
                  {(roles as R[] | null ?? []).map((r) => (
                    <td key={r.id} className="p-3">
                      <input type="checkbox" name={`p:${r.id}`} value={k} defaultChecked={r.permissions.includes(k)} disabled={r.locked} aria-label={`${r.name}: ${label}`} className="size-5 accent-[var(--c-primary)]" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted">El superadministrador siempre tiene todos los permisos. Siempre queda al menos uno, y nadie puede quitarse su propio acceso.</p>
        <SubmitButton className="btn-primary self-start">Guardar permisos</SubmitButton>
      </form>
    </>
  );
}
