import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";

// El panel solo existe para administradores. La comprobación se hace en el servidor
// con la base de datos: cambiar la URL o el navegador no da acceso.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await getUser();
  if (!supabase || !user) notFound();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) notFound();
  return <div className="mx-auto max-w-5xl px-5 py-8">{children}</div>;
}
