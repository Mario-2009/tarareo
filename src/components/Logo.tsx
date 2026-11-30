// El logotipo se construye a partir del nombre configurado: la primera letra va dentro
// de la bola de bingo y el resto se escribe al lado. Así cambia solo si cambia el nombre.
export function splitName(name: string): [string, string] {
  const clean = name.trim().toLowerCase();
  return [clean.charAt(0) || "t", clean.slice(1)];
}

export function Ball({ letter, size = 32 }: { letter: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="19.5" fill="var(--c-primary)" />
      <circle cx="20" cy="20" r="12.5" fill="#FFFFFF" />
      <text x="20" y="27.2" textAnchor="middle" fontFamily="var(--font-display), sans-serif" fontWeight="700" fontSize="21" fill="#0E1116">
        {letter}
      </text>
    </svg>
  );
}

export function Logo({ name, size = 32 }: { name: string; size?: number }) {
  const [first, rest] = splitName(name);
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={name}>
      <Ball letter={first} size={size} />
      <span aria-hidden="true" className="font-display font-bold tracking-tight" style={{ fontSize: size * 0.82, letterSpacing: "-0.04em" }}>
        {rest}
      </span>
    </span>
  );
}
