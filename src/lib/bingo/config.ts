export const CARD_SIZES = { "3x3": 9, "4x4": 16, "5x5": 25 } as const;
export type CardSize = keyof typeof CARD_SIZES;

export const PLAY_MODES = { digital: "Digital (en el móvil)", impreso: "Imprimible (en papel)", ambos: "Las dos a la vez" } as const;
export const GAME_TYPES = {
  lineas: "Por líneas y bingo", completo: "Solo cartón completo", clasico: "Clásico (línea y luego bingo)", rondas: "Por rondas",
} as const;

export const STEPS = [
  { slug: "datos", label: "Datos" },
  { slug: "canciones", label: "Canciones" },
  { slug: "cartones", label: "Cartones" },
  { slug: "diseno", label: "Diseño" },
  { slug: "partida", label: "Partida" },
  { slug: "revisar", label: "Revisar" },
] as const;

// Para que los cartones no se parezcan demasiado conviene tener al menos el doble de canciones que casillas.
export function songAdvice(size: CardSize, count: number): { min: number; recommended: number; ok: boolean; message: string } {
  const cells = CARD_SIZES[size];
  const min = cells + 1;
  const recommended = cells * 2;
  if (count < min) return { min, recommended, ok: false, message: `Necesitas al menos ${min} canciones para cartones de ${size}.` };
  if (count < recommended) return { min, recommended, ok: true, message: `Con ${recommended} o más canciones los cartones serán más variados.` };
  return { min, recommended, ok: true, message: "Hay canciones de sobra para cartones variados." };
}

export function limitMessage(error: { message?: string } | null): string | null {
  const m = error?.message ?? "";
  if (m.includes("limit:bingos_guardados")) return "Has llegado al número máximo de bingos de tu plan. Borra alguno o mejora tu plan.";
  if (m.includes("limit:canciones_bingo")) return "Este bingo ya tiene el máximo de canciones de tu plan.";
  return null;
}
