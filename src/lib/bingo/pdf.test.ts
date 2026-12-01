import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { renderCardsPdf } from "./pdf";
import { resolveDesign } from "./design";

const card = (n: number, cells: number) => ({
  number: n,
  songs: Array.from({ length: cells }, (_, i) => ({ title: i % 3 ? `Canción número ${i} con título largo de verdad` : "Corazón partío", artist: "Alejandro Sanz" })),
});

describe("PDF de cartones", () => {
  it("genera un PDF real con las páginas que tocan", async () => {
    const design = resolveDesign({ subtitle: "Ronda 1", footer: "¡Suerte!" }, "Cumple de Lucía 🎉");
    for (const [perPage, pages] of [[1, 7], [2, 4], [4, 2], [6, 2]] as const) {
      const bytes = await renderCardsPdf(Array.from({ length: 7 }, (_, i) => card(i + 1, 16)), 16, design, {}, { paper: "a4", perPage, marginMm: 10 });
      const doc = await PDFDocument.load(bytes);
      expect(doc.getPageCount()).toBe(pages);
      expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    }
  });
  it("funciona con 5×5, tamaño carta y letra clásica", async () => {
    const design = resolveDesign({ font: "clasica", showArtist: false }, "Boda");
    const bytes = await renderCardsPdf([card(1, 25), card(2, 25)], 25, design, {}, { paper: "letter", perPage: 2, marginMm: 12 });
    expect((await PDFDocument.load(bytes)).getPage(0).getSize()).toEqual({ width: 612, height: 792 });
  });
});
