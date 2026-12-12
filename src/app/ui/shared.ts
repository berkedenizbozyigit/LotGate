// Fixed UTC format so the server render never depends on locale or time zone.
export function formatTimestamp(iso: string): string {
  return `${new Date(iso).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export const inputClass =
  "h-9 w-full rounded-sm border border-neutral-300 bg-white px-2.5 text-sm outline-none focus-visible:border-neutral-900 focus-visible:ring-1 focus-visible:ring-neutral-900";

export const labelClass = "flex flex-col gap-1.5 text-sm text-neutral-600";

export const sectionTitleClass =
  "font-mono text-xs font-medium uppercase tracking-wider text-neutral-500";
