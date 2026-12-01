import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/env";

// Cliente de Supabase para componentes de servidor y acciones. Uno nuevo por petición.
export const createClient = cache(async () => {
  const cookieStore = await cookies(); // también marca la página como dinámica (depende de la sesión)
  if (!isSupabaseConfigured) return null;
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Desde un componente de servidor no se pueden escribir cookies; el proxy ya refresca la sesión.
        }
      },
    },
  });
});

// Usuario con sesión. getClaims() verifica el token firmado; con las claves asimétricas de
// Supabase lo hace sin preguntar al servidor, que es mucho más rápido que getUser().
export const getUser = cache(async () => {
  const supabase = await createClient();
  if (!supabase) return { supabase: null, user: null };
  const { data } = await supabase.auth.getClaims();
  const c = data?.claims;
  if (!c?.sub) return { supabase, user: null };
  return { supabase, user: { id: c.sub as string, email: (c.email as string | undefined) ?? "" } };
});
