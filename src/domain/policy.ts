import { normalizeIdentifier } from "./identifiers";
import type { ReconciledField } from "./reads";

// Entered by the operator. Never sent to the extraction model.
export type ShipmentTarget = { productCode: string; batch: string };

export type CertificateIdentity = {
  productCode: ReconciledField;
  batch: ReconciledField;
};

export type FieldComparison = "equal" | "differs" | "unverified";
export type Verdict = "MATCH" | "MISMATCH" | "MANUAL_REVIEW";

export type PolicyResult = {
  verdict: Verdict;
  productCode: FieldComparison;
  batch: FieldComparison;
};

export function compareField(
  target: string,
  field: ReconciledField,
): FieldComparison {
  const expected = normalizeIdentifier(target);
  if (expected === "" || field.status !== "accepted") return "unverified";
  return normalizeIdentifier(field.value) === expected ? "equal" : "differs";
}

function decideVerdict(
  productCode: FieldComparison,
  batch: FieldComparison,
): Verdict {
  // "differs" is checked first so an unreadable field can never soften a block.
  if (productCode === "differs" || batch === "differs") return "MISMATCH";
  if (productCode === "equal" && batch === "equal") return "MATCH";
  return "MANUAL_REVIEW";
}

export function evaluatePolicy(
  target: ShipmentTarget,
  certificate: CertificateIdentity,
): PolicyResult {
  const productCode = compareField(target.productCode, certificate.productCode);
  const batch = compareField(target.batch, certificate.batch);
  return { verdict: decideVerdict(productCode, batch), productCode, batch };
}
