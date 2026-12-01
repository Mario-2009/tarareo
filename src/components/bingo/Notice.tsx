// Avisos tras una acción. Solo se muestran mensajes fijos: el parámetro de la URL elige cuál, nunca el texto.
const MESSAGES: Record<string, { text: (n: number, o: number) => string; tone: "ok" | "warn" }> = {
  anadidas: { text: (n, o) => `${n === 1 ? "Añadida 1 canción" : `Añadidas ${n} canciones`}${o ? ` · ${o} líneas no se pudieron leer` : ""}.`, tone: "ok" },
  "limite-canciones": { text: (n) => `${n ? `Añadidas ${n}. ` : ""}Este bingo ya tiene el máximo de canciones de tu plan.`, tone: "warn" },
  "limite-bingos": { text: () => "Has llegado al número máximo de bingos de tu plan. Borra alguno para crear otro.", tone: "warn" },
  "lista-vacia": { text: () => "No hemos encontrado canciones en la lista. Escribe una por línea: Artista – Título.", tone: "warn" },
  "sin-candidatas": { text: () => "No quedan canciones de tu biblioteca con esos filtros que no estén ya en el bingo.", tone: "warn" },
  titulo: { text: () => "La canción necesita al menos un título.", tone: "warn" },
  nombre: { text: () => "Ponle un nombre al bingo.", tone: "warn" },
  "faltan-canciones": { text: () => "Faltan canciones para el tamaño de cartón elegido.", tone: "warn" },
  listo: { text: () => "Bingo guardado como listo.", tone: "ok" },
  duplicado: { text: () => "Bingo duplicado.", tone: "ok" },
  borrado: { text: () => "Bingo borrado.", tone: "ok" },
  error: { text: () => "No se ha podido guardar. Inténtalo de nuevo.", tone: "warn" },
};

export function Notice({ aviso, n, omitidas }: { aviso?: string; n?: string; omitidas?: string }) {
  const m = aviso ? MESSAGES[aviso] : undefined;
  if (!m) return null;
  return (
    <p role={m.tone === "warn" ? "alert" : "status"}
      className={`rounded-xl px-4 py-3 text-[15px] ${m.tone === "warn" ? "border border-primary" : "bg-surface"}`}>
      {m.text(Number(n) || 0, Number(omitidas) || 0)}
    </p>
  );
}
