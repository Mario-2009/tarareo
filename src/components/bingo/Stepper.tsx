"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { STEPS } from "@/lib/bingo/config";

export function Stepper({ id }: { id: string }) {
  const path = usePathname();
  const current = Math.max(0, STEPS.findIndex((s) => path.endsWith(`/${s.slug}`)));
  return (
    <nav aria-label="Pasos del bingo" className="flex flex-col gap-2">
      <div className="text-sm text-muted">Paso {current + 1} de {STEPS.length} · {STEPS[current].label}</div>
      <ol className="grid grid-cols-6 gap-1" aria-hidden="true">
        {STEPS.map((s, i) => (
          <li key={s.slug} className={`h-1.5 rounded-full ${i <= current ? "bg-primary" : "bg-[#343A48]"}`} />
        ))}
      </ol>
      <ol className="-mx-1 flex gap-1 overflow-x-auto text-sm">
        {STEPS.map((s, i) => (
          <li key={s.slug} className="flex-none">
            <Link href={`/bingos/${id}/${s.slug}`} aria-current={i === current ? "step" : undefined}
              className={`tap rounded-lg px-2.5 ${i === current ? "font-semibold text-text" : "text-muted"}`}>
              {s.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
