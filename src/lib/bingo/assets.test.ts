import { describe, expect, it } from "vitest";
import { imageType } from "./assets";

describe("imágenes", () => {
  it("reconoce PNG y JPEG por su contenido, no por el nombre", () => {
    expect(imageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe("png");
    expect(imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(imageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});
