// Downloads the certificates that are not kept in the repository and checks
// each against the manifest. Run with `pnpm fixtures:fetch`. A file whose
// size or checksum differs from the manifest is not written, except where the
// source renders a new file per request: there only the PDF signature can be
// checked, and the copy is not byte-identical to the one that was evaluated.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { CERTIFICATE_FIXTURES } from "../tests/fixtures/manifest.ts";

let failed = false;
for (const fixture of CERTIFICATE_FIXTURES.filter((entry) => !entry.committed)) {
  const target = path.resolve("tests/fixtures", fixture.file);
  if (existsSync(target)) continue;
  try {
    const response = await fetch(fixture.sourceUrl, {
      headers: { "user-agent": "Mozilla/5.0" },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    if (Buffer.from(bytes.subarray(0, 5)).toString("latin1") !== "%PDF-") {
      throw new Error("the download is not a PDF");
    }
    const identical = bytes.length === fixture.bytes && sha256 === fixture.sha256;
    if (!identical && !fixture.renderedPerRequest) {
      throw new Error("the download differs from the manifest");
    }
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, bytes);
    console.log(`fetched ${fixture.file}${identical ? "" : " (re-rendered by the source)"}`);
  } catch (error) {
    failed = true;
    console.error(`${fixture.file}: ${error instanceof Error ? error.message : error}`);
  }
}
process.exit(failed ? 1 : 0);
