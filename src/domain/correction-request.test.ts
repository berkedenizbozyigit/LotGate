import { describe, expect, it } from "vitest";
import { draftCorrectionRequest } from "./correction-request";
import { evaluatePolicy } from "./policy";
import type { ReconciledField } from "./reads";

const accepted = (value: string): ReconciledField => ({
  status: "accepted",
  value,
});
const target = { productCode: "X0001", batch: "000123" };

describe("draftCorrectionRequest", () => {
  it("names the requested batch, the batch on the certificate, and the field that is wrong", () => {
    const certificate = {
      productCode: accepted("X0001"),
      batch: accepted("000456"),
    };
    const body = draftCorrectionRequest(
      target,
      evaluatePolicy(target, certificate),
      certificate,
    );

    expect(body).toContain("Requested batch: 000123");
    expect(body).toContain("Batch on certificate: 000456");
    expect(body).toContain("The batch does not match.");
    expect(body).not.toContain("product code does not match");
  });

  it("says so when a field on the certificate could not be read", () => {
    const certificate: {
      productCode: ReconciledField;
      batch: ReconciledField;
    } = {
      productCode: { status: "unverified", reason: "disagreement" },
      batch: accepted("000456"),
    };
    const body = draftCorrectionRequest(
      target,
      evaluatePolicy(target, certificate),
      certificate,
    );

    expect(body).toContain("Product code on certificate: could not be read");
  });

  it("names both fields when both are wrong", () => {
    const certificate = {
      productCode: accepted("X0002"),
      batch: accepted("000456"),
    };
    const body = draftCorrectionRequest(
      target,
      evaluatePolicy(target, certificate),
      certificate,
    );

    expect(body).toContain("The product code and the batch do not match.");
  });
});
