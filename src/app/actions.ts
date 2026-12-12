"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentActor } from "@/server/auth/current-actor";
import {
  confirmCorrectionRequest,
  createShipment,
  releaseShipment,
  submitCertificate,
  WorkflowError,
  type Actor,
} from "@/server/shipments/shipment-service";
import { createAdminClient, type AdminClient } from "@/server/supabase/admin";

export type ActionState = { message: string };

// Kept under the 4.5 MB request limit of the hosting platform.
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

// Every action runs as the signed-in person, never as someone named in the
// form. Refusals from the workflow are shown as they are; anything else is
// logged without document contents and reported in general terms.
async function runAs(
  work: (db: AdminClient, actor: Actor) => Promise<void>,
): Promise<ActionState> {
  const actor = await getCurrentActor();
  if (!actor) return { message: "Your session has ended. Sign in again." };
  try {
    await work(createAdminClient(), actor);
  } catch (error) {
    if (error instanceof WorkflowError) return { message: error.message };
    console.error(
      "Shipment action failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return {
      message: "Something went wrong. Reload the page to see the current state.",
    };
  }
  refresh();
  return { message: "" };
}

function shipmentIdFrom(formData: FormData): string {
  const id = z.uuid().safeParse(formData.get("shipmentId"));
  if (!id.success) throw new WorkflowError("This shipment could not be found.");
  return id.data;
}

export async function createShipmentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let shipmentId = "";
  const result = await runAs(async (db, actor) => {
    const shipment = await createShipment(db, actor, {
      productCode: formData.get("productCode"),
      batch: formData.get("batch"),
    });
    shipmentId = shipment.id;
  });
  if (result.message) return result;
  redirect(`/shipments/${shipmentId}`);
}

export async function submitCertificateAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAs(async (db, actor) => {
    const file = formData.get("certificate");
    if (!(file instanceof File) || file.size === 0) {
      throw new WorkflowError("Choose a certificate PDF to upload.");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new WorkflowError("The certificate must be a PDF of at most 4 MB.");
    }
    await submitCertificate(db, actor, shipmentIdFrom(formData), {
      name: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    });
  });
}

export async function confirmCorrectionRequestAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAs(async (db, actor) => {
    await confirmCorrectionRequest(db, actor, shipmentIdFrom(formData));
  });
}

export async function releaseShipmentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAs(async (db, actor) => {
    const reason = formData.get("reason");
    await releaseShipment(
      db,
      actor,
      shipmentIdFrom(formData),
      typeof reason === "string" ? reason : "",
    );
  });
}
