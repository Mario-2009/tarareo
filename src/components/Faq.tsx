export function Faq({ items }: { items: { q: string; a: string }[] }) {
  if (!items.length) return null;
  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-2 px-5 py-10">
      <h2 className="mb-2 font-display text-[26px] font-bold tracking-tight">Preguntas frecuentes</h2>
      {items.map((f, i) => (
        <details key={i} className="border-b border-line py-3">
          <summary className="cursor-pointer text-lg font-semibold">{f.q}</summary>
          <p className="mt-2 whitespace-pre-line text-muted">{f.a}</p>
        </details>
      ))}
    </section>
  );
}
