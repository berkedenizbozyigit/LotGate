"use client";

import { useState } from "react";
import { evaluatePolicy } from "@/domain/policy";
import { nextWorkflowState, type ActorRole, type WorkflowAction, type WorkflowState } from "@/domain/workflow";
import { Button, Panel, linkClass } from "../ui/primitives";
import { StatusIndicator } from "../ui/status-indicator";
import certificates from "./certificates.json";

// Replay the accepted identifiers from the published evaluation report.
// No user session, server actions, original files or database access.
const target = { productCode: "A955", batch: "2600027" };
const titles: Record<WorkflowState, string> = {
  AWAITING_CERTIFICATE: "Check the first certificate",
  BLOCKED: "The lot does not match",
  CORRECTION_REQUESTED: "The replacement is ready",
  ELIGIBLE: "Both identifiers match",
  RELEASED: "Demo complete",
  MANUAL_REVIEW: "Check the evidence manually",
};

export function Replay() {
  const [state, setState] = useState<WorkflowState>("AWAITING_CERTIFICATE");
  const [role, setRole] = useState<ActorRole>("operator");
  const [history, setHistory] = useState<string[]>([]);
  const replacement = ["CORRECTION_REQUESTED", "ELIGIBLE", "RELEASED"].includes(state);
  const certificate = certificates[replacement ? 1 : 0];
  const waiting = state === "AWAITING_CERTIFICATE" || state === "CORRECTION_REQUESTED";
  const result = evaluatePolicy(target, {
    productCode: { status: "accepted", value: certificate.productCode },
    batch: { status: "accepted", value: certificate.lot },
  });

  function advance(action: WorkflowAction, note: string) {
    const next = nextWorkflowState(state, action, role);
    if (!next.ok) return;
    setState(next.state);
    setHistory([...history, note]);
  }

  function reset() {
    setState("AWAITING_CERTIFICATE");
    setRole("operator");
    setHistory([]);
  }

  return (
    <>
      <div className="my-4 flex items-center justify-between">
        <p className="type-meta">Demo role · {role}</p>
        <Button variant="ghost" onClick={reset}>Start over</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel>
          <p className="type-meta text-foreground-muted">Thermo Fisher Scientific · Page 1</p>
          <h2 className="mt-3 type-decision">{replacement ? "Replacement" : "First"} certificate</h2>
          <table className="my-6 w-full text-left type-compact">
            <thead><tr><th>Field</th><th>Target</th><th>Certificate</th></tr></thead>
            <tbody>
              {(["productCode", "batch"] as const).map(key => (
                <tr key={key} className="border-y border-border">
                  <th className="py-4 font-normal">{key === "batch" ? "Lot" : "Product"}</th>
                  <td className="font-mono">{target[key]}</td>
                  <td className="font-mono">
                    <span className={!waiting && result[key] === "differs" ? "bg-evidence px-1" : ""}>
                      {key === "batch" ? certificate.lot : certificate.productCode}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <a className={linkClass} href={certificate.sourceUrl} target="_blank" rel="noreferrer">Open original PDF ↗</a>
          <p className="mt-3 type-compact text-foreground-muted">Look for Catalogue Number and Lot Number. The certificate number identifies the quality system.</p>
        </Panel>
        <Panel aria-live="polite">
          <StatusIndicator state={state} />
          <h2 className="my-4 type-decision">{titles[state]}</h2>
          {waiting && (
            <>
              <p className="mb-6">{replacement ? "Simulated supplier reply received. Verify the new lot against the same target." : "Compare the operator’s target with the two identifiers read from the PDF."}</p>
              <Button onClick={() => advance({ type: "RUN_COMPLETED", verdict: result.verdict }, "Lot " + certificate.lot + " · " + result.verdict)}>
                {replacement ? "Verify replacement" : "Verify certificate"}
              </Button>
            </>
          )}
          {state === "BLOCKED" && (
            <>
              <p className="type-meta">Correction request · Simulated delivery</p>
              <p className="my-4">Please send the certificate for {target.productCode}, lot {target.batch}. The document supplied covers lot {certificate.lot}.</p>
              <Button onClick={() => advance({ type: "CONFIRM_CORRECTION_REQUEST" }, "Correction requested · simulated")}>Confirm correction request</Button>
            </>
          )}
          {state === "ELIGIBLE" && (role === "operator" ? (
            <>
              <p className="mb-6">The operator cannot release a shipment. Review the evidence as the approver.</p>
              <Button onClick={() => setRole("approver")}>Switch to approver</Button>
            </>
          ) : (
            <>
              <p className="mb-6">Check the replacement lot against the target before approving.</p>
              <Button onClick={() => advance({ type: "APPROVE_RELEASE" }, "Approved by demo approver")}>Approve demo release</Button>
            </>
          ))}
          {state === "RELEASED" && <p>The approver accepted the replacement. No real shipment was released.</p>}
        </Panel>
      </div>
      {history.length > 0 && (
        <section className="mt-7">
          <h2 className="type-section">Demo history</h2>
          <ol className="mt-2 list-inside list-decimal space-y-1 type-compact">
            {history.map(note => <li key={note}>{note}</li>)}
          </ol>
        </section>
      )}
    </>
  );
}
