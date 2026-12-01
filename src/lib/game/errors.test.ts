import { describe, expect, it } from "vitest";
import { gameError } from "./errors";

describe("errores de partida", () => {
  it("traduce los errores de la base de datos a avisos", () => {
    expect(gameError("limit:participantes")).toBe("limite-participantes");
    expect(gameError("no_game")).toBe("sin-partida");
    expect(gameError(undefined)).toBe("error");
  });
});
