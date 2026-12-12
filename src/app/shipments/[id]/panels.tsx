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
import {
  formatTimestamp,
  inputClass,
  labelClass,
  sectionTitleClass,
} from "../../ui/shared";

type Run = ShipmentDetail["runs"][number];

const COMPARISON: Record<FieldComparison, { label: string; tone: string }> = {
  equal: { label: "Matches", tone: "text-green-800" },
  differs: { label: "Does not match", tone: "text-red-800" },
  unverified: { label: "Could not be verified", tone: "text-amber-900" },
};

const VERDICT: Record<Verdict, string> = {
  MATCH: "The certificate belongs to this shipment.",
  MISMATCH: "The certificate does not belong to this shipment.",
  MANUAL_REVIEW: "The certificate could not be verified automatically.",
};

function ExtractedValue({ field }: { field: ReconciledField }) {
  if (field.status === "accepted") {
    return <span className="font-mono">{field.value}</span>;
  }
  return (
    <span className="text-amber-900">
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
      <h2 id="verification" className={sectionTitleClass}>
        Verification
      </h2>
      <p className="mt-2 text-sm font-medium">{VERDICT[run.verdict]}</p>
      <table className="mt-3 w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-neutral-200 text-xs text-neutral-500">
            <th className="py-2 pr-4 font-medium">Field</th>
            <th className="py-2 pr-4 font-medium">Requested by operator</th>
            <th className="py-2 pr-4 font-medium">Read from certificate</th>
            <th className="py-2 font-medium">Result</th>
          </tr>
        </thead>
        <tbody>
          {compared.map((row) => (
            <tr key={row.name} className="border-b border-neutral-100 align-top">
              <th scope="row" className="py-2 pr-4 font-normal text-neutral-600">
                {row.name}
              </th>
              <td className="py-2 pr-4 font-mono">{row.requested}</td>
              <td className="py-2 pr-4">
                <ExtractedValue field={row.extracted} />
              </td>
              <td className={`py-2 font-medium ${COMPARISON[row.result].tone}`}>
                {COMPARISON[row.result].label}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-neutral-500">
        A value is accepted only when two independent model reads of the
        document agree. The result is decided by fixed rules, not by a model.
      </p>

      <h3 className="mt-6 text-xs font-medium text-neutral-500">
        Also read from the certificate (not used for the result)
      </h3>
      <dl className="mt-2 grid grid-cols-[10rem_1fr] gap-x-4 gap-y-1.5 text-sm">
        {other.map(({ name, field }) => (
          <div key={name} className="contents">
            <dt className="text-neutral-600">{name}</dt>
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
      <label className={labelClass}>
        {label}
        <input
          type="file"
          name="certificate"
          accept="application/pdf"
          required
          className="text-sm text-neutral-900 file:mr-3 file:h-9 file:rounded-sm file:border file:border-neutral-300 file:bg-white file:px-3 file:text-sm"
        />
      </label>
      <p className="text-xs text-neutral-500">PDF, at most 4 MB.</p>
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
      <p className="inline-block rounded-sm border border-amber-700/30 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">
        Simulated delivery: no message is sent to the supplier
      </p>
      <pre className="mt-2 border border-neutral-200 bg-neutral-50 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
        {request.body}
      </pre>
      {request.confirmed_at && (
        <p className="mt-2 text-xs text-neutral-500">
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
      <p className="text-sm text-neutral-600">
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
        <label className={labelClass}>
          Reason for releasing without automatic verification
          <textarea
            name="reason"
            required
            rows={3}
            className={`${inputClass} h-auto py-2`}
          />
        </label>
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
      <h2 id="next-step" className={sectionTitleClass}>
        Next step
      </h2>

      {state === "AWAITING_CERTIFICATE" && (
        <UploadForm shipmentId={id} label="Certificate of Analysis" />
      )}

      {state === "BLOCKED" && correctionRequest && (
        <>
          <p className="text-sm text-neutral-600">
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
          <p className="text-sm text-neutral-600">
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
        <div className="text-sm">
          <p>
            Released by {shipment.releasedByName} on{" "}
            <span className="font-mono text-xs">
              {formatTimestamp(shipment.released_at)}
            </span>
            .
          </p>
          {shipment.release_reason && (
            <p className="mt-1 text-neutral-600">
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
      <h2 id="audit-trail" className={sectionTitleClass}>
        Audit trail
      </h2>
      <ol className="mt-3 text-sm">
        {events.map((event) => (
          <li
            key={event.id}
            className="grid grid-cols-[11rem_1fr_8rem] gap-x-4 border-b border-neutral-100 py-1.5"
          >
            <span className="font-mono text-xs text-neutral-600">
              {formatTimestamp(event.createdAt)}
            </span>
            <span>
              {EVENT_LABELS[event.eventType] ?? event.eventType}
              {eventNote(event) && (
                <span className="ml-2 font-mono text-xs text-neutral-600">
                  {eventNote(event)}
                </span>
              )}
            </span>
            <span className="text-neutral-600">{event.actorName}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
