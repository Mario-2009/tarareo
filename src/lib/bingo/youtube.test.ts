import { describe, expect, it } from "vitest";
import { parseVideoTitle, playlistIdFrom } from "./youtube";

describe("listas de YouTube", () => {
  it("saca el identificador de la lista de distintos enlaces", () => {
    expect(playlistIdFrom("https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG")).toBe("PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG");
    expect(playlistIdFrom("https://music.youtube.com/playlist?list=OLAK5uy_kXyz1234567890abcdefghijklmnopq")).toBe("OLAK5uy_kXyz1234567890abcdefghijklmnopq");
    expect(playlistIdFrom("https://www.youtube.com/watch?v=abc&list=PLabcdefghij1234")).toBe("PLabcdefghij1234");
    expect(playlistIdFrom("https://open.spotify.com/playlist/37i9dQZF1DX")).toBeNull();
    expect(playlistIdFrom("hola")).toBeNull();
  });
  it("separa artista y título y quita el ruido", () => {
    expect(parseVideoTitle("Luis Fonsi - Despacito ft. Daddy Yankee (Official Video)", "LuisFonsiVEVO")).toEqual({ artist: "Luis Fonsi", title: "Despacito ft. Daddy Yankee" });
    expect(parseVideoTitle("Rosalía – MALAMENTE (Cap.1: Augurio) [Official Video]", "Rosalía")).toEqual({ artist: "Rosalía", title: "MALAMENTE (Cap.1: Augurio)" });
    expect(parseVideoTitle("Mediterráneo", "Joan Manuel Serrat - Topic")).toEqual({ artist: "Joan Manuel Serrat", title: "Mediterráneo" });
    expect(parseVideoTitle("Bailando | Videoclip oficial", "Enrique Iglesias")).toEqual({ artist: "Enrique Iglesias", title: "Bailando" });
    expect(parseVideoTitle("Deleted video", "")).toBeNull();
  });
});
