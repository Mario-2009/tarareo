// Pequeña celebración con los colores de la marca (solo CSS; se desactiva con «reducir movimiento»).
export function Confetti({ pieces = 28 }: { pieces?: number }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
      {Array.from({ length: pieces }, (_, i) => {
        const angle = (i / pieces) * Math.PI * 2;
        const dist = 90 + ((i * 37) % 70);
        return (
          <span key={i} className={`confetti-piece left-1/2 top-1/2 size-2.5 ${i % 3 === 0 ? "bg-meter" : i % 3 === 1 ? "bg-primary" : "bg-text"} ${i % 2 ? "rounded-full" : "rounded-[2px]"}`}
            style={{ "--dx": `${Math.cos(angle) * dist}px`, "--dy": `${Math.sin(angle) * dist - 30}px`, "--rot": `${(i * 47) % 360}deg`, animationDelay: `${(i % 5) * 0.03}s` } as React.CSSProperties} />
        );
      })}
    </div>
  );
}
