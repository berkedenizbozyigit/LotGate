import type { WorkflowState } from "@/domain/workflow";

const TONES = {
  neutral: "bg-surface-muted text-foreground-muted",
  verified: "bg-status-verified text-status-verified-foreground",
  blocked: "bg-status-blocked text-status-blocked-foreground",
  review: "bg-status-review text-status-review-foreground",
};

const STATES: Record<WorkflowState, { label: string; tone: keyof typeof TONES }> = {
  AWAITING_CERTIFICATE: { label: "Awaiting certificate", tone: "neutral" },
  ELIGIBLE: { label: "Eligible for release", tone: "verified" },
  BLOCKED: { label: "Blocked", tone: "blocked" },
  CORRECTION_REQUESTED: { label: "Correction requested", tone: "review" },
  MANUAL_REVIEW: { label: "Manual review", tone: "review" },
  RELEASED: { label: "Released", tone: "verified" },
};

export function StatusIndicator({ state }: { state: WorkflowState }) {
  const { label, tone } = STATES[state];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 type-meta whitespace-nowrap ${TONES[tone]}`}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}
