import { describe, expect, it } from "vitest";
import { decadeOf, findDuplicates, parseSongList, pickRandom, songKey } from "./songs";

describe("pegar una lista", () => {
  it("entiende varios separadores y numeraciones", () => {
    const { songs, skipped } = parseSongList("1. Luis Fonsi – Despacito\nShakira - Waka Waka\n\n- Mecano\tHijo de la luna\nSolo un título");
    expect(skipped).toBe(0);
    expect(songs).toEqual([
      { artist: "Luis Fonsi", title: "Despacito" },
      { artist: "Shakira", title: "Waka Waka" },
      { artist: "Mecano", title: "Hijo de la luna" },
      { artist: "", title: "Solo un título" },
    ]);
  });
  it("descarta líneas imposibles", () => {
    expect(parseSongList(`Artista - ${"x".repeat(201)}`).skipped).toBe(1);
  });
});

describe("duplicados", () => {
  it("ignora mayúsculas, acentos y versiones entre paréntesis", () => {
    expect(songKey({ title: "Corazón Partío (Remastered)", artist: "Alejandro Sanz" }))
      .toBe(songKey({ title: "corazon partio", artist: "ALEJANDRO SANZ" }));
  });
  it("señala la segunda aparición", () => {
    const d = findDuplicates([
      { id: "1", title: "Waka Waka", artist: "Shakira" },
      { id: "2", title: "Rosas", artist: "La Oreja de Van Gogh" },
      { id: "3", title: "Waka waka (Esto es África)", artist: "Shakira" },
    ]);
    expect([...d.entries()]).toEqual([["3", "Waka Waka"]]);
  });
});

describe("azar", () => {
  it("elige sin repetir y respeta el número", () => {
    const r = pickRandom([1, 2, 3, 4, 5], 3, () => 0.5);
    expect(r).toHaveLength(3);
    expect(new Set(r).size).toBe(3);
  });
  it("calcula la década", () => {
    expect(decadeOf(1997)).toBe("1990");
    expect(decadeOf(null)).toBeNull();
  });
});
