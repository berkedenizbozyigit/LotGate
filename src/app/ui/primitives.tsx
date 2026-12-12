import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const BUTTON_VARIANTS = {
  primary:
    "bg-brand text-brand-foreground hover:bg-brand-hover active:bg-brand-hover",
  secondary:
    "border border-border-strong bg-surface text-foreground hover:bg-surface-hover active:bg-surface-hover",
  ghost: "text-foreground hover:bg-surface-hover active:bg-surface-hover",
  destructive:
    "border border-status-error-foreground/25 bg-status-error text-status-error-foreground hover:border-status-error-foreground/50",
};

const BUTTON_SIZES = {
  compact: "h-8 px-3.5 type-label",
  default: "h-10 px-5 text-sm font-medium",
  cta: "h-12 px-6 text-[15px] font-semibold",
};

type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof BUTTON_VARIANTS;
  size?: keyof typeof BUTTON_SIZES;
  loading?: boolean;
};

export function Button({
  variant = "primary",
  size = "default",
  loading = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-full whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${focusRing} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
    >
      {loading && (
        <LoaderCircle
          aria-hidden
          className="size-4 animate-spin motion-reduce:animate-none"
        />
      )}
      {children}
    </button>
  );
}

// A round, icon-only control. The label names it for assistive technology
// and shows as a tooltip.
export function IconButton({
  label,
  className = "",
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      {...props}
      aria-label={label}
      title={label}
      className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface text-foreground transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50 ${focusRing} ${className}`}
    />
  );
}

const controlClass = `w-full rounded-input border border-border-strong bg-surface px-3 text-sm text-foreground placeholder:text-foreground-muted hover:border-foreground-muted disabled:bg-surface-muted aria-invalid:border-status-error-foreground ${focusRing}`;

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input {...props} className={`h-10 ${controlClass} ${className}`} />;
}

export function Textarea({ className = "", ...props }: ComponentProps<"textarea">) {
  return <textarea {...props} className={`py-2 ${controlClass} ${className}`} />;
}

// Wraps its control, so the text is the control's accessible name.
export function Label({ className = "", ...props }: ComponentProps<"label">) {
  return (
    <label
      {...props}
      className={`flex flex-col gap-1.5 type-label text-foreground ${className}`}
    />
  );
}

// Identifiers and other values that must be read character by character.
export function TechnicalValue({ className = "", ...props }: ComponentProps<"span">) {
  return <span {...props} className={`font-mono tabular-nums ${className}`} />;
}

export function Divider() {
  return <hr className="border-0 border-t border-border" />;
}

// `flush` drops the inner padding for content that runs edge to edge.
export function Panel({
  flush = false,
  className = "",
  ...props
}: ComponentProps<"section"> & { flush?: boolean }) {
  return (
    <section
      {...props}
      className={`min-w-0 rounded-panel border border-border bg-surface ${flush ? "" : "p-6 sm:p-8"} ${className}`}
    />
  );
}

export const linkClass = `rounded-sm text-brand-text underline underline-offset-4 hover:text-brand-foreground ${focusRing}`;
