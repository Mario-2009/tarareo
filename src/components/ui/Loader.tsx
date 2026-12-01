// Indicador de carga con el ecualizador de la marca.
export function Loader({ label = "Cargando", size = 28 }: { label?: string; size?: number }) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-end gap-[3px]" style={{ height: size }}>
      {[0, 0.15, 0.3, 0.45].map((d, i) => (
        <span key={i} className={`loader-bar w-[4px] rounded-sm ${i === 2 ? "bg-primary" : "bg-meter"}`} style={{ height: "100%", animationDelay: `${d}s` }} />
      ))}
    </span>
  );
}

export function Spinner() {
  return (
    <span aria-hidden="true" className="inline-flex h-4 items-end gap-[2px]">
      {[0, 0.15, 0.3].map((d) => <span key={d} className="loader-bar w-[3px] rounded-sm bg-current" style={{ height: "100%", animationDelay: `${d}s` }} />)}
    </span>
  );
}
