import { describe, expect, it } from "vitest";
import type { ReconciledCertificate } from "./certificate";
import type { ReconciledField } from "./reads";
import { compareCertificates } from "./run-comparison";

const accepted = (value: string): ReconciledField => ({ status: "accepted", value });
const missing: ReconciledField = { status: "unverified", reason: "missing" };

const certificate = (
  changes: Partial<ReconciledCertificate> = {},
): ReconciledCertificate => ({
  supplierName: accepted("ACME B.V."),
  productName: accepted("AGAR"),
  productCode: accepted("A0042"),
  batch: accepted("004417"),
  analysisDate: accepted("01-02-2024"),
  expirationDate: accepted("01-02-2027"),
  ...changes,
});

describe("compareCertificates", () => {
  it("reports every field as unchanged for identical runs", () => {
    const rows = compareCertificates(certificate(), certificate());
    expect(rows).toHaveLength(6);
    expect(rows.every((row) => row.change === "unchanged")).toBe(true);
  });

  it("puts changed fields first, identifiers before the rest", () => {
    const rows = compareCertificates(
      certificate(),
      certificate({ batch: accepted("004418"), analysisDate: accepted("01-03-2025") }),
    );
    expect(rows.slice(0, 2).map((row) => [row.field, row.change])).toEqual([
      ["batch", "changed"],
      ["analysisDate", "changed"],
    ]);
  });

  it("keeps leading zeros significant", () => {
    const [first] = compareCertificates(
      certificate({ batch: accepted("004417") }),
      certificate({ batch: accepted("4417") }),
    );
    expect(first).toMatchObject({ field: "batch", change: "changed" });
  });

  it("never calls a field changed or unchanged when a side is unverified", () => {
    const rows = compareCertificates(
      certificate({ batch: missing }),
      certificate({ supplierName: { status: "unverified", reason: "disagreement" } }),
    );
    const change = (field: string) => rows.find((row) => row.field === field)?.change;
    expect(change("batch")).toBe("unverifiable");
    expect(change("supplierName")).toBe("unverifiable");
    expect(rows.map((row) => row.change)).toEqual([
      "unverifiable",
      "unverifiable",
      "unchanged",
      "unchanged",
      "unchanged",
      "unchanged",
    ]);
  });
});
