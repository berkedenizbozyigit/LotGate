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

// Combines the two field comparisons into one verdict.
// Approved precedence: any "differs" blocks (MISMATCH), even when the other
// field is unverified; MATCH needs both "equal"; everything else is
// MANUAL_REVIEW.
function decideVerdict(
  productCode: FieldComparison,
  batch: FieldComparison,
): Verdict {
  // TODO(you): implement the precedence above. policy.test.ts is the spec.
  throw new Error(
    `decideVerdict is not implemented (${productCode}, ${batch})`,
  );
}

export function evaluatePolicy(
  target: ShipmentTarget,
  certificate: CertificateIdentity,
): PolicyResult {
  const productCode = compareField(target.productCode, certificate.productCode);
  const batch = compareField(target.batch, certificate.batch);
  return { verdict: decideVerdict(productCode, batch), productCode, batch };
}
