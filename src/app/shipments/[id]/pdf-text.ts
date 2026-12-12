import type { TextRun } from "@/domain/evidence-location";

// The parts of a PDF.js text item and page viewport this needs. Kept as plain
// shapes so the conversion can be tested without a browser.
type PdfTextItem = { str: string; transform: number[]; width: number; height: number };
type PdfViewport = { transform: number[]; width: number; height: number };

// Applies one PDF transform after another (both are 2D affine matrices).
function combine(outer: number[], inner: number[]): number[] {
  return [
    outer[0] * inner[0] + outer[2] * inner[1],
    outer[1] * inner[0] + outer[3] * inner[1],
    outer[0] * inner[2] + outer[2] * inner[3],
    outer[1] * inner[2] + outer[3] * inner[3],
    outer[0] * inner[4] + outer[2] * inner[5] + outer[4],
    outer[1] * inner[4] + outer[3] * inner[5] + outer[5],
  ];
}

const UPRIGHT_TOLERANCE = 0.01;

// Converts PDF.js text items into boxes measured in page fractions from the
// top-left corner, so they stay valid at any zoom. `viewport` must be the
// page viewport at scale 1.
export function toTextRuns(items: readonly PdfTextItem[], viewport: PdfViewport): TextRun[] {
  return items.flatMap((item) => {
    const [scaleX, skewY, skewX, scaleY, x, baseline] = combine(
      viewport.transform,
      item.transform,
    );
    // Rotated or skewed text has no simple box; it is left unlocatable
    // rather than given a wrong one.
    const upright =
      Math.abs(skewY) <= Math.abs(scaleX) * UPRIGHT_TOLERANCE &&
      Math.abs(skewX) <= Math.abs(scaleY) * UPRIGHT_TOLERANCE;
    if (!upright) return [];

    const height = item.height || Math.abs(scaleY);
    return [
      {
        text: item.str,
        left: x / viewport.width,
        top: (baseline - height) / viewport.height,
        width: item.width / viewport.width,
        height: height / viewport.height,
      },
    ];
  });
}
