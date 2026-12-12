import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { locateEvidence, type PageText } from "../../../domain/evidence-location";
import { toTextRuns } from "./pdf-text";

// The two authentic certificates. Both are scans whose embedded text was
// produced by OCR, so they show what the locator does with real documents.
async function readFixture(name: string): Promise<PageText[]> {
  const data = new Uint8Array(await readFile(`tests/fixtures/${name}`));
  const task = getDocument({ data, verbosity: 0 });
  const pdf = await task.promise;
  const pages: PageText[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const { items } = await page.getTextContent();
    pages.push({
      pageNumber,
      runs: toTextRuns(
        items.flatMap((item) => ("str" in item ? [item] : [])),
        page.getViewport({ scale: 1 }),
      ),
    });
  }
  await task.destroy();
  return pages;
}

type Location = ReturnType<typeof locateEvidence>;

function boxOf(location: Location) {
  if (location.level === "PAGE_ONLY") throw new Error("no box was established");
  return location.box;
}

function expectSmallBoxInsidePage(location: Location) {
  const { left, top, width, height } = boxOf(location);
  expect(left).toBeGreaterThan(0);
  expect(top).toBeGreaterThan(0);
  expect(left + width).toBeLessThan(1);
  expect(top + height).toBeLessThan(1);
  // A single short value or label: not a line or a paragraph.
  expect(width).toBeLessThan(0.25);
  expect(height).toBeLessThan(0.03);
}

const middle = (location: Location) => boxOf(location).top + boxOf(location).height / 2;

const ORIGINAL = "duchefa-c1006-6562.pdf";
const REPLACEMENT = "duchefa-c1006-6923.pdf";

describe("evidence in the real certificates", () => {
  it("locates values the text layer reads correctly", async () => {
    const original = await readFixture(ORIGINAL);
    const replacement = await readFixture(REPLACEMENT);
    for (const location of [
      locateEvidence(replacement, "batch", "019176"),
      // Split in two by the text layer.
      locateEvidence(original, "productCode", "C1006"),
    ]) {
      expect(location.level).toBe("EXACT_VALUE");
      expectSmallBoxInsidePage(location);
    }
  });

  it("falls back to the field label when the value is misread", async () => {
    const original = await readFixture(ORIGINAL);
    const replacement = await readFixture(REPLACEMENT);
    for (const location of [
      locateEvidence(replacement, "productCode", "C1006"),
      locateEvidence(replacement, "expirationDate", "31-03-2028"),
      locateEvidence(original, "expirationDate", "28-02-2027"),
    ]) {
      expect(location.level).toBe("FIELD_REGION");
      expectSmallBoxInsidePage(location);
    }
  });

  it("locates the batch label despite OCR damage to the label and value", async () => {
    // The page shows 018381 next to "Batch number"; the text layer reads
    // "0183 8l" next to "Batch numb\u20acr".
    const original = await readFixture(ORIGINAL);
    const location = locateEvidence(original, "batch", "018381");
    expect(location).toMatchObject({ level: "FIELD_REGION", page: 1 });
    expectSmallBoxInsidePage(location);
    const product = locateEvidence(original, "productCode", "C1006");
    expect(boxOf(location).left).toBeLessThan(boxOf(product).left);
  });

  it("never places a batch from the other certificate on its value", async () => {
    const original = await readFixture(ORIGINAL);
    const replacement = await readFixture(REPLACEMENT);
    expect(locateEvidence(original, "batch", "019176").level).not.toBe("EXACT_VALUE");
    expect(locateEvidence(replacement, "batch", "018381").level).not.toBe("EXACT_VALUE");
  });

  it("finds each label on the line of the value it belongs to", async () => {
    // Where the value is located exactly, a value that cannot be found must
    // lead to a label on that same line. The two searches are independent.
    const cases = [
      [REPLACEMENT, "batch", "019176"],
      [ORIGINAL, "productCode", "C1006"],
      [ORIGINAL, "analysisDate", "XX-02-2024"],
    ] as const;
    for (const [fixture, field, value] of cases) {
      const pages = await readFixture(fixture);
      const exact = locateEvidence(pages, field, value);
      const label = locateEvidence(pages, field, "not printed anywhere");
      expect(exact.level).toBe("EXACT_VALUE");
      expect(label.level).toBe("FIELD_REGION");
      expect(Math.abs(middle(exact) - middle(label))).toBeLessThan(boxOf(exact).height / 2);
      expect(boxOf(label).left).toBeLessThan(boxOf(exact).left);
    }
  });
});
