import "server-only";
import { z } from "zod";
import { certificateReadSchema } from "../../domain/certificate";
import { WORKFLOW_STATES } from "../../domain/workflow";
import { createAdminClient } from "../supabase/admin";
import { createSessionClient } from "../supabase/session";

// Reads run as the signed-in person, so row-level security decides what they
// may see. Stored JSON is parsed again here rather than trusted.

const workflowStateSchema = z.enum(WORKFLOW_STATES);
const comparisonSchema = z.enum(["equal", "differs", "unverified"]);
const verdictSchema = z.enum(["MATCH", "MISMATCH", "MANUAL_REVIEW"]);
const reconciledFieldSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("accepted"), value: z.string() }),
  z.object({
    status: z.literal("unverified"),
    reason: z.enum(["missing", "disagreement"]),
  }),
]);
const reconciledCertificateSchema = z.record(
  certificateReadSchema.keyof(),
  reconciledFieldSchema,
);

const SIGNED_URL_SECONDS = 300;

function rows<T>(
  result: { data: T[] | null; error: { message: string } | null },
  what: string,
): T[] {
  if (result.error || !result.data) {
    throw new Error(`Loading ${what} failed: ${result.error?.message ?? "no data"}`);
  }
  return result.data;
}

export async function listShipments() {
  const db = await createSessionClient();
  const shipments = rows(
    await db
      .from("shipments")
      .select("id, target_product_code, target_batch, state, created_at")
      .order("created_at", { ascending: false }),
    "shipments",
  );
  return shipments.map((shipment) => ({
    ...shipment,
    state: workflowStateSchema.parse(shipment.state),
  }));
}

export async function getShipmentDetail(shipmentId: string) {
  const db = await createSessionClient();
  const forShipment = <Q extends { eq: (column: "shipment_id", value: string) => Q }>(
    query: Q,
  ) => query.eq("shipment_id", shipmentId);

  const [shipmentResult, runRows, certificateRows, requestRows, eventRows, profileRows] =
    await Promise.all([
      db.from("shipments").select("*").eq("id", shipmentId).maybeSingle(),
      forShipment(db.from("verification_runs").select("*")).order("created_at", {
        ascending: false,
      }),
      forShipment(db.from("certificates").select("*")),
      forShipment(db.from("correction_requests").select("*")).order("created_at", {
        ascending: false,
      }),
      forShipment(db.from("audit_events").select("*")).order("id"),
      db.from("profiles").select("id, display_name"),
    ]);
  if (shipmentResult.error) {
    throw new Error(`Loading the shipment failed: ${shipmentResult.error.message}`);
  }
  if (!shipmentResult.data) return null;

  const certificates = new Map(
    rows(certificateRows, "certificates").map((certificate) => [certificate.id, certificate]),
  );
  const actorNames = new Map(
    rows(profileRows, "profiles").map((profile) => [profile.id, profile.display_name]),
  );
  const nameOf = (actorId: string | null) =>
    (actorId && actorNames.get(actorId)) || "Unknown";

  const storedRuns = rows(runRows, "verification runs");

  // The bucket is private with no policies, so only the server can mint
  // short-lived links, and only after the reads above passed row-level
  // security. Every certificate of the shipment gets one, so earlier
  // certificates can be reviewed too.
  const paths = [
    ...new Set(
      storedRuns.flatMap((run) => certificates.get(run.certificate_id)?.storage_path ?? []),
    ),
  ];
  const signed =
    paths.length > 0
      ? await createAdminClient()
          .storage.from("certificates")
          .createSignedUrls(paths, SIGNED_URL_SECONDS)
      : null;
  const urlOfPath = new Map(
    (signed?.data ?? []).flatMap(({ path, signedUrl, error }) =>
      path && signedUrl && !error ? [[path, signedUrl] as const] : [],
    ),
  );

  const runs = storedRuns.map((run) => ({
    id: run.id,
    createdAt: run.created_at,
    verdict: verdictSchema.parse(run.verdict),
    productCode: comparisonSchema.parse(run.product_code_comparison),
    batch: comparisonSchema.parse(run.batch_comparison),
    fields: reconciledCertificateSchema.parse(run.fields),
    certificate: certificates.get(run.certificate_id) ?? null,
    certificateUrl:
      urlOfPath.get(certificates.get(run.certificate_id)?.storage_path ?? "") ?? null,
  }));

  const shipment = shipmentResult.data;
  return {
    shipment: {
      ...shipment,
      state: workflowStateSchema.parse(shipment.state),
      releasedByName: shipment.released_by ? nameOf(shipment.released_by) : null,
    },
    runs,
    correctionRequest: rows(requestRows, "correction requests")[0] ?? null,
    events: rows(eventRows, "audit events").map((event) => ({
      id: event.id,
      createdAt: event.created_at,
      eventType: event.event_type,
      actorName: nameOf(event.actor_id),
      payload: event.payload,
    })),
  };
}

export type ShipmentDetail = NonNullable<Awaited<ReturnType<typeof getShipmentDetail>>>;
