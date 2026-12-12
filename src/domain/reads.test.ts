import { describe, expect, it } from "vitest";
import { reconcileReads } from "./reads";

describe("reconcileReads", () => {
  it("accepts a value both reads agree on", () => {
    expect(reconcileReads("018381", "018381")).toEqual({
      status: "accepted",
      value: "018381",
    });
  });

  it("treats case and surrounding whitespace as agreement", () => {
    expect(reconcileReads("c1006 ", "C1006")).toEqual({
      status: "accepted",
      value: "C1006",
    });
  });

  it("rejects reads that disagree, including a lost leading zero", () => {
    expect(reconcileReads("018381", "18381")).toEqual({
      status: "unverified",
      reason: "disagreement",
    });
    expect(reconcileReads("018381", "0183 81")).toEqual({
      status: "unverified",
      reason: "disagreement",
    });
  });

  it("rejects a field either read left out or left blank", () => {
    expect(reconcileReads("018381", null)).toEqual({
      status: "unverified",
      reason: "missing",
    });
    expect(reconcileReads("  ", "018381")).toEqual({
      status: "unverified",
      reason: "missing",
    });
  });
});
