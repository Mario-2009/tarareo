import type { Metadata } from "next";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Administración", robots: { index: false } };

const PERMS: Record<string, string> = {
  stats: "Estadísticas", identity: "Identidad de marca", content: "Contenidos", features: "Funcionalidades y límites",
  plans: "Planes y precios", users: "Usuarios", users_pii: "Datos personales", roles: "Administradores y roles",
  audit: "Registro de actividad", data: "Exportar e importar configuración",
};

export default async function AdminPage() {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return null;
  const { data } = await supabase.from("admins").select("role_id, admin_roles(name, permissions)").eq("user_id", user.id).single();
  const role = data?.admin_roles as unknown as { name: string; permissions: string[] } | null;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[32px] font-bold tracking-tight">Administración</h1>
      <p className="rounded-xl bg-surface p-4 text-muted">El panel completo se construye en la fase 5. De momento esta página confirma que el acceso de administrador funciona y muestra tus permisos.</p>
      <section className="rounded-2xl border-[1.5px] border-line p-5">
        <h2 className="mb-2 font-semibold">Tu rol: {role?.name}</h2>
        <ul className="grid gap-1 text-[15px]">
          {Object.entries(PERMS).map(([k, label]) => (
            <li key={k} className={role?.permissions.includes(k) ? "" : "text-muted line-through"}>{label}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
