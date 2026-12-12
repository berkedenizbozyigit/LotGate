import type { EvidenceLocation } from "@/domain/evidence-location";
import type { FieldComparison, Verdict } from "@/domain/policy";
import type { ReconciledField } from "@/domain/reads";
import {
  compareCertificates,
  type CertificateField,
  type FieldChange,
} from "@/domain/run-comparison";
import type { ShipmentDetail } from "@/server/shipments/shipment-queries";
import { TechnicalValue } from "../../ui/primitives";

export type Run = ShipmentDetail["runs"][number];

export const FIELD_LABELS: Record<CertificateField, string> = {
  productCode: "Product code",
  batch: "Batch",
  supplierName: "Supplier",
  productName: "Product name",
  analysisDate: "Analysis date",
  expirationDate: "Expiration date",
};

const EVIDENCE_FIELDS: CertificateField[] = [
  "productCode",
  "batch",
  "supplierName",
  "productName",
  "analysisDate",
  "expirationDate",
];

const VERDICT: Record<Verdict, string> = {
  MATCH: "The certificate belongs to this shipment.",
  MISMATCH: "The certificate does not belong to this shipment.",
  MANUAL_REVIEW: "The certificate could not be verified automatically.",
};

const COMPARISON: Record<FieldComparison, { label: string; sign: string; tone: string }> = {
  equal: { label: "Matches", sign: "=", tone: "text-status-verified-foreground" },
  differs: { label: "Does not match", sign: "≠", tone: "text-status-error-foreground" },
  unverified: {
    label: "Could not be verified",
    sign: "?",
    tone: "text-status-review-foreground",
  },
};

const IDENTIFIERS = [
  { field: "productCode", name: "product code" },
  { field: "batch", name: "batch" },
] as const;

// Puts the stored comparison results into a sentence. The results themselves
// were decided by the policy when the certificate was verified.
function explain(run: Run): string {
  const named = (result: FieldComparison) =>
    IDENTIFIERS.filter(({ field }) => run[field] === result)
      .map(({ name }) => name)
      .join(" and ");
  const differing = named("differs");
  const unverified = named("unverified");
  if (differing) {
    return `The ${differing} on the certificate differs from the operator target.`;
  }
  if (unverified) {
    return `The ${unverified} could not be read reliably from the certificate, so a person has to decide.`;
  }
  return "The product code and batch on the certificate equal the operator target.";
}

function ExtractedValue({ field }: { field: ReconciledField }) {
  if (field.status === "accepted") {
    return <TechnicalValue>{field.value}</TechnicalValue>;
  }
  return (
    <span className="text-status-review-foreground">
      {field.reason === "missing"
        ? "Not found on the certificate"
        : "The two reads disagreed"}
    </span>
  );
}

export function Decision({ run, historical }: { run: Run; historical: boolean }) {
  return (
    <section aria-labelledby="verification">
      <p className="type-meta text-foreground-muted">
        {historical ? "Earlier verification" : "Verification"}
      </p>
      <h2 id="verification" className="mt-1 type-decision">
        {VERDICT[run.verdict]}
      </h2>
      <p className="mt-2 type-compact text-foreground-muted">{explain(run)}</p>
    </section>
  );
}

const identifierValueClass = "font-mono text-[clamp(20px,1.7vw,26px)] leading-8 tabular-nums";

export function IdentifierComparison({
  target,
  run,
}: {
  target: Record<"productCode" | "batch", string>;
  run: Run;
}) {
  return (
    <section aria-label="Operator target compared with the certificate">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-x-3 type-meta text-foreground-muted">
        <p>Operator target</p>
        <span />
        <p>Certificate</p>
      </div>
      {IDENTIFIERS.map(({ field }) => {
        const extracted = run.fields[field];
        const { label, sign, tone } = COMPARISON[run[field]];
        return (
          <div
            key={field}
            className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-baseline gap-x-3 border-b border-border py-3"
          >
            <p className="col-span-3 type-label text-foreground-muted">
              {FIELD_LABELS[field]}
            </p>
            <p className={`break-all ${identifierValueClass}`}>{target[field]}</p>
            <span aria-hidden className={`font-mono text-lg ${tone}`}>
              {sign}
            </span>
            {extracted.status === "accepted" ? (
              <p className={`break-all ${identifierValueClass}`}>
                <span
                  className={
                    run[field] === "differs"
                      ? "rounded-sm bg-status-blocked px-1 text-status-blocked-foreground"
                      : undefined
                  }
                >
                  {extracted.value}
                </span>
              </p>
            ) : (
              <p className="type-compact">
                <ExtractedValue field={extracted} />
              </p>
            )}
            <p className={`col-span-3 mt-1 type-label ${tone}`}>{label}</p>
          </div>
        );
      })}
      <p className="mt-2 text-xs text-foreground-muted">
        A value is accepted only when two independent model reads of the
        document agree. The result is decided by fixed rules, not by a model.
      </p>
    </section>
  );
}

