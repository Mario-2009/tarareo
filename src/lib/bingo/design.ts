import { z } from "zod";

// Diseño del cartón. Las tres familias de letra existen igual en pantalla y en el PDF,
// para que lo que se ve sea lo que se imprime.
export const FONTS = {
  moderna: { label: "Moderna", css: "Helvetica, Arial, sans-serif" },
  clasica: { label: "Clásica", css: "'Times New Roman', Times, serif" },
  maquina: { label: "Máquina de escribir", css: "'Courier New', Courier, monospace" },
} as const;
export type FontKey = keyof typeof FONTS;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const path = z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[a-z]+-\d+\.(png|jpg)$/).optional();

export const designSchema = z.object({
  template: z.string().max(60).optional(),
  primary: hex.catch("#FF6A3D"),
  background: hex.catch("#FFFFFF"),
  text: hex.catch("#0E1116"),
  cell: hex.catch("#F3F4F8"),
  font: z.enum(["moderna", "clasica", "maquina"]).catch("moderna"),
  title: z.string().trim().max(60).catch(""),
  subtitle: z.string().trim().max(80).catch(""),
  footer: z.string().trim().max(120).catch(""),
  showArtist: z.boolean().catch(true),
  logoPath: path.catch(undefined),
  backgroundPath: path.catch(undefined),
});
export type Design = z.infer<typeof designSchema>;

export function resolveDesign(raw: unknown, bingoName: string): Design {
  const d = designSchema.parse({ ...(typeof raw === "object" && raw ? raw : {}) });
  return { ...d, title: d.title || bingoName };
}

function lum(h: string) {
  const c = [1, 3, 5].map((i) => {
    const x = parseInt(h.slice(i, i + 2), 16) / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
