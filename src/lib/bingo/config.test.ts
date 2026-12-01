import { describe, expect, it } from "vitest";
import { limitMessage, songAdvice } from "./config";

describe("consejos de canciones", () => {
  it("avisa si faltan canciones", () => {
    expect(songAdvice("4x4", 10).ok).toBe(false);
    expect(songAdvice("4x4", 17).ok).toBe(true);
    expect(songAdvice("3x3", 20).message).toContain("de sobra");
  });
  it("traduce los errores de límite", () => {
    expect(limitMessage({ message: 'limit:bingos_guardados' })).toContain("máximo de bingos");
    expect(limitMessage({ message: "otro" })).toBeNull();
  });
});
