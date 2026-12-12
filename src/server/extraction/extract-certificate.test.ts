import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Calls the real OpenAI API with the real public certificates, so it costs
// money and only runs through `pnpm test:live`.
describe.skipIf(process.env.LIVE !== "1")(
  "extractCertificate on the public Duchefa C1006 certificates",
  () => {
    it.each([
      ["duchefa-c1006-6562.pdf", "018381"],
      ["duchefa-c1006-6923.pdf", "019176"],
    ])(
      "%s is read as batch %s",
      async (file, batch) => {
        const { extractCertificate } = await import("./extract-certificate");
        const pdf = await readFile(
          new URL(`../../../tests/fixtures/${file}`, import.meta.url),
        );

        const { fields } = await extractCertificate(pdf);

        expect(fields.batch).toEqual({ status: "accepted", value: batch });
        expect(fields.productCode).toEqual({
          status: "accepted",
          value: "C1006",
        });
      },
      120_000,
    );
  },
);
