import type { Verdict } from "./policy";

export const WORKFLOW_STATES = [
  "AWAITING_CERTIFICATE",
  "ELIGIBLE",
  "BLOCKED",
  "CORRECTION_REQUESTED",
  "MANUAL_REVIEW",
  "RELEASED",
] as const;

export type WorkflowState = (typeof WORKFLOW_STATES)[number];

export const ACTOR_ROLES = ["operator", "approver"] as const;

export type ActorRole = (typeof ACTOR_ROLES)[number];

export type WorkflowAction =
  | { type: "RUN_COMPLETED"; verdict: Verdict }
  | { type: "CONFIRM_CORRECTION_REQUEST" }
  | { type: "APPROVE_RELEASE" }
  | { type: "OVERRIDE_RELEASE"; reason: string };

export type WorkflowResult =
  | { ok: true; state: WorkflowState }
  | { ok: false; reason: string };

const STATE_AFTER_RUN: Record<Verdict, WorkflowState> = {
  MATCH: "ELIGIBLE",
  MISMATCH: "BLOCKED",
  MANUAL_REVIEW: "MANUAL_REVIEW",
};

const ACCEPTS_CERTIFICATE: readonly WorkflowState[] = [
  "AWAITING_CERTIFICATE",
  "CORRECTION_REQUESTED",
  "MANUAL_REVIEW",
];

const ok = (state: WorkflowState): WorkflowResult => ({ ok: true, state });
const refuse = (reason: string): WorkflowResult => ({ ok: false, reason });

// The only place a shipment's state may change. RELEASED is reachable solely
// through an approver's action; a verification run can never produce it.
export function nextWorkflowState(
  state: WorkflowState,
  action: WorkflowAction,
  actorRole: ActorRole,
): WorkflowResult {
  switch (action.type) {
    case "RUN_COMPLETED":
      return ACCEPTS_CERTIFICATE.includes(state)
        ? ok(STATE_AFTER_RUN[action.verdict])
        : refuse(`A certificate cannot be verified while the shipment is ${state}.`);

    case "CONFIRM_CORRECTION_REQUEST":
      return state === "BLOCKED"
        ? ok("CORRECTION_REQUESTED")
        : refuse("Only a blocked shipment has a correction request to confirm.");

    case "APPROVE_RELEASE":
      if (actorRole !== "approver")
        return refuse("Only an approver may release a shipment.");
      return state === "ELIGIBLE"
        ? ok("RELEASED")
        : refuse("Only a shipment with a matching certificate can be approved.");

    case "OVERRIDE_RELEASE":
      if (actorRole !== "approver")
        return refuse("Only an approver may release a shipment.");
      if (state !== "MANUAL_REVIEW")
        return refuse("Only a shipment in manual review can be released by override.");
      return action.reason.trim() === ""
        ? refuse("An override needs a written reason.")
        : ok("RELEASED");
  }
}
