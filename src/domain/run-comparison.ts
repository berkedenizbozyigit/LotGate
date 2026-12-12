import type { CertificateRead, ReconciledCertificate } from "./certificate";
import type { ReconciledField } from "./reads";

export type CertificateField = keyof CertificateRead;

// `unverifiable` when either side has no accepted value: nothing can be said
// about whether the field changed.
export type FieldChange = "changed" | "unchanged" | "unverifiable";

export type FieldDifference = {
  field: CertificateField;
  previous: ReconciledField;
  replacement: ReconciledField;
  change: FieldChange;
};

// Identifiers first; they decide whether a certificate belongs to a shipment.
const FIELD_ORDER: CertificateField[] = [
  "productCode",
  "batch",
  "supplierName",
  "productName",
  "analysisDate",
  "expirationDate",
];

const CHANGE_ORDER: FieldChange[] = ["changed", "unverifiable", "unchanged"];

function changeBetween(previous: ReconciledField, replacement: ReconciledField): FieldChange {
  if (previous.status !== "accepted" || replacement.status !== "accepted") {
    return "unverifiable";
  }
  return previous.value === replacement.value ? "unchanged" : "changed";
}

// What differs between two verification runs, most relevant rows first.
export function compareCertificates(
  previous: ReconciledCertificate,
  replacement: ReconciledCertificate,
): FieldDifference[] {
  return FIELD_ORDER.map((field) => ({
    field,
    previous: previous[field],
    replacement: replacement[field],
    change: changeBetween(previous[field], replacement[field]),
  })).sort(
    (a, b) => CHANGE_ORDER.indexOf(a.change) - CHANGE_ORDER.indexOf(b.change),
  );
}
