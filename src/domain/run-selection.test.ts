import { describe, expect, it } from "vitest";
import { selectRun } from "./run-selection";

const replacement = { id: "replacement" };
const original = { id: "original" };
const runs = [replacement, original];

describe("selectRun", () => {
  it("has nothing to select before a certificate was verified", () => {
    expect(selectRun([], null)).toBeNull();
  });

  it("shows the newest run by default, with the run it replaced", () => {
    expect(selectRun(runs, null)).toEqual({
      run: replacement,
      isCurrent: true,
      previous: original,
    });
  });

  it("marks an earlier run as not current", () => {
    expect(selectRun(runs, "original")).toEqual({
      run: original,
      isCurrent: false,
      previous: null,
    });
  });

  it("falls back to the current run for an id it does not know", () => {
    expect(selectRun(runs, "deleted")?.run).toBe(replacement);
    expect(selectRun(runs, "deleted")?.isCurrent).toBe(true);
  });
});
