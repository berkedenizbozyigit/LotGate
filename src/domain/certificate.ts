import { z } from "zod";
import { reconcileReads, type ReconciledField } from "./reads";

const field = z.string().nullable();

// One model read of a certificate. Every field is text exactly as printed, or
// null when the model could not find or read it. Identifiers stay strings so
// leading zeros survive.
export const certificateReadSchema = z.object({
  supplierName: field,
  productName: field,
  productCode: field,
  batch: field,
  analysisDate: field,
  expirationDate: field,
});

export type CertificateRead = z.infer<typeof certificateReadSchema>;

export type ReconciledCertificate = Record<
  keyof CertificateRead,
  ReconciledField
>;

export function reconcileCertificateReads(
  readA: CertificateRead,
  readB: CertificateRead,
): ReconciledCertificate {
  return {
    supplierName: reconcileReads(readA.supplierName, readB.supplierName),
    productName: reconcileReads(readA.productName, readB.productName),
    productCode: reconcileReads(readA.productCode, readB.productCode),
    batch: reconcileReads(readA.batch, readB.batch),
    analysisDate: reconcileReads(readA.analysisDate, readB.analysisDate),
    expirationDate: reconcileReads(readA.expirationDate, readB.expirationDate),
  };
}
