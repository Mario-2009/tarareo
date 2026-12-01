import { describe, expect, it } from "vitest";
import { toWinAnsi, wrapText } from "./pdfText";
import { contrast, resolveDesign } from "./design";

const measure = (s: string) => s.length * 10;

describe("texto del PDF", () => {
  it("mantiene el español y sustituye lo que no se puede imprimir", () => {
    expect(toWinAnsi("Corazón partío ¿Ñandú? – “sí”")).toBe("Corazón partío ¿Ñandú? – “sí”");
    expect(toWinAnsi("Łódź 🎵 東京")).toBe("?ódz ? ??");
  });
  it("parte en líneas y recorta con puntos suspensivos", () => {
    expect(wrapText("uno dos tres", 70, 3, measure)).toEqual(["uno dos", "tres"]);
    expect(wrapText("uno dos tres cuatro cinco", 70, 2, measure)).toEqual(["uno dos", "tres…"]);
    expect(wrapText("supercalifragilistico", 50, 3, measure)).toEqual(["super", "calif", "ragi…"]);
  });
});

describe("diseño", () => {
  it("rellena los valores por defecto y usa el nombre del bingo como título", () => {
    const d = resolveDesign({ primary: "nada", font: "comic" }, "Cumple de Lucía");
    expect(d.primary).toBe("#FF6A3D");
    expect(d.font).toBe("moderna");
    expect(d.title).toBe("Cumple de Lucía");
  });
  it("rechaza rutas de imagen sospechosas", () => {
    expect(resolveDesign({ logoPath: "../../secreto.png" }, "x").logoPath).toBeUndefined();
  });
  it("calcula el contraste", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
  });
});
