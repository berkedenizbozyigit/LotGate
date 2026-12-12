import {
  CircleCheck,
  Clock,
  OctagonX,
  Send,
  ShieldCheck,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { WorkflowState } from "@/domain/workflow";

const neutral = "border-neutral-300 bg-neutral-50 text-neutral-700";
const good = "border-green-700/30 bg-green-50 text-green-800";
const bad = "border-red-700/30 bg-red-50 text-red-800";
const caution = "border-amber-700/30 bg-amber-50 text-amber-900";

const STATES: Record<
  WorkflowState,
  { label: string; icon: LucideIcon; tone: string }
> = {
  AWAITING_CERTIFICATE: { label: "Awaiting certificate", icon: Clock, tone: neutral },
  ELIGIBLE: { label: "Eligible for release", icon: CircleCheck, tone: good },
  BLOCKED: { label: "Blocked", icon: OctagonX, tone: bad },
  CORRECTION_REQUESTED: { label: "Correction requested", icon: Send, tone: caution },
  MANUAL_REVIEW: { label: "Manual review", icon: TriangleAlert, tone: caution },
  RELEASED: { label: "Released", icon: ShieldCheck, tone: good },
};

export function StateBadge({ state }: { state: WorkflowState }) {
  const { label, icon: Icon, tone } = STATES[state];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tone}`}
    >
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  );
}
