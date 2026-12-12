import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { draftCorrectionRequest } from "../../domain/correction-request";
import { evaluatePolicy } from "../../domain/policy";
import {
  nextWorkflowState,
  WORKFLOW_STATES,
  type ActorRole,
  type WorkflowAction,
  type WorkflowState,
} from "../../domain/workflow";
import {
  extractCertificate,
  type CertificateExtraction,
} from "../extraction/extract-certificate";
import type { AdminClient } from "../supabase/admin";
import type { Json, TablesUpdate } from "../supabase/database.types";

// The signed-in person, as established by the server. Never taken from input.
export type Actor = { id: string; role: ActorRole };

// A refusal the operator should see as-is (as opposed to a system failure).
export class WorkflowError extends Error {}

const CERTIFICATE_BUCKET = "certificates";
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const PDF_MAGIC = "%PDF-";

const shipmentTargetSchema = z.object({
  productCode: z.string().trim().min(1),
  batch: z.string().trim().min(1),
});

const workflowStateSchema = z.enum(WORKFLOW_STATES);

function must<T>(
  result: { data: T; error: { message: string } | null },
  what: string,
): NonNullable<T> {
  if (result.error || result.data === null || result.data === undefined) {
    throw new Error(
      `${what} failed: ${result.error?.message ?? "no row returned"}`,
    );
  }
  return result.data;
}

async function loadShipment(db: AdminClient, shipmentId: string) {
  const row = must(
    await db.from("shipments").select("*").eq("id", shipmentId).single(),
    "Loading the shipment",
  );
  return { ...row, state: workflowStateSchema.parse(row.state) };
}

type Shipment = Awaited<ReturnType<typeof loadShipment>>;

async function recordEvent(
  db: AdminClient,
  shipmentId: string,
  actor: Actor,
  eventType: string,
  payload: { [key: string]: Json },
): Promise<void> {
  must(
    await db
      .from("audit_events")
      .insert({
        shipment_id: shipmentId,
        actor_id: actor.id,
        event_type: eventType,
        payload,
      })
      .select("id")
      .single(),
    "Recording the audit event",
  );
}

// The single path by which a shipment changes state: the domain decides, and
// the update only lands if the shipment is still in the state it decided on.
async function moveShipment(
  db: AdminClient,
  shipment: Shipment,
  action: WorkflowAction,
  actor: Actor,
  extra: Pick<
    TablesUpdate<"shipments">,
    "released_by" | "released_at" | "release_reason"
  > = {},
): Promise<WorkflowState> {
  const next = nextWorkflowState(shipment.state, action, actor.role);
  if (!next.ok) throw new WorkflowError(next.reason);

  const updated = must(
    await db
      .from("shipments")
      .update({ state: next.state, ...extra })
      .eq("id", shipment.id)
      .eq("state", shipment.state)
      .select("id"),
    "Updating the shipment",
  );
  if (updated.length !== 1) {
    throw new WorkflowError(
      "The shipment changed while this action was running. Reload and try again.",
    );
  }
  return next.state;
}

function assertPdf(bytes: Uint8Array): void {
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_PDF_BYTES) {
    throw new WorkflowError("The certificate must be a PDF of at most 10 MB.");
  }
  const header = Buffer.from(bytes.subarray(0, PDF_MAGIC.length)).toString(
    "latin1",
  );
  if (header !== PDF_MAGIC) {
    throw new WorkflowError("The uploaded file is not a PDF.");
  }
}

export async function createShipment(
  db: AdminClient,
  actor: Actor,
  input: unknown,
) {
  const parsed = shipmentTargetSchema.safeParse(input);
  if (!parsed.success) {
    throw new WorkflowError("Enter both a product code and a batch.");
  }
  const target = parsed.data;
  const shipment = must(
    await db
      .from("shipments")
      .insert({
        target_product_code: target.productCode,
        target_batch: target.batch,
        created_by: actor.id,
      })
      .select("*")
      .single(),
    "Creating the shipment",
  );
  await recordEvent(db, shipment.id, actor, "SHIPMENT_CREATED", { target });
  return shipment;
}

