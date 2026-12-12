// Finds where an extracted value sits in a document's embedded text, so the
// viewer can point the reviewer at it. This is a reading aid only: it never
// feeds the policy, which compares the extracted values themselves.

// A box in page fractions: 0..1 from the top-left corner of the page.
export type Box = { left: number; top: number; width: number; height: number };

// One piece of embedded text and where it is printed.
export type TextRun = Box & { text: string };

export type PageText = { pageNumber: number; runs: TextRun[] };

// How precisely a value can be pointed at, from most to least certain.
export type EvidenceLocation =
  // The value is printed exactly once in the embedded text: the box is on it.
  | { level: "EXACT_VALUE"; page: number; box: Box }
  // The value was not found once, but the field's label was: the box is on
  // the label, and the value beside it has to be confirmed by eye.
  | { level: "FIELD_REGION"; page: number; box: Box }
  // Neither was established. `page` is known only when the value is printed
  // somewhere (`valuePages`, more than once) or the document has one page.
  | { level: "PAGE_ONLY"; page: number | null; valuePages: number[] };

export type EvidenceField =
  | "productCode"
  | "batch"
  | "supplierName"
  | "productName"
  | "analysisDate"
  | "expirationDate";

// Labels a certificate commonly prints next to each field.
const FIELD_LABELS: Record<EvidenceField, string[]> = {
  productCode: [
    "Product number",
    "Product code",
    "Product no",
    "Catalogue number",
    "Catalog number",
    "Article number",
    "Item number",
  ],
  batch: ["Batch number", "Batch no", "Batch", "Lot number", "Lot no", "Lot"],
  supplierName: ["Supplier"],
  productName: ["Product name", "Product"],
  analysisDate: ["Date of analysis", "Analysis date"],
  expirationDate: ["Date of expiration", "Expiration date", "Date of expiry", "Expiry date"],
};

const SHORTEST_LOCATABLE = 3;
const LINE_BREAK = "\n";

// Only letter case and spacing are forgiven: embedded text often splits a
// value into several runs. Look-alike characters are never swapped (a scan
// that reads "l" for "1" stays unlocated), because that would be guessing.
function fold(text: string): string {
  return text.toUpperCase().replace(/\s+/g, " ");
}

function escapeForPattern(character: string): string {
  return character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function spaced(text: string): string {
  return [...fold(text).replace(/ /g, "")].map(escapeForPattern).join(" ?");
}

// The value as a whole token, allowing one space between its characters.
function valuePattern(value: string): RegExp | null {
  if (fold(value).replace(/ /g, "").length < SHORTEST_LOCATABLE) return null;
  return new RegExp(`(?<![A-Z0-9])${spaced(value)}(?![A-Z0-9])`, "g");
}

// A label that fills its whole cell, optionally ending in "." or ":". A
// mention inside a sentence is not a field label.
function labelPattern(field: EvidenceField): RegExp {
  const patterns = FIELD_LABELS[field].map(spaced);
  // A leading Batch or Lot can survive OCR damage to the number label.
  // Require an identifier-like suffix to exclude labels such as "Batch size".
  if (field === "batch") {
    patterns.push(/(?:BATCH|LOT)\b[ :.-]*(?:NUM\S{0,3}|ID|#)/.source);
  }
  return new RegExp(`^(?:${patterns.join("|")})\\.? ?:?$`, "gm");
}

// What separates a run from the one before it. Runs on another line, or a
// column apart, must never be read as one value.
function separator(previous: TextRun, run: TextRun, blankBetween: boolean): string {
  const lineHeight = Math.max(previous.height, run.height);
  const previousMiddle = previous.top + previous.height / 2;
  const middle = run.top + run.height / 2;
  if (Math.abs(middle - previousMiddle) > lineHeight / 2) return LINE_BREAK;

  // Page fractions differ per axis, so widths are compared with widths.
  const gap = run.left - (previous.left + previous.width);
  const characterWidth = previous.width / Math.max(previous.text.trim().length, 1);
  if (gap > characterWidth * 3) return LINE_BREAK;
  return blankBetween || gap > characterWidth / 4 ? " " : "";
}

// The page as one folded string, remembering which run each character is from.
function readPage(runs: readonly TextRun[]) {
  let text = "";
  const runOfCharacter: number[] = [];
  let previous: TextRun | null = null;
  let blankBetween = false;

  runs.forEach((run, index) => {
    const folded = fold(run.text).trim();
    if (folded === "") {
      blankBetween = true;
      return;
    }
    if (previous) {
      text += separator(previous, run, blankBetween);
      while (runOfCharacter.length < text.length) runOfCharacter.push(-1);
    }
    text += folded;
    while (runOfCharacter.length < text.length) runOfCharacter.push(index);
    previous = run;
    blankBetween = false;
  });
  return { text, runOfCharacter };
}

function surround(runs: readonly TextRun[]): Box {
  const left = Math.min(...runs.map((run) => run.left));
  const top = Math.min(...runs.map((run) => run.top));
  const right = Math.max(...runs.map((run) => run.left + run.width));
  const bottom = Math.max(...runs.map((run) => run.top + run.height));
  return { left, top, width: right - left, height: bottom - top };
}

type Occurrence = { page: number; runs: TextRun[] };

function occurrences(pages: readonly PageText[], pattern: RegExp): Occurrence[] {
  const found: Occurrence[] = [];
  for (const { pageNumber, runs } of pages) {
    const { text, runOfCharacter } = readPage(runs);
    for (const match of text.matchAll(pattern)) {
      const covered = runOfCharacter
        .slice(match.index, match.index + match[0].length)
        .filter((index) => index >= 0);
      found.push({
        page: pageNumber,
        runs: [...new Set(covered)].map((index) => runs[index]),
      });
    }
  }
  return found;
}

// A field label has its value beside it: some text further right on its line.
function hasTextBeside(label: Box, runs: readonly TextRun[]): boolean {
  const right = label.left + label.width;
  return runs.some((run) => {
    const middle = run.top + run.height / 2;
    return (
      run.text.trim() !== "" &&
      run.left >= right &&
      middle > label.top &&
      middle < label.top + label.height
    );
  });
}

function locateLabel(
  pages: readonly PageText[],
  field: EvidenceField,
): { page: number; box: Box } | null {
  const labels = occurrences(pages, labelPattern(field))
    .map(({ page, runs }) => ({ page, box: surround(runs) }))
    .filter(({ page, box }) =>
      hasTextBeside(box, pages.find(({ pageNumber }) => pageNumber === page)?.runs ?? []),
    );
  // Two candidate labels: either could be the wrong one.
  return labels.length === 1 ? labels[0] : null;
}

export function locateEvidence(
  pages: readonly PageText[],
  field: EvidenceField,
  value: string,
): EvidenceLocation {
  const pattern = valuePattern(value);
  const values = pattern ? occurrences(pages, pattern) : [];
  if (values.length === 1) {
    const [{ page, runs }] = values;
    return { level: "EXACT_VALUE", page, box: surround(runs) };
  }

  const label = locateLabel(pages, field);
  if (label) return { level: "FIELD_REGION", ...label };

  const valuePages = [...new Set(values.map(({ page }) => page))];
  return {
    level: "PAGE_ONLY",
    page: valuePages[0] ?? (pages.length === 1 ? pages[0].pageNumber : null),
    valuePages,
  };
}
