"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/client";

// Escucha cambios en tiempo real y vuelve a pedir la página al servidor (que es quien decide qué se ve).
export function LiveRefresh({ channel, tables }: { channel: string; tables: { table: string; filter: string }[] }) {
  const router = useRouter();
  const key = JSON.stringify(tables);
  useEffect(() => {
    const supabase = browserClient();
    if (!supabase) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => router.refresh(), 150); };
    let ch = supabase.channel(channel);
    for (const t of JSON.parse(key) as { table: string; filter: string }[]) {
      ch = ch.on("postgres_changes", { event: "*", schema: "public", table: t.table, filter: t.filter }, refresh);
    }
    ch.subscribe();
    // Al volver a la pestaña (o tras perder la conexión) se recupera el estado completo.
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
      supabase.removeChannel(ch);
    };
  }, [channel, key, router]);
  return null;
}
