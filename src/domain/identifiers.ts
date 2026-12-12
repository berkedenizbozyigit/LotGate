// Deliberately strict: only surrounding whitespace and letter case are ignored,
// so "018381" never equals "18381" or "0183 81".
export function normalizeIdentifier(raw: string): string {
  return raw.trim().toUpperCase();
}
