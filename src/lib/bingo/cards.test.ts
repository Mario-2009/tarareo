import { describe, expect, it } from "vitest";
import { CardGenerationError, fingerprint, generateCards, maxDistinctCards } from "./cards";

const songs = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`);

describe("generador de cartones", () => {
  it("todos los cartones son distintos y sin canciones repetidas", () => {
    const cards = generateCards(songs(40), 16, 200, 7);
    expect(cards).toHaveLength(200);
    expect(new Set(cards.map((c) => c.fingerprint)).size).toBe(200);
    for (const c of cards) expect(new Set(c.song_ids).size).toBe(16);
    expect(cards.map((c) => c.number)).toEqual(Array.from({ length: 200 }, (_, i) => i + 1));
  });

  it("reparte las canciones de forma equilibrada", () => {
    const cards = generateCards(songs(30), 9, 300, 3);
    const uses = new Map<string, number>();
    for (const c of cards) for (const s of c.song_ids) uses.set(s, (uses.get(s) ?? 0) + 1);
    const v = [...uses.values()];
    expect(v).toHaveLength(30);
    expect(Math.max(...v) - Math.min(...v)).toBeLessThanOrEqual(2);
  });

  it("evita cartones demasiado parecidos cuando hay canciones de sobra", () => {
    const cards = generateCards(songs(50), 16, 60, 11);
    let worst = 0;
    for (let i = 0; i < cards.length; i++) for (let j = 0; j < i; j++) {
      const a = new Set(cards[i].song_ids);
      worst = Math.max(worst, cards[j].song_ids.filter((s) => a.has(s)).length);
    }
    expect(worst).toBeLessThanOrEqual(8);
  });

  it("es determinista con la misma semilla y cambia con otra", () => {
    expect(generateCards(songs(20), 9, 10, 1)).toEqual(generateCards(songs(20), 9, 10, 1));
    expect(generateCards(songs(20), 9, 10, 1)).not.toEqual(generateCards(songs(20), 9, 10, 2));
  });

  it("aguanta 1000 cartones de 5×5", () => {
    const cards = generateCards(songs(75), 25, 1000, 5);
    expect(new Set(cards.map((c) => c.fingerprint)).size).toBe(1000);
  });

  it("avisa si no hay canciones suficientes", () => {
    expect(() => generateCards(songs(9), 9, 1, 1)).toThrow(CardGenerationError);
    expect(() => generateCards(songs(10), 9, 11, 1)).toThrow(CardGenerationError);
    expect(maxDistinctCards(10, 9)).toBe(10);
  });

  it("la huella no depende del orden", () => {
    expect(fingerprint(["a", "b", "c"])).toBe(fingerprint(["c", "a", "b"]));
  });
});