// Where a value can be shown in the document, in words, and the page to open.
function describeLocation(location: EvidenceLocation): {
  text: string;
  page: number | null;
  needsConfirmation: boolean;
} {
  if (location.level === "EXACT_VALUE") {
    return {
      text: `Highlighted on page ${location.page}`,
      page: location.page,
      needsConfirmation: false,
    };
  }
  if (location.level === "FIELD_REGION") {
    return {
      text: `Field label outlined on page ${location.page}. The value could not be pinned to one place in the document's embedded text: confirm it by eye beside the label`,
      page: location.page,
      needsConfirmation: true,
    };
  }
  const where = location.page ? `On page ${location.page}. ` : "";
  return {
    text:
      location.valuePages.length > 0
        ? `Printed more than once (page ${location.valuePages.join(", ")}), so no single place is marked`
        : `${where}Neither the value nor its field label could be found in the document's embedded text`,
    page: location.page,
    needsConfirmation: true,
  };
}

export type EvidenceLocations = Record<CertificateField, EvidenceLocation | null>;

const evidenceRowClass =
  "grid w-full grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-x-3 rounded-input px-3 py-2 text-left type-compact";

export function EvidenceList({
  run,
  locations,
  selected,
  onSelect,
}: {
  run: Run;
  // Null until the document's embedded text has been read.
  locations: EvidenceLocations | null;
  selected: CertificateField | null;
  onSelect: (field: CertificateField, page: number) => void;
}) {
  return (
    <section aria-labelledby="evidence">
      <h3 id="evidence" className="type-section">
        Read from the certificate
      </h3>
      <p className="mt-1 type-compact text-foreground-muted">
        Select a value to see it in the document.
      </p>
      <ul className="-mx-3 mt-3">
        {EVIDENCE_FIELDS.map((field) => {
          const location = locations?.[field];
          const where = location ? describeLocation(location) : null;
          const content = (
            <>
              <span className="text-foreground-muted">{FIELD_LABELS[field]}</span>
              <span className="min-w-0 break-words">
                <ExtractedValue field={run.fields[field]} />
                {run.fields[field].status === "accepted" && (
                  <span
                    className={`mt-0.5 block text-xs ${
                      where?.needsConfirmation
                        ? "text-status-review-foreground"
                        : "text-foreground-muted"
                    }`}
                  >
                    {where ? `${where.text}.` : "Looking in the document…"}
                  </span>
                )}
              </span>
            </>
          );
          const page = where?.page;
          return (
            <li key={field}>
              {page ? (
                <button
                  type="button"
                  aria-pressed={selected === field}
                  onClick={() => onSelect(field, page)}
                  className={`${evidenceRowClass} outline-none hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-focus aria-pressed:bg-surface-hover`}
                >
                  {content}
                </button>
              ) : (
                <div className={evidenceRowClass}>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const CHANGE: Record<FieldChange, { label: string; tone: string }> = {
  changed: { label: "Changed", tone: "font-medium text-status-blocked-foreground" },
  unchanged: { label: "Same", tone: "text-foreground-muted" },
  unverifiable: { label: "Cannot compare", tone: "text-status-review-foreground" },
};

export function RunChanges({ previous, run }: { previous: Run; run: Run }) {
  return (
    <section aria-labelledby="changes">
      <h3 id="changes" className="type-section">
        Compared with the previous certificate
      </h3>
      <p className="mt-1 type-compact break-all text-foreground-muted">
        {previous.certificate?.original_filename ?? "Earlier certificate"}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse text-left type-compact">
          <thead>
            <tr className="border-b border-border type-meta text-foreground-muted">
              <th className="py-2 pr-3 font-medium">Field and change</th>
              <th className="py-2 pr-3 font-medium">Previous</th>
              <th className="py-2 font-medium">This one</th>
            </tr>
          </thead>
          <tbody>
            {compareCertificates(previous.fields, run.fields).map((row) => (
              <tr key={row.field} className="border-b border-border align-top">
                <th scope="row" className="py-2 pr-3 font-normal text-foreground-muted">
                  {FIELD_LABELS[row.field]}
                  <span className={`block text-xs ${CHANGE[row.change].tone}`}>
                    {CHANGE[row.change].label}
                  </span>
                </th>
                <td className="py-2 pr-3">
                  <ExtractedValue field={row.previous} />
                </td>
                <td className="py-2">
                  <ExtractedValue field={row.replacement} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
