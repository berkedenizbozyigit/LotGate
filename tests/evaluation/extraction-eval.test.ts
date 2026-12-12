import { mkdir, writeFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { locateEvidence } from "../../src/domain/evidence-location";
import { normalizeIdentifier } from "../../src/domain/identifiers";
import { evaluatePolicy, type Verdict } from "../../src/domain/policy";
import type { ReconciledField } from "../../src/domain/reads";
import type { ModelUsage } from "../../src/server/extraction/extract-certificate";
import { CERTIFICATE_FIXTURES, type CertificateFixture } from "../fixtures/manifest";
import { availableFixtures, readFixtureBytes, readFixturePages } from "../support/fixture-files";

vi.mock("server-only", () => ({}));

// Runs the real extraction on the authentic certificates and writes a report.
// Paid: only through `pnpm eval:extraction`. EVAL_ONLY narrows the run to
// fixtures whose id contains the given text.

// US dollars per million tokens (input, output), from OpenAI's price list on
// 2026-12-12. A model missing here cannot be costed, so the run refuses it.
const PRICES: Record<string, { input: number; output: number }> = {
  "gpt-6.1-terra": { input: 1, output: 5 },
  "gpt-6.2-sol": { input: 2, output: 10 },
};
const CEILING_USD = Number(process.env.EVAL_CEILING_USD ?? 3);
// Assumed cost of a document before any has been measured.
const FIRST_DOCUMENT_RESERVE_USD = 0.3;

function costOf(usage: ModelUsage): number {
  if (!usage) throw new Error("The API reported no usage, so spend cannot be tracked.");
  const price = PRICES[usage.model];
  return (usage.inputTokens * price.input + usage.outputTokens * price.output) / 1_000_000;
}

const shown = (field: ReconciledField) =>
  field.status === "accepted" ? field.value : `(${field.reason})`;
const matches = (field: ReconciledField, expected: string) =>
  field.status === "accepted" && field.value === normalizeIdentifier(expected);

// The decisions one extraction supports: this certificate against its own
// target, against another lot of the same product, and against another product.
function decisions(fixture: CertificateFixture, fields: { productCode: ReconciledField; batch: ReconciledField }) {
  const others = CERTIFICATE_FIXTURES.filter((entry) => entry.id !== fixture.id);
  const otherLot = others.find((entry) => entry.productCode === fixture.productCode) ?? {
    ...fixture,
    lot: others[0].lot,
  };
  const otherProduct = others.find((entry) => entry.productCode !== fixture.productCode)!;
  const cases: [string, CertificateFixture, Verdict][] = [
    ["correct lot", fixture, "MATCH"],
    ["different lot", otherLot, "MISMATCH"],
    ["different product", otherProduct, "MISMATCH"],
  ];
  return cases.map(([name, target, expected]) => {
    const { verdict } = evaluatePolicy({ productCode: target.productCode, batch: target.lot }, fields);
    return { name, expected, verdict, correct: verdict === expected };
  });
}

describe.skipIf(process.env.EVAL !== "1")("extraction evaluation on the authentic certificates", () => {
  it("reads every available certificate within the spend ceiling", async () => {
    const { extractCertificate } = await import("../../src/server/extraction/extract-certificate");
    for (const name of ["OPENAI_PRIMARY_MODEL", "OPENAI_SECONDARY_MODEL"]) {
      const model = process.env[name] ?? "";
      if (!PRICES[model]) throw new Error(`No price is recorded for ${name}; the ceiling cannot be enforced.`);
    }
    const only = process.env.EVAL_ONLY ?? "";
    const fixtures = availableFixtures().filter((fixture) => fixture.id.includes(only));

    let spent = 0;
    let dearest = FIRST_DOCUMENT_RESERVE_USD / 2;
    const rows = [];
    const failures: { id: string; error: string }[] = [];
    const skipped: string[] = [];
    for (const fixture of fixtures) {
      // Stop while the next document, at twice the dearest seen, still fits.
      if (spent + dearest * 2 > CEILING_USD) {
        skipped.push(fixture.id);
        continue;
      }
      const pdf = await readFixtureBytes(fixture.file);
      const started = performance.now();
      let extraction;
      try {
        extraction = await extractCertificate(pdf);
      } catch (error) {
        failures.push({ id: fixture.id, error: error instanceof Error ? error.message : "unknown error" });
        // A failed call may still have been billed; count the reserve.
        spent += dearest;
        continue;
      }
      const seconds = (performance.now() - started) / 1000;
      const cost = extraction.usage.reduce((sum, usage) => sum + costOf(usage), 0);
      spent += cost;
      dearest = Math.max(dearest, cost);

      const { fields, reads } = extraction;
      const pages = await readFixturePages(fixture.file);
      const located = (field: "productCode" | "batch") =>
        fields[field].status === "accepted"
          ? locateEvidence(pages, field, fields[field].value).level
          : "not accepted";
      const identifiers = `${shown(fields.productCode)} ${shown(fields.batch)}`;
      rows.push({
        id: fixture.id,
        expectedProductCode: fixture.productCode,
        productCode: shown(fields.productCode),
        productCodeCorrect: matches(fields.productCode, fixture.productCode),
        productCodeEvidence: located("productCode"),
        expectedLot: fixture.lot,
        lot: shown(fields.batch),
        lotCorrect: matches(fields.batch, fixture.lot),
        lotEvidence: located("batch"),
        expectedExpiration: fixture.expirationDate,
        expirationReads: reads.map((read) => read.expirationDate),
        // A model that reports a date where the page prints none, or the
        // retest date, has confused the two.
        expirationCorrect: reads.every(
          (read) => (read.expirationDate ?? null) === fixture.expirationDate,
        ),
        certificateNumberConfused:
          fixture.certificateNumber !== null &&
          identifiers.toUpperCase().includes(fixture.certificateNumber.toUpperCase()),
        decisions: decisions(fixture, fields),
        seconds: Number(seconds.toFixed(1)),
        costUsd: Number(cost.toFixed(4)),
        usage: extraction.usage,
      });
    }

    const allDecisions = rows.flatMap((row) => row.decisions);
    const summary = {
      date: new Date().toISOString(),
      models: [process.env.OPENAI_PRIMARY_MODEL, process.env.OPENAI_SECONDARY_MODEL],
      documents: fixtures.length,
      read: rows.length,
      skippedForBudget: skipped,
      decisionsCorrect: allDecisions.filter((decision) => decision.correct).length,
      decisionsTotal: allDecisions.length,
      spentUsd: Number(spent.toFixed(4)),
      ceilingUsd: CEILING_USD,
    };
    await mkdir("test-results", { recursive: true });
    const label = process.env.EVAL_LABEL ?? "latest";
    await writeFile(
      `test-results/extraction-eval-${label}.json`,
      JSON.stringify({ summary, rows, failures }, null, 2),
    );
    console.log(JSON.stringify({ summary, rows, failures }, null, 2));
    expect(spent).toBeLessThanOrEqual(CEILING_USD);
  }, 900_000);
});
