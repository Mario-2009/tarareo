import type { Metadata } from "next";
import { ADMIN_NAV, can, getAdmin } from "@/lib/admin";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = { title: { default: "Administración", template: "%s · Administración" }, robots: { index: false } };

// El panel solo existe para administradores: la comprobación se hace en el servidor con la base de datos.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();
  const items = ADMIN_NAV.filter((n) => can(admin.perms, n.perm));
  return (
    <div className="mx-auto flex max-w-7xl flex-wrap gap-6 px-5 py-6">
      <aside className="w-full flex-none lg:w-56">
        <div className="mb-3 hidden lg:block"><b>Administración</b><div className="text-sm text-muted">{admin.roleName}</div></div>
        <AdminNav items={items.map(({ href, label }) => ({ href, label }))} />
      </aside>
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">{children}</div>
    </div>
  );
}
