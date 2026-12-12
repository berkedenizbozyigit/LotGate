import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { toTextRuns } from "../../src/app/shipments/[id]/pdf-text";
import type { PageText } from "../../src/domain/evidence-location";
import { CERTIFICATE_FIXTURES, type CertificateFixture } from "../fixtures/manifest";

export const fixturePath = (file: string) => path.resolve("tests/fixtures", file);

// Third-party files are fetched, not committed, so they may be absent.
export const availableFixtures = (): CertificateFixture[] =>
  CERTIFICATE_FIXTURES.filter((fixture) => existsSync(fixturePath(fixture.file)));

export const readFixtureBytes = async (file: string) =>
  new Uint8Array(await readFile(fixturePath(file)));

// The embedded text of every page, as the viewer hands it to the locator.
export async function readFixturePages(file: string): Promise<PageText[]> {
  const task = getDocument({ data: await readFixtureBytes(file), verbosity: 0 });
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
