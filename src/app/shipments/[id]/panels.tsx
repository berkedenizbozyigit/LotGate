import type { FieldComparison, Verdict } from "@/domain/policy";
import type { ReconciledField } from "@/domain/reads";
import type { ActorRole } from "@/domain/workflow";
import type { ShipmentDetail } from "@/server/shipments/shipment-queries";
import {
  confirmCorrectionRequestAction,
  releaseShipmentAction,
  submitCertificateAction,
} from "../../actions";
import { ActionForm } from "../../ui/action-form";
import { Label, TechnicalValue, Textarea } from "../../ui/primitives";
import { formatTimestamp } from "../../ui/shared";

type Run = ShipmentDetail["runs"][number];

const COMPARISON: Record<FieldComparison, { label: string; tone: string }> = {
  equal: { label: "Matches", tone: "text-status-verified-foreground" },
  differs: { label: "Does not match", tone: "text-status-error-foreground" },
  unverified: { label: "Could not be verified", tone: "text-status-review-foreground" },
};

const VERDICT: Record<Verdict, string> = {
  MATCH: "The certificate belongs to this shipment.",
  MISMATCH: "The certificate does not belong to this shipment.",
  MANUAL_REVIEW: "The certificate could not be verified automatically.",
};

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

export function VerificationResult({
  shipment,
  run,
}: {
  shipment: ShipmentDetail["shipment"];
  run: Run;
}) {
  const compared = [
    {
      name: "Product code",
      requested: shipment.target_product_code,
      extracted: run.fields.productCode,
      result: run.productCode,
    },
    {
      name: "Batch",
      requested: shipment.target_batch,
      extracted: run.fields.batch,
      result: run.batch,
    },
  ];
  const other = [
    { name: "Supplier", field: run.fields.supplierName },
    { name: "Product name", field: run.fields.productName },
    { name: "Analysis date", field: run.fields.analysisDate },
    { name: "Expiration date", field: run.fields.expirationDate },
  ];

  return (
    <section aria-labelledby="verification">
      <h2 id="verification" className="type-meta text-foreground-muted">
        Verification
      </h2>
      <p className="mt-1 type-decision">{VERDICT[run.verdict]}</p>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full border-collapse text-left type-compact">
          <thead>
            <tr className="border-b border-border type-meta text-foreground-muted">
              <th className="py-2 pr-3 sm:pr-4 font-medium">Field</th>
              <th className="py-2 pr-3 sm:pr-4 font-medium">Operator target</th>
              <th className="py-2 pr-3 sm:pr-4 font-medium">Certificate</th>
              <th className="py-2 font-medium">Result</th>
            </tr>
          </thead>
          <tbody>
            {compared.map((row) => (
              <tr key={row.name} className="border-b border-border align-top">
                <th scope="row" className="py-2 pr-3 sm:pr-4 font-normal text-foreground-muted sm:whitespace-nowrap">
                  {row.name}
                </th>
                <td className="py-2 pr-3 sm:pr-4">
                  <TechnicalValue>{row.requested}</TechnicalValue>
                </td>
                <td className="py-2 pr-3 sm:pr-4">
                  <ExtractedValue field={row.extracted} />
                </td>
                <td className={`py-2 font-medium ${COMPARISON[row.result].tone}`}>
                  {COMPARISON[row.result].label}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-foreground-muted">
        A value is accepted only when two independent model reads of the
        document agree. The result is decided by fixed rules, not by a model.
      </p>

      <h3 className="mt-6 type-label text-foreground-muted">
        Also read from the certificate (not used for the result)
      </h3>
      <dl className="mt-2 grid grid-cols-[10rem_1fr] gap-x-4 gap-y-1.5 type-compact">
        {other.map(({ name, field }) => (
          <div key={name} className="contents">
            <dt className="text-foreground-muted">{name}</dt>
            <dd>
              <ExtractedValue field={field} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ShipmentIdField({ shipmentId }: { shipmentId: string }) {
  return <input type="hidden" name="shipmentId" value={shipmentId} />;
}

function UploadForm({ shipmentId, label }: { shipmentId: string; label: string }) {
  return (
    <ActionForm
      action={submitCertificateAction}
      submitLabel="Upload and verify"
      pendingLabel="Reading the certificate…"
    >
      <ShipmentIdField shipmentId={shipmentId} />
      <Label>
        {label}
        <input
          type="file"
          name="certificate"
          accept="application/pdf"
          required
          className="rounded-input text-sm font-normal text-foreground outline-none file:mr-3 file:h-10 file:cursor-pointer file:rounded-full file:border file:border-solid file:border-border-strong file:bg-surface file:px-4 file:text-sm file:font-medium file:text-foreground hover:file:bg-surface-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
        />
      </Label>
      <p className="text-xs text-foreground-muted">PDF, at most 4 MB.</p>
    </ActionForm>
  );
}

function CorrectionRequest({
  request,
}: {
  request: NonNullable<ShipmentDetail["correctionRequest"]>;
}) {
  return (
    <div>
      <p className="inline-block rounded-input bg-status-review px-2.5 py-1 type-label text-status-review-foreground">
        Simulated delivery: no message is sent to the supplier
      </p>
      <pre className="mt-3 rounded-input border border-border bg-surface-muted p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
        {request.body}
      </pre>
      {request.confirmed_at && (
        <p className="mt-2 text-xs text-foreground-muted">
          Confirmed {formatTimestamp(request.confirmed_at)}.
        </p>
      )}
    </div>
  );
}

function ReleaseControls({
  shipmentId,
  role,
  needsReason,
}: {
  shipmentId: string;
  role: ActorRole;
  needsReason: boolean;
}) {
  if (role !== "approver") {
    return (
      <p className="type-compact text-foreground-muted">
        Only an approver can release this shipment.
      </p>
    );
  }
  return (
    <ActionForm
      action={releaseShipmentAction}
      submitLabel={needsReason ? "Release with override" : "Approve release"}
      pendingLabel="Releasing…"
    >
      <ShipmentIdField shipmentId={shipmentId} />
      {needsReason && (
        <Label>
          Reason for releasing without automatic verification
          <Textarea name="reason" required rows={3} />
        </Label>
      )}
    </ActionForm>
  );
}

export function NextStep({
  detail,
  role,
}: {
  detail: ShipmentDetail;
  role: ActorRole;
}) {
  const { shipment, correctionRequest } = detail;
  const { id, state } = shipment;

  return (
    <section aria-labelledby="next-step" className="flex flex-col gap-4">
      <h2 id="next-step" className="type-section">
        Next step
      </h2>

      {state === "AWAITING_CERTIFICATE" && (
        <UploadForm shipmentId={id} label="Certificate of Analysis" />
      )}

      {state === "BLOCKED" && correctionRequest && (
        <>
          <p className="type-compact text-foreground-muted">
            This shipment is blocked. Review the correction request below and
            confirm it to ask for the right certificate.
          </p>
          <CorrectionRequest request={correctionRequest} />
          <ActionForm
            action={confirmCorrectionRequestAction}
            submitLabel="Confirm correction request"
            pendingLabel="Confirming…"
          >
            <ShipmentIdField shipmentId={id} />
          </ActionForm>
        </>
      )}

      {state === "CORRECTION_REQUESTED" && (
        <>
          {correctionRequest && <CorrectionRequest request={correctionRequest} />}
          <UploadForm shipmentId={id} label="Replacement certificate" />
        </>
      )}

      {state === "MANUAL_REVIEW" && (
        <>
          <p className="type-compact text-foreground-muted">
            Upload a clearer certificate, or have an approver release the
            shipment with a written reason.
          </p>
          <UploadForm shipmentId={id} label="Another certificate" />
          <ReleaseControls shipmentId={id} role={role} needsReason />
        </>
      )}

      {state === "ELIGIBLE" && (
        <ReleaseControls shipmentId={id} role={role} needsReason={false} />
      )}

      {state === "RELEASED" && shipment.released_at && (
        <div className="type-compact">
          <p>
            Released by {shipment.releasedByName} on{" "}
            <TechnicalValue className="text-xs">
              {formatTimestamp(shipment.released_at)}
            </TechnicalValue>
            .
          </p>
          {shipment.release_reason && (
            <p className="mt-1 text-foreground-muted">
              Reason: {shipment.release_reason}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

const EVENT_LABELS: Record<string, string> = {
  SHIPMENT_CREATED: "Shipment created",
  CERTIFICATE_UPLOADED: "Certificate uploaded",
  VERIFICATION_COMPLETED: "Verification completed",
  EXTRACTION_FAILED: "Certificate could not be read",
  CORRECTION_REQUEST_CONFIRMED: "Correction request confirmed (simulated delivery)",
  SHIPMENT_RELEASED: "Shipment released",
};

function eventNote(event: ShipmentDetail["events"][number]): string {
  const payload = event.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return "";
  const note = payload.verdict ?? payload.filename ?? payload.reason;
  return typeof note === "string" ? note : "";
}

export function AuditTrail({ events }: { events: ShipmentDetail["events"] }) {
  return (
    <section aria-labelledby="audit-trail">
      <h2 id="audit-trail" className="type-section">
        Audit trail
      </h2>
      <ol className="mt-3 type-compact">
        {events.map((event) => (
          <li
            key={event.id}
            className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 sm:grid-cols-[11rem_1fr_8rem] border-b border-border py-1.5"
          >
            <span className="col-span-2 font-mono text-xs text-foreground-muted tabular-nums sm:col-span-1">
              {formatTimestamp(event.createdAt)}
            </span>
            <span>
              {EVENT_LABELS[event.eventType] ?? event.eventType}
              {eventNote(event) && (
                <span className="ml-2 font-mono text-xs text-foreground-muted">
                  {eventNote(event)}
                </span>
              )}
            </span>
            <span className="text-foreground-muted">{event.actorName}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
