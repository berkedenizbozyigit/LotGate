import { normalizeIdentifier } from "./identifiers";

// One model read of one field; null when the model did not find it.
export type FieldRead = string | null;

export type ReconciledField =
  | { status: "accepted"; value: string }
  | { status: "unverified"; reason: "missing" | "disagreement" };

// A field counts as evidence only when two independent reads agree.
export function reconcileReads(
  readA: FieldRead,
  readB: FieldRead,
): ReconciledField {
  const a = readA === null ? "" : normalizeIdentifier(readA);
  const b = readB === null ? "" : normalizeIdentifier(readB);
  if (a === "" || b === "") return { status: "unverified", reason: "missing" };
  if (a !== b) return { status: "unverified", reason: "disagreement" };
  return { status: "accepted", value: a };
}
