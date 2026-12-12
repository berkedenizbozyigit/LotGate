import type {
  CertificateIdentity,
  FieldComparison,
  PolicyResult,
  ShipmentTarget,
} from "./policy";
import type { ReconciledField } from "./reads";

const asPrinted = (field: ReconciledField): string =>
  field.status === "accepted" ? field.value : "could not be read";

function mismatchSentence(
  productCode: FieldComparison,
  batch: FieldComparison,
): string {
  if (productCode === "differs" && batch === "differs")
    return "The product code and the batch do not match.";
  if (productCode === "differs") return "The product code does not match.";
  return "The batch does not match.";
}

// Draft text for the operator to review. "Requested" values were entered by
// the operator; "on certificate" values were read from the document.
export function draftCorrectionRequest(
  target: ShipmentTarget,
  policy: PolicyResult,
  certificate: CertificateIdentity,
): string {
  return [
    "The Certificate of Analysis we received does not belong to the shipment we are verifying.",
    "",
    `Requested product code: ${target.productCode}`,
    `Requested batch: ${target.batch}`,
    "",
    `Product code on certificate: ${asPrinted(certificate.productCode)}`,
    `Batch on certificate: ${asPrinted(certificate.batch)}`,
    "",
    mismatchSentence(policy.productCode, policy.batch),
    "",
    `Please send the Certificate of Analysis for product code ${target.productCode}, batch ${target.batch}.`,
  ].join("\n");
}
