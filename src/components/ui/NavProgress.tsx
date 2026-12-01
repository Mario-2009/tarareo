"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Barra fina arriba mientras carga la página siguiente.
export function NavProgress() {
  const path = usePathname();
  const search = useSearchParams();
  const [active, setActive] = useState<string | null>(null);
  const here = `${path}?${search}`;
  if (active && active !== here) setActive(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      setActive(`${location.pathname}?${new URLSearchParams(location.search)}`);
    };
    const onSubmit = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      if (f.method?.toLowerCase() === "get") setActive(`${location.pathname}?${new URLSearchParams(location.search)}`);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("submit", onSubmit); };
  }, []);

  if (!active) return null;
  return <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[60] h-[3px]"><div className="nav-progress h-full bg-primary" /></div>;
}
