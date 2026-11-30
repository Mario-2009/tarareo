import { describe, expect, it } from "vitest";
import { splitName } from "./Logo";

describe("logotipo", () => {
  it("pone la primera letra en la bola", () => {
    expect(splitName("Tarareo")).toEqual(["t", "arareo"]);
    expect(splitName("  Bingo ")).toEqual(["b", "ingo"]);
  });
});