export async function submitCertificate(
  db: AdminClient,
  actor: Actor,
  shipmentId: string,
  file: { name: string; bytes: Uint8Array },
  extract: (pdf: Uint8Array) => Promise<CertificateExtraction> = extractCertificate,
) {
  const shipment = await loadShipment(db, shipmentId);

  // Refuse before storing anything or paying for extraction if this shipment
  // cannot take a certificate right now. The verdict here is a placeholder.
  const allowed = nextWorkflowState(
    shipment.state,
    { type: "RUN_COMPLETED", verdict: "MANUAL_REVIEW" },
    actor.role,
  );
  if (!allowed.ok) throw new WorkflowError(allowed.reason);
  assertPdf(file.bytes);

  const certificateId = randomUUID();
  const storagePath = `${shipment.id}/${certificateId}.pdf`;
  const sha256 = createHash("sha256").update(file.bytes).digest("hex");

  const upload = await db.storage
    .from(CERTIFICATE_BUCKET)
    .upload(storagePath, file.bytes, { contentType: "application/pdf" });
  if (upload.error) {
    throw new Error(`Storing the certificate failed: ${upload.error.message}`);
  }
  must(
    await db
      .from("certificates")
      .insert({
        id: certificateId,
        shipment_id: shipment.id,
        storage_path: storagePath,
        original_filename: file.name,
        sha256,
        uploaded_by: actor.id,
      })
      .select("id")
      .single(),
    "Recording the certificate",
  );
  await recordEvent(db, shipment.id, actor, "CERTIFICATE_UPLOADED", {
    certificateId,
    sha256,
    filename: file.name,
  });

  let extraction: CertificateExtraction;
  try {
    extraction = await extract(file.bytes);
  } catch (error) {
    await recordEvent(db, shipment.id, actor, "EXTRACTION_FAILED", {
      certificateId,
      message: error instanceof Error ? error.message : "Unknown error",
    });
    throw error;
  }

  const target = {
    productCode: shipment.target_product_code,
    batch: shipment.target_batch,
  };
  const policy = evaluatePolicy(target, extraction.fields);

  const run = must(
    await db
      .from("verification_runs")
      .insert({
        shipment_id: shipment.id,
        certificate_id: certificateId,
        reads: extraction.reads,
        fields: extraction.fields,
        product_code_comparison: policy.productCode,
        batch_comparison: policy.batch,
        verdict: policy.verdict,
        created_by: actor.id,
      })
      .select("id")
      .single(),
    "Recording the verification run",
  );

  const state = await moveShipment(
    db,
    shipment,
    { type: "RUN_COMPLETED", verdict: policy.verdict },
    actor,
  );

  if (policy.verdict === "MISMATCH") {
    must(
      await db
        .from("correction_requests")
        .insert({
          shipment_id: shipment.id,
          verification_run_id: run.id,
          body: draftCorrectionRequest(target, policy, extraction.fields),
        })
        .select("id")
        .single(),
      "Drafting the correction request",
    );
  }

  await recordEvent(db, shipment.id, actor, "VERIFICATION_COMPLETED", {
    runId: run.id,
    certificateId,
    verdict: policy.verdict,
    productCode: policy.productCode,
    batch: policy.batch,
  });

  return { runId: run.id, state, policy, fields: extraction.fields };
}

export async function confirmCorrectionRequest(
  db: AdminClient,
  actor: Actor,
  shipmentId: string,
): Promise<WorkflowState> {
  const shipment = await loadShipment(db, shipmentId);
  const state = await moveShipment(
    db,
    shipment,
    { type: "CONFIRM_CORRECTION_REQUEST" },
    actor,
  );
  const confirmed = must(
    await db
      .from("correction_requests")
      .update({
        status: "CONFIRMED",
        confirmed_by: actor.id,
        confirmed_at: new Date().toISOString(),
      })
      .eq("shipment_id", shipment.id)
      .eq("status", "DRAFT")
      .select("id"),
    "Confirming the correction request",
  );
  await recordEvent(db, shipment.id, actor, "CORRECTION_REQUEST_CONFIRMED", {
    correctionRequestIds: confirmed.map((request) => request.id),
    // No message leaves the system in this build.
    delivery: "SIMULATED",
  });
  return state;
}

export async function releaseShipment(
  db: AdminClient,
  actor: Actor,
  shipmentId: string,
  reason = "",
): Promise<WorkflowState> {
  const shipment = await loadShipment(db, shipmentId);
  const action: WorkflowAction =
    shipment.state === "MANUAL_REVIEW"
      ? { type: "OVERRIDE_RELEASE", reason }
      : { type: "APPROVE_RELEASE" };

  const state = await moveShipment(db, shipment, action, actor, {
    released_by: actor.id,
    released_at: new Date().toISOString(),
    release_reason: action.type === "OVERRIDE_RELEASE" ? reason.trim() : null,
  });
  await recordEvent(db, shipment.id, actor, "SHIPMENT_RELEASED", {
    via: action.type,
    reason: action.type === "OVERRIDE_RELEASE" ? reason.trim() : null,
  });
  return state;
}
