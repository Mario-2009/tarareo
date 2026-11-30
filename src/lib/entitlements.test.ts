import { describe, expect, it } from "vitest";
import { formatLimit, limitStatus, usagePercent } from "./entitlements";

describe("límites", () => {
  it("distingue los estados", () => {
    expect(limitStatus({ allowed: false, limit: 0, used: 0 })).toBe("not_included");
    expect(limitStatus({ allowed: true, limit: null, used: 9 })).toBe("unlimited");
    expect(limitStatus({ allowed: true, limit: 100, used: 10 })).toBe("ok");
    expect(limitStatus({ allowed: true, limit: 100, used: 85 })).toBe("near");
    expect(limitStatus({ allowed: true, limit: 100, used: 100 })).toBe("reached");
  });
  it("calcula el porcentaje sin pasar de 100", () => {
    expect(usagePercent({ allowed: true, limit: 50, used: 25 })).toBe(50);
    expect(usagePercent({ allowed: true, limit: 10, used: 30 })).toBe(100);
    expect(usagePercent({ allowed: true, limit: null, used: 30 })).toBe(0);
  });
  it("lo explica en texto", () => {
    expect(formatLimit({ allowed: true, limit: 100, used: 60 })).toBe("60 de 100");
    expect(formatLimit({ allowed: false, limit: 0, used: 0 })).toBe("No incluido");
  });
});
