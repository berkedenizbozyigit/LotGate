import { describe, expect, it } from "vitest";
import { nextWorkflowState } from "./workflow";

describe("nextWorkflowState", () => {
  it("blocks the shipment when a run ends in MISMATCH", () => {
    expect(
      nextWorkflowState(
        "AWAITING_CERTIFICATE",
        { type: "RUN_COMPLETED", verdict: "MISMATCH" },
        "operator",
      ),
    ).toEqual({ ok: true, state: "BLOCKED" });
  });

  it("moves a blocked shipment on once the correction request is confirmed", () => {
    expect(
      nextWorkflowState(
        "BLOCKED",
        { type: "CONFIRM_CORRECTION_REQUEST" },
        "operator",
      ),
    ).toEqual({ ok: true, state: "CORRECTION_REQUESTED" });
  });

  it("makes the shipment eligible when the replacement run is a MATCH", () => {
    expect(
      nextWorkflowState(
        "CORRECTION_REQUESTED",
        { type: "RUN_COMPLETED", verdict: "MATCH" },
        "operator",
      ),
    ).toEqual({ ok: true, state: "ELIGIBLE" });
  });

  it("sends an unverifiable run to manual review, and accepts another certificate from there", () => {
    expect(
      nextWorkflowState(
        "AWAITING_CERTIFICATE",
        { type: "RUN_COMPLETED", verdict: "MANUAL_REVIEW" },
        "operator",
      ),
    ).toEqual({ ok: true, state: "MANUAL_REVIEW" });
    expect(
      nextWorkflowState(
        "MANUAL_REVIEW",
        { type: "RUN_COMPLETED", verdict: "MATCH" },
        "operator",
      ),
    ).toEqual({ ok: true, state: "ELIGIBLE" });
  });

  it("lets only an approver release an eligible shipment", () => {
    expect(
      nextWorkflowState("ELIGIBLE", { type: "APPROVE_RELEASE" }, "approver"),
    ).toEqual({ ok: true, state: "RELEASED" });
    expect(
      nextWorkflowState("ELIGIBLE", { type: "APPROVE_RELEASE" }, "operator").ok,
    ).toBe(false);
  });

  it("never releases a blocked shipment, even for an approver with a reason", () => {
    for (const state of ["BLOCKED", "CORRECTION_REQUESTED"] as const) {
      expect(
        nextWorkflowState(state, { type: "APPROVE_RELEASE" }, "approver").ok,
      ).toBe(false);
      expect(
        nextWorkflowState(
          state,
          { type: "OVERRIDE_RELEASE", reason: "urgent order" },
          "approver",
        ).ok,
      ).toBe(false);
    }
  });

  it("lets an approver release from manual review only with a reason", () => {
    expect(
      nextWorkflowState(
        "MANUAL_REVIEW",
        { type: "OVERRIDE_RELEASE", reason: "Checked against paper original" },
        "approver",
      ),
    ).toEqual({ ok: true, state: "RELEASED" });
    expect(
      nextWorkflowState(
        "MANUAL_REVIEW",
        { type: "OVERRIDE_RELEASE", reason: "   " },
        "approver",
      ).ok,
    ).toBe(false);
    expect(
      nextWorkflowState(
        "MANUAL_REVIEW",
        { type: "OVERRIDE_RELEASE", reason: "Checked" },
        "operator",
      ).ok,
    ).toBe(false);
  });

  it("does not accept plain approval for a shipment in manual review", () => {
    expect(
      nextWorkflowState("MANUAL_REVIEW", { type: "APPROVE_RELEASE" }, "approver")
        .ok,
    ).toBe(false);
  });

  it("changes nothing once the shipment is released", () => {
    expect(
      nextWorkflowState(
        "RELEASED",
        { type: "RUN_COMPLETED", verdict: "MISMATCH" },
        "approver",
      ).ok,
    ).toBe(false);
  });
});
