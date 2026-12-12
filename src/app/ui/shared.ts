// Fixed UTC format so the server render never depends on locale or time zone.
export function formatTimestamp(iso: string): string {
  return `${new Date(iso).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}
