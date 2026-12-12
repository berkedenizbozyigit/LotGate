// The LotGate mark: a gate drawn as two nested arches with one stroke width.
export function BrandMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="2.6"
      aria-hidden
      className={className}
    >
      <path
        d="M3.3 22.5V11.2a8.7 8.7 0 0 1 17.4 0v11.3"
        className="stroke-brand-foreground"
      />
      <path
        d="M9.1 22.5V12a2.9 2.9 0 0 1 5.8 0v10.5"
        className="stroke-brand-text"
      />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="font-serif text-[28px] leading-none font-medium tracking-[-0.045em] text-brand-foreground">
      LotGate
    </span>
  );
}
