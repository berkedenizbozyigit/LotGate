import { describe, expect, it } from "vitest";
import { normalizeIdentifier } from "./identifiers";

describe("normalizeIdentifier", () => {
  it("keeps leading zeros", () => {
    expect(normalizeIdentifier("018381")).toBe("018381");
  });

  it("trims surrounding whitespace and ignores letter case", () => {
    expect(normalizeIdentifier("  c1006\n")).toBe("C1006");
  });

  it("does not remove inner spaces, hyphens or labels", () => {
    expect(normalizeIdentifier("0183 81")).toBe("0183 81");
    expect(normalizeIdentifier("Lot 018381")).toBe("LOT 018381");
  });
});
