import { describe, expect, it } from "vitest";
import { locateEvidence, type PageText, type TextRun } from "./evidence-location";

// Runs laid out left to right on one line unless a position is given.
function line(texts: string[], top = 0.1): TextRun[] {
  let left = 0.1;
  return texts.map((text) => {
    const width = text.length * 0.01;
    const run = { text, left, top, width, height: 0.012 };
    left += width + (text.trim() === "" ? 0 : 0.002);
    return run;
  });
}

const page = (runs: TextRun[], pageNumber = 1): PageText => ({ pageNumber, runs });

describe("locateEvidence", () => {
  it("locates a value printed once, and reports its box", () => {
    const runs = line(["Batch", " ", "004417"]);
    const location = locateEvidence([page(runs)], "batch", "004417");
    expect(location).toMatchObject({ level: "EXACT_VALUE", page: 1 });
    if (location.level !== "EXACT_VALUE") return;
    expect(location.box.left).toBeCloseTo(runs[2].left);
    expect(location.box.top).toBeCloseTo(0.1);
    expect(location.box.width).toBeCloseTo(runs[2].width);
    expect(location.box.height).toBeCloseTo(0.012);
  });

  it("keeps leading zeros significant", () => {
    expect(locateEvidence([page(line(["4417"]))], "batch", "004417").level).toBe("PAGE_ONLY");
    expect(locateEvidence([page(line(["004417"]))], "batch", "4417").level).toBe("PAGE_ONLY");
  });

  it("forgives letter case and a value split into several runs", () => {
    expect(locateEvidence([page(line(["ab", " ", "7004"]))], "batch", "AB7004").level).toBe("EXACT_VALUE");
    const runs = line(["0044", " ", "17"]);
    const location = locateEvidence([page(runs)], "batch", "004417");
    expect(location.level).toBe("EXACT_VALUE");
    if (location.level !== "EXACT_VALUE") return;
    expect(location.box.left).toBe(runs[0].left);
    expect(location.box.width).toBeCloseTo(runs[2].left + runs[2].width - runs[0].left);
  });

  it("never swaps look-alike characters to force a match", () => {
    expect(locateEvidence([page(line(["0044", " ", "l7"]))], "batch", "004417").level).toBe("PAGE_ONLY");
    expect(locateEvidence([page(line(["OO4417"]))], "batch", "004417").level).toBe("PAGE_ONLY");
  });

  it("does not highlight when the value appears more than once", () => {
    const pages = [page(line(["004417"])), page(line(["x", " ", "004417"]), 2)];
    expect(locateEvidence(pages, "batch", "004417")).toEqual({
      level: "PAGE_ONLY",
      page: 1,
      valuePages: [1, 2],
    });
  });

  it("never matches inside a longer number or word", () => {
    expect(locateEvidence([page(line(["9004417"]))], "batch", "004417").level).toBe("PAGE_ONLY");
    expect(locateEvidence([page(line(["004417A"]))], "batch", "004417").level).toBe("PAGE_ONLY");
  });

  it("never joins text from different lines", () => {
    const runs = [...line(["0044"], 0.1), ...line(["17"], 0.2)];
    expect(locateEvidence([page(runs)], "batch", "004417").level).toBe("PAGE_ONLY");
  });

  it("never joins text from different columns", () => {
    const [first, second] = line(["0044", "17"]);
    const farApart = [first, { ...second, left: first.left + 0.3 }];
    expect(locateEvidence([page(farApart)], "batch", "004417").level).toBe("PAGE_ONLY");
  });

  it("reports a value that is not in the embedded text as absent", () => {
    expect(locateEvidence([page(line(["0044", " ", "18"]))], "batch", "004417").level).toBe("PAGE_ONLY");
    expect(locateEvidence([], "batch", "004417").level).toBe("PAGE_ONLY");
  });

  it("refuses values too short to locate meaningfully", () => {
    expect(locateEvidence([page(line(["a1"]))], "batch", "a1").level).toBe("PAGE_ONLY");
  });

  it("locates a value that contains spaces and punctuation", () => {
    const location = locateEvidence(
      [page(line(["Acme", " ", "Chemie", " ", "B.V."]))],
      "batch",
      "ACME CHEMIE B.V."
    );
    expect(location.level).toBe("EXACT_VALUE");
  });

  describe("when the value itself cannot be located", () => {
    // A label at the left margin and whatever the scan made of its value.
    const row = (label: string[], value: string, top = 0.1): TextRun[] => [
      ...line(label, top),
      { text: value, left: 0.5, top, width: value.length * 0.01, height: 0.012 },
    ];

    it("points at the field's label, never at the misread value", () => {
      const runs = row(["Batch", " ", "number"], "0044l7");
      const location = locateEvidence([page(runs)], "batch", "004417");
      expect(location).toMatchObject({ level: "FIELD_REGION", page: 1 });
      if (location.level !== "FIELD_REGION") return;
      expect(location.box.left).toBeCloseTo(runs[0].left);
      expect(location.box.left + location.box.width).toBeLessThan(0.5);
    });

    it("recognises other common labels, spacing and a trailing colon", () => {
      const locate = (label: string[]) =>
        locateEvidence([page(row(label, "0044l7"))], "batch", "004417").level;
      expect(locate(["Lot", " ", "No.:"])).toBe("FIELD_REGION");
      expect(locate(["LOT NUMBER"])).toBe("FIELD_REGION");
      expect(locate(["Batchnumber", " ", ":"])).toBe("FIELD_REGION");
    });

    it("prefers the exact value when it is there", () => {
      const runs = row(["Batch number"], "004417");
      expect(locateEvidence([page(runs)], "batch", "004417").level).toBe("EXACT_VALUE");
    });

    it.each(["Batch", "Lot"])("uses a leading %s when OCR damages the suffix", (word) => {
      const runs = row([word, " ", "numb€r"], "0044l7");
      expect(locateEvidence([page(runs)], "batch", "004417").level).toBe("FIELD_REGION");
    });

    it.each(["Batch size", "Lot weight", "Lotus", "Batching"])(
      "ignores unrelated labels like %s",
      (label) => {
        const runs = row([label], "0044l7");
        expect(locateEvidence([page(runs)], "batch", "004417").level).toBe("PAGE_ONLY");
      },
    );

    it("falls back when both keywords identify possible fields", () => {
      const runs = [...row(["Batch numb€r"], "0044l7"), ...row(["Lot ID"], "9l", 0.2)];
      expect(locateEvidence([page(runs)], "batch", "004417").level).toBe("PAGE_ONLY");
    });

    it("does not take a mention inside a sentence for a label", () => {
      const runs = row(["Each", " ", "batch", " ", "is", " ", "tested"], "0044l7");
      expect(locateEvidence([page(runs)], "batch", "004417").level).toBe("PAGE_ONLY");
    });

    it("does not take a heading with nothing beside it for a label", () => {
      const runs = line(["Batch number"]);
      expect(locateEvidence([page(runs)], "batch", "004417").level).toBe("PAGE_ONLY");
    });

    it("does not choose between two candidate labels", () => {
      const runs = [...row(["Batch number"], "0044l7"), ...row(["Lot number"], "9l", 0.2)];
      expect(locateEvidence([page(runs)], "batch", "004417").level).toBe("PAGE_ONLY");
    });

    it("keeps a longer label apart from a shorter one", () => {
      const runs = [...row(["Product"], "AGAR"), ...row(["Product number"], "A0O42", 0.2)];
      const name = locateEvidence([page(runs)], "productName", "AGAR-AGAR");
      const code = locateEvidence([page(runs)], "productCode", "A0042");
      expect(name).toMatchObject({ level: "FIELD_REGION" });
      expect(code).toMatchObject({ level: "FIELD_REGION" });
      if (name.level !== "FIELD_REGION" || code.level !== "FIELD_REGION") return;
      expect(name.box.top).toBeCloseTo(0.1);
      expect(code.box.top).toBeCloseTo(0.2);
    });

    it("uses the label when the value is printed more than once", () => {
      const runs = [...row(["Batch number"], "004417"), ...line(["004417"], 0.3)];
      expect(locateEvidence([page(runs)], "batch", "004417").level).toBe("FIELD_REGION");
    });

    it("knows the page of a one-page document, and no page otherwise", () => {
      const one = [page(line(["x"]))];
      const two = [page(line(["x"])), page(line(["y"]), 2)];
      expect(locateEvidence(one, "batch", "004417")).toEqual({
        level: "PAGE_ONLY",
        page: 1,
        valuePages: [],
      });
      expect(locateEvidence(two, "batch", "004417")).toMatchObject({ page: null });
    });
  });
});
