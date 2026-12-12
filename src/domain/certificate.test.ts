import { describe, expect, it } from "vitest";
import {
  certificateReadSchema,
  reconcileCertificateReads,
  type CertificateRead,
} from "./certificate";
import { evaluatePolicy } from "./policy";

const read: CertificateRead = {
  supplierName: "Example Supplier B.V.",
  productName: "Example product",
  productCode: "X0001",
  batch: "000123",
  analysisDate: "01-02-2024",
  expirationDate: null,
};

describe("reconcileCertificateReads", () => {
  it("accepts every field the two reads agree on and marks absent ones missing", () => {
    const fields = reconcileCertificateReads(read, { ...read });
    expect(fields.batch).toEqual({ status: "accepted", value: "000123" });
    expect(fields.productCode).toEqual({ status: "accepted", value: "X0001" });
    expect(fields.expirationDate).toEqual({
      status: "unverified",
      reason: "missing",
    });
  });

  it("leaves only the disputed field unverified", () => {
    const fields = reconcileCertificateReads(read, { ...read, batch: "000128" });
    expect(fields.batch).toEqual({
      status: "unverified",
      reason: "disagreement",
    });
    expect(fields.productCode.status).toBe("accepted");
  });

  it("feeds the policy engine directly", () => {
    const fields = reconcileCertificateReads(read, { ...read });
    expect(
      evaluatePolicy({ productCode: "x0001", batch: "000123" }, fields).verdict,
    ).toBe("MATCH");
    expect(
      evaluatePolicy({ productCode: "X0001", batch: "000124" }, fields).verdict,
    ).toBe("MISMATCH");
  });
});

describe("certificateReadSchema", () => {
  it("rejects a numeric batch, which would have lost its leading zeros", () => {
    expect(certificateReadSchema.safeParse({ ...read, batch: 123 }).success).toBe(
      false,
    );
  });

  it("rejects a read that leaves a field out instead of saying null", () => {
    const withoutBatch: Record<string, unknown> = { ...read };
    delete withoutBatch.batch;
    expect(certificateReadSchema.safeParse(withoutBatch).success).toBe(false);
  });
});
