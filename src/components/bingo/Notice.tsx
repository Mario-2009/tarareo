"use client";

import { useEffect, useState } from "react";

// Avisos tras una acción, como notificación flotante: los de «hecho» se van solos y los
// de advertencia se quedan hasta cerrarlos. Solo se muestran mensajes fijos: el parámetro de la URL elige cuál, nunca el texto.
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
  generados: { text: (n) => `${n} cartones generados, todos distintos.`, tone: "ok" },
  guardado: { text: () => "Cambios guardados.", tone: "ok" },
  "limite-cartones": { text: () => "No te quedan cartones suficientes este mes en tu plan. Genera menos o espera al mes que viene.", tone: "warn" },
  "pocas-canciones": { text: () => "No hay canciones suficientes para tantos cartones distintos. Añade canciones o genera menos.", tone: "warn" },
  "cartones-borrados": { text: () => "Cartones borrados. Ya puedes cambiar las canciones o el tamaño.", tone: "ok" },
  "cartones-existentes": { text: () => "Para cambiar el tamaño, borra antes los cartones generados.", tone: "warn" },
  "canciones-bloqueadas": { text: () => "Esa canción está en los cartones ya generados. Bórralos en el paso Cartones para poder quitarla.", tone: "warn" },
  "diseno-guardado": { text: () => "Diseño guardado.", tone: "ok" },
  "plantilla-premium": { text: () => "Esa plantilla es de un plan superior.", tone: "warn" },
  "fondo-premium": { text: () => "La imagen de fondo es parte de la personalización avanzada, en un plan superior.", tone: "warn" },
  "plantilla-propia-premium": { text: () => "Guardar plantillas propias es parte de la personalización avanzada, en un plan superior.", tone: "warn" },
  "plantilla-guardada": { text: () => "Plantilla guardada. La verás en la lista de plantillas.", tone: "ok" },
  "imagen-grande": { text: () => "La imagen pesa más de 2 MB.", tone: "warn" },
  "imagen-no-valida": { text: () => "La imagen tiene que ser PNG o JPG.", tone: "warn" },
  "sin-pdf": { text: () => "La descarga en PDF no está incluida en tu plan.", tone: "warn" },
  "limite-partidas": { text: () => "Ya has usado todas las partidas de este mes de tu plan.", tone: "warn" },
  "limite-participantes": { text: () => "La partida está completa: se ha llegado al máximo de participantes.", tone: "warn" },
  "sin-cartones": { text: () => "Hacen falta cartones: genéralos en el paso Cartones (o ya están todos repartidos).", tone: "warn" },
  "sin-partida": { text: () => "No hay ninguna partida abierta con ese código.", tone: "warn" },
  "solo-impreso": { text: () => "Esta partida se juega con cartones impresos: pide tu cartón al organizador.", tone: "warn" },
  "no-empezada": { text: () => "La partida todavía no ha empezado o ya ha terminado.", tone: "warn" },
  "sin-canciones": { text: () => "Ya han sonado todas las canciones.", tone: "warn" },
  "no-valido": { text: () => "Ese aviso no es válido con las canciones que han sonado.", tone: "warn" },
  "sin-carton": { text: () => "No existe un cartón con ese número.", tone: "warn" },
  "ronda-bingo": { text: () => "En esta ronda se juega a bingo, no a línea.", tone: "warn" },
  "aviso-enviado": { text: () => "¡Aviso enviado! El organizador lo está comprobando.", tone: "ok" },
  publicado: { text: () => "Cambios publicados: ya se ven en la web.", tone: "ok" },
  descartado: { text: () => "Borrador descartado. Vuelve a ser igual que la web publicada.", tone: "ok" },
  "plan-creado": { text: () => "Plan creado. Está inactivo hasta que configures sus funciones y lo actives.", tone: "ok" },
  "plan-borrado": { text: () => "Plan borrado.", tone: "ok" },
  "plan-con-usuarios": { text: () => "No se puede borrar: hay usuarios con ese plan. Desactívalo para que nadie más lo contrate.", tone: "warn" },
  "plan-por-defecto": { text: () => "El plan por defecto tiene que estar activo. Elige otro por defecto antes.", tone: "warn" },
  "no-usuario": { text: () => "No hay ninguna cuenta con ese correo. Primero tiene que registrarse en la web.", tone: "warn" },
  "ultimo-super": { text: () => "Tiene que quedar al menos un superadministrador.", tone: "warn" },
  "propio-acceso": { text: () => "No puedes cambiar ni quitar tu propio acceso.", tone: "warn" },
  motivo: { text: () => "Para suspender una cuenta hay que indicar el motivo.", tone: "warn" },
  "sin-permiso": { text: () => "Tu rol no tiene permiso para esta acción.", tone: "warn" },
  error: { text: () => "No se ha podido guardar. Inténtalo de nuevo.", tone: "warn" },
};

export function Notice({ aviso, n, omitidas }: { aviso?: string; n?: string; omitidas?: string }) {
  const [closed, setClosed] = useState<string | null>(null);
  const key = `${aviso}|${n}|${omitidas}`;
  const m = aviso ? MESSAGES[aviso] : undefined;

  useEffect(() => {
    if (!m) return;
    // El aviso se quita de la dirección para que no vuelva a salir al recargar.
    const url = new URL(location.href);
    ["aviso", "n", "omitidas"].forEach((k) => url.searchParams.delete(k));
    history.replaceState(history.state, "", url);
    if (m.tone === "ok") {
      const t = setTimeout(() => setClosed(key), 4500);
      return () => clearTimeout(t);
    }
  }, [m, key]);

  if (!m || closed === key) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-[70] flex justify-center px-4">
      <p key={key} role={m.tone === "warn" ? "alert" : "status"}
        className={`toast pointer-events-auto flex max-w-lg items-start gap-3 rounded-2xl px-4 py-3 text-[15px] shadow-[0_12px_32px_-12px_rgb(0_0_0/.8)] ${m.tone === "warn" ? "border-2 border-primary bg-bg" : "bg-[#2E3442]"}`}>
        <span className="flex-1">{m.text(Number(n) || 0, Number(omitidas) || 0)}</span>
        <button type="button" onClick={() => setClosed(key)} aria-label="Cerrar aviso" className="-m-1 grid size-8 flex-none place-items-center rounded-lg text-lg text-muted">×</button>
      </p>
    </div>
  );
}
