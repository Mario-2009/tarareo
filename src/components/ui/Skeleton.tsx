import { Loader } from "./Loader";

export function Sk({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}

// Esqueletos con la forma de lo que va a aparecer, para que la espera se note menos.
export function PageSkeleton({ variant = "list" }: { variant?: "list" | "cards" | "form" | "panel" | "card" }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-5 py-6" aria-busy="true">
      <span className="sr-only"><Loader /></span>
      <Sk className="h-9 w-2/3 max-w-sm" />
      {variant === "cards" && <div className="grid gap-3 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Sk key={i} className="h-32" />)}</div>}
      {variant === "list" && <div className="flex flex-col gap-2">{[0, 1, 2, 3, 4].map((i) => <Sk key={i} className="h-16" />)}</div>}
      {variant === "form" && <div className="flex flex-col gap-4">{[0, 1, 2].map((i) => <div key={i} className="flex flex-col gap-2"><Sk className="h-4 w-28" /><Sk className="h-12" /></div>)}<Sk className="h-12 w-48" /></div>}
      {variant === "panel" && <div className="grid gap-4 lg:grid-cols-[1fr_320px]"><div className="flex flex-col gap-4"><Sk className="h-56" /><Sk className="h-20" /><Sk className="h-32" /></div><div className="flex flex-col gap-3"><Sk className="h-40" /><Sk className="h-28" /></div></div>}
      {variant === "card" && <div className="mx-auto flex w-full max-w-md flex-col gap-3"><Sk className="h-14" /><div className="grid grid-cols-4 gap-1.5">{Array.from({ length: 16 }, (_, i) => <Sk key={i} className="h-24" />)}</div><div className="grid grid-cols-2 gap-2"><Sk className="h-14" /><Sk className="h-14" /></div></div>}
    </div>
  );
}
