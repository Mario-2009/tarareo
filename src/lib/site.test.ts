import { describe, expect, it } from "vitest";
import { merge } from "./site";

describe("configuración de la web", () => {
  it("rellena lo que falta y descarta colores no válidos", () => {
    const s = merge({ brand: { name: "Bingola", colors: { primary: "red", meter: "#112233" } } });
    expect(s.brand.name).toBe("Bingola");
    expect(s.brand.colors.primary).toBe("#FF6A3D");
    expect(s.brand.colors.meter).toBe("#112233");
    expect(s.announcement.enabled).toBe(false);
  });
  it("limpia las preguntas frecuentes vacías", () => {
    expect(merge({ faq: [{ q: "¿Es gratis?", a: "Sí." }, { q: "", a: "x" }] }).faq).toHaveLength(1);
  });
});
