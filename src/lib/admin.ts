import { cache } from "react";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";

export const PERMS = {
  stats: "Estadísticas", identity: "Identidad de marca", content: "Contenidos", features: "Funcionalidades y límites",
  plans: "Planes y precios", users: "Usuarios", users_pii: "Ver datos personales", roles: "Administradores y roles",
  audit: "Registro de cambios", data: "Exportar e importar configuración",
} as const;
export type Perm = keyof typeof PERMS;

export const ADMIN_NAV: { href: string; label: string; perm: Perm | Perm[] }[] = [
  { href: "/admin", label: "Resumen", perm: "stats" },
  { href: "/admin/identidad", label: "Identidad y contenidos", perm: ["identity", "content"] },
  { href: "/admin/planes", label: "Planes y precios", perm: "plans" },
  { href: "/admin/funciones", label: "Funciones y límites", perm: "features" },
  { href: "/admin/usuarios", label: "Usuarios", perm: "users" },
  { href: "/admin/administradores", label: "Administradores", perm: "roles" },
  { href: "/admin/registro", label: "Registro de cambios", perm: "audit" },
];

// Rol y permisos del administrador con sesión, leídos de la base de datos (nunca del navegador).
export const getAdmin = cache(async () => {
  const { supabase, user } = await getUser();
  if (!supabase || !user) notFound();
  const { data } = await supabase.from("admins").select("role_id, admin_roles(name, permissions)").eq("user_id", user.id).maybeSingle();
  if (!data) notFound();
  const role = data.admin_roles as unknown as { name: string; permissions: Perm[] };
  return { supabase, user, roleName: role.name, perms: new Set(role.permissions) };
});

export const can = (perms: Set<Perm>, p: Perm | Perm[]) => (Array.isArray(p) ? p.some((x) => perms.has(x)) : perms.has(p));

// Para cada página: sin el permiso, la página no existe.
export async function requirePerm(p: Perm | Perm[]) {
  const admin = await getAdmin();
  if (!can(admin.perms, p)) notFound();
  return admin;
}

export const eur = (cents: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(cents / 100);
