"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Secciones de administración" className="-mx-1 flex gap-1 overflow-x-auto lg:mx-0 lg:flex-col">
      {items.map((i) => {
        const active = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined}
            className={`tap flex-none rounded-xl px-3 text-[15px] ${active ? "bg-primary font-semibold text-[#0E1116]" : "text-muted hover:text-text"}`}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
