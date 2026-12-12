import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { locateEvidence, type EvidenceLocation } from "../../src/domain/evidence-location";
import { evaluatePolicy } from "../../src/domain/policy";
import type { ReconciledField } from "../../src/domain/reads";
import {
  availableFixtures,
  readFixtureBytes,
  readFixturePages,
} from "../support/fixture-files";
import { CERTIFICATE_FIXTURES, type CertificateFixture } from "./manifest";

// Regression coverage on the authentic certificates, without any model call.
// Fetched files that are absent are skipped, never replaced.
const present = availableFixtures();
// Documents whose embedded text is the page itself. The Duchefa scans carry
// OCR text and are covered in pdf-text.test.ts.
const bornDigital = present.filter((fixture) => !fixture.committed);

const accepted = (value: string): ReconciledField => ({ status: "accepted", value });
const asRead = (fixture: CertificateFixture) => ({
  productCode: accepted(fixture.productCode),
  batch: accepted(fixture.lot),
});
const fixture = (id: string) => {
  const found = CERTIFICATE_FIXTURES.find((entry) => entry.id === id);
  if (!found) throw new Error(`No fixture ${id}`);
  return found;
};

function lineOf(location: EvidenceLocation) {
  if (location.level === "PAGE_ONLY") throw new Error("no box was established");
  return { page: location.page, middle: location.box.top + location.box.height / 2, ...location.box };
}

describe("fixture manifest", () => {
  it("is not imported by application code", () => {
    // Expected values must never reach prompts or the policy.
    const sources = readdirSync("src", { recursive: true, encoding: "utf8" }).filter(
      (file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file),
    );
    expect(sources.length).toBeGreaterThan(10);
    for (const file of sources) {
      expect(readFileSync(`src/${file}`, "utf8"), file).not.toMatch(/tests\/|fixtures/);
    }
  });

  it("has unique ids, files and checksums", () => {
    for (const key of ["id", "file", "sha256"] as const) {
      const values = CERTIFICATE_FIXTURES.map((entry) => entry[key]);
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it.each(present)("$file is the original PDF", async (entry) => {
    const data = await readFixtureBytes(entry.file);
    expect(Buffer.from(data.subarray(0, 5)).toString("latin1")).toBe("%PDF-");
    expect(await readFixturePages(entry.file)).toHaveLength(entry.pageCount);
    // A re-rendered download is checked by its content in the tests below.
    if (entry.renderedPerRequest) return;
    expect(data.length).toBe(entry.bytes);
    expect(createHash("sha256").update(data).digest("hex")).toBe(entry.sha256);
  });
});

describe("identifiers in the born-digital certificates", () => {
  if (bornDigital.length === 0) {
    it.skip("requires local supplier PDFs from pnpm fixtures:fetch", () => {});
    return;
  }
  it.each(bornDigital)("$id: catalogue number and lot are each located once, on page 1", async (entry) => {
    const pages = await readFixturePages(entry.file);
    for (const [field, value] of [
      ["productCode", entry.productCode],
      ["batch", entry.lot],
    ] as const) {
      expect(locateEvidence(pages, field, value)).toMatchObject({ level: "EXACT_VALUE", page: 1 });
    }
  });

  it.each(bornDigital)("$id: the field labels are the ones beside the values", async (entry) => {
    // A value that cannot be found must lead to the Catalog(ue) Number or Lot
    // Number label on the value's own line, never to "Certificate Number" or
    // to a sentence that mentions the lot.
    const pages = await readFixturePages(entry.file);
    for (const [field, value] of [
      ["productCode", entry.productCode],
      ["batch", entry.lot],
    ] as const) {
      const exact = lineOf(locateEvidence(pages, field, value));
      const label = locateEvidence(pages, field, "not printed anywhere");
      expect(label.level).toBe("FIELD_REGION");
      const labelLine = lineOf(label);
      expect(labelLine.page).toBe(exact.page);
      expect(Math.abs(labelLine.middle - exact.middle)).toBeLessThan(exact.height);
      expect(labelLine.left).toBeLessThan(exact.left);
    }
  });

  it.each(bornDigital.filter((entry) => entry.certificateNumber))(
    "$id: the certificate number is printed away from both identifiers",
    async (entry) => {
      const pages = await readFixturePages(entry.file);
      const text = pages.flatMap((page) => page.runs.map((run) => run.text)).join(" ");
      expect(text).toContain(entry.certificateNumber);
      expect(entry.productCode).not.toContain(entry.certificateNumber);
      expect(entry.lot).not.toContain(entry.certificateNumber);
    },
  );
});

describe("policy on the identifiers the certificates carry", () => {
  const a955 = fixture("thermo-a955-265275");
  const target = (entry: CertificateFixture) => ({ productCode: entry.productCode, batch: entry.lot });

  it.each([
    ["same product, correct lot", a955, a955, "MATCH"],
    ["same product, different lot", a955, fixture("thermo-a955-262400"), "MISMATCH"],
    ["same product, different lot of another length", a955, fixture("thermo-a955-2600027"), "MISMATCH"],
    ["different product", a955, fixture("thermo-a509-1126055"), "MISMATCH"],
    ["alphanumeric lot, correct", fixture("thermo-40118-a0408127"), fixture("thermo-40118-a0408127"), "MATCH"],
    ["alphanumeric lot of another product", fixture("thermo-40118-a0408127"), fixture("thermo-25538-a0348299"), "MISMATCH"],
    ["leading zero lot, correct", fixture("duchefa-c1006-019176"), fixture("duchefa-c1006-019176"), "MATCH"],
    ["leading zero lot, different", fixture("duchefa-c1006-019176"), fixture("duchefa-c1006-018381"), "MISMATCH"],
  ] as const)("%s", (_name, wanted, certificate, verdict) => {
    expect(evaluatePolicy(target(wanted), asRead(certificate)).verdict).toBe(verdict);
  });

  it("is not softened by letter case in an alphanumeric lot", () => {
    const entry = fixture("thermo-40118-a0408127");
    expect(
      evaluatePolicy({ productCode: entry.productCode, batch: entry.lot.toLowerCase() }, asRead(entry)).verdict,
    ).toBe("MATCH");
  });

  it("does not treat a lot without its letter prefix as the same lot", () => {
    const entry = fixture("thermo-40118-a0408127");
    expect(
      evaluatePolicy({ productCode: entry.productCode, batch: entry.lot.slice(1) }, asRead(entry)).verdict,
    ).toBe("MISMATCH");
  });

  it.each([
    ["the lot was not read", { status: "unverified", reason: "missing" }],
    ["the two reads of the lot disagree", { status: "unverified", reason: "disagreement" }],
  ] as const)("requires manual review when %s", (_name, batch) => {
    expect(
      evaluatePolicy(target(a955), { productCode: accepted(a955.productCode), batch }).verdict,
    ).toBe("MANUAL_REVIEW");
  });
});
