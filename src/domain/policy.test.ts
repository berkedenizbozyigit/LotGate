import { describe, expect, it } from "vitest";
import { compareField, evaluatePolicy } from "./policy";
import type { ReconciledField } from "./reads";

const accepted = (value: string): ReconciledField => ({
  status: "accepted",
  value,
});
const unverified: ReconciledField = {
  status: "unverified",
  reason: "disagreement",
};
const target = { productCode: "C1006", batch: "019176" };

describe("compareField", () => {
  it("is equal when the accepted value matches the target", () => {
    expect(compareField(" c1006", accepted("C1006"))).toBe("equal");
  });

  it("differs when the accepted value is another identifier", () => {
    expect(compareField("019176", accepted("018381"))).toBe("differs");
    expect(compareField("018381", accepted("18381"))).toBe("differs");
  });

  it("is unverified when the field was not accepted", () => {
    expect(compareField("019176", unverified)).toBe("unverified");
  });

  it("is unverified when the operator target is blank", () => {
    expect(compareField("  ", accepted("019176"))).toBe("unverified");
  });
});

describe("evaluatePolicy", () => {
  it("is MATCH only when product code and batch are both equal", () => {
    const result = evaluatePolicy(target, {
      productCode: accepted("C1006"),
      batch: accepted("019176"),
    });
    expect(result).toEqual({
      verdict: "MATCH",
      productCode: "equal",
      batch: "equal",
    });
  });

  it("is MISMATCH when the batch differs", () => {
    const result = evaluatePolicy(target, {
      productCode: accepted("C1006"),
      batch: accepted("018381"),
    });
    expect(result.verdict).toBe("MISMATCH");
  });

  it("is MISMATCH when the product code differs", () => {
    const result = evaluatePolicy(target, {
      productCode: accepted("C1007"),
      batch: accepted("019176"),
    });
    expect(result.verdict).toBe("MISMATCH");
  });

  it("is MISMATCH when one field differs and the other is unverified", () => {
    expect(
      evaluatePolicy(target, {
        productCode: unverified,
        batch: accepted("018381"),
      }).verdict,
    ).toBe("MISMATCH");
    expect(
      evaluatePolicy(target, {
        productCode: accepted("C1007"),
        batch: unverified,
      }).verdict,
    ).toBe("MISMATCH");
  });

  it("is MANUAL_REVIEW when one field is equal and the other unverified", () => {
    expect(
      evaluatePolicy(target, {
        productCode: accepted("C1006"),
        batch: unverified,
      }).verdict,
    ).toBe("MANUAL_REVIEW");
    expect(
      evaluatePolicy(target, {
        productCode: unverified,
        batch: accepted("019176"),
      }).verdict,
    ).toBe("MANUAL_REVIEW");
  });

  it("is MANUAL_REVIEW when nothing could be verified", () => {
    expect(
      evaluatePolicy(target, { productCode: unverified, batch: unverified })
        .verdict,
    ).toBe("MANUAL_REVIEW");
  });
});
