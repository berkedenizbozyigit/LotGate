import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import type { Box, PageText } from "@/domain/evidence-location";
import { Button, IconButton } from "../../ui/primitives";
import { toTextRuns } from "./pdf-text";

// The worker is bundled with the app, not fetched from a third party.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

// Drawn without a caption, which could cover neighbouring text.
export type Highlight = {
  id: string;
  // On the value itself (filled), or only on its field label (dashed).
  exact: boolean;
  page: number;
  box: Box;
  selected: boolean;
};

export type CertificateViewerProps = {
  url: string;
  page: number;
  onPageChange: (page: number) => void;
  highlights: Highlight[];
  // Called once with the embedded text of every page (empty when unreadable).
  onText: (pages: PageText[]) => void;
  onFailed: () => void;
};

const ZOOM_STEP = 0.25;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;

async function readPageTexts(pdf: PDFDocumentProxy): Promise<PageText[]> {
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
  return pages;
}

// Width of the scrolling frame's content, so "fit to width" follows resizing.
function useContentWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.floor(entry.contentRect.width)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const percent = (fraction: number) => `${fraction * 100}%`;

export function CertificateViewer({
  url,
  page,
  onPageChange,
  highlights,
  onText,
  onFailed,
}: CertificateViewerProps) {
  const [frame, width] = useContentWidth();
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [zoom, setZoom] = useState(1);
  const [renderedPage, setRenderedPage] = useState(0);
  const selectedBox = useRef<HTMLDivElement>(null);

  const pageCount = pdf?.numPages ?? 0;
  const selectedId = highlights.find((highlight) => highlight.selected)?.id;

  useEffect(() => {
    if (!pdf) return;
    // A viewer that was closed or switched must not report late results.
    let current = true;
    readPageTexts(pdf).then(
      (pages) => current && onText(pages),
      () => current && onText([]),
    );
    return () => {
      current = false;
    };
  }, [pdf, onText]);

  useEffect(() => {
    if (renderedPage !== page) return;
    selectedBox.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selectedId, page, renderedPage, zoom]);

  const zoomTo = (next: number) =>
    setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next)));

  return (
    <div>
      <div
        role="toolbar"
        aria-label="Document controls"
        className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-4 py-2 sm:px-6"
      >
        <div className="flex items-center gap-2">
          <IconButton
            label="Previous page"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft aria-hidden className="size-4" />
          </IconButton>
          <p aria-live="polite" className="type-compact tabular-nums">
            {pageCount > 0 ? `Page ${page} of ${pageCount}` : "Page –"}
          </p>
          <IconButton
            label="Next page"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
          >
            <ChevronRight aria-hidden className="size-4" />
          </IconButton>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <IconButton
            label="Zoom out"
            disabled={zoom <= MIN_ZOOM}
            onClick={() => zoomTo(zoom - ZOOM_STEP)}
          >
            <ZoomOut aria-hidden className="size-4" />
          </IconButton>
          <p aria-live="polite" className="w-11 text-center type-compact tabular-nums">
            {Math.round(zoom * 100)}%
          </p>
          <IconButton
            label="Zoom in"
            disabled={zoom >= MAX_ZOOM}
            onClick={() => zoomTo(zoom + ZOOM_STEP)}
          >
            <ZoomIn aria-hidden className="size-4" />
          </IconButton>
          <Button
            variant="secondary"
            size="compact"
            disabled={zoom === 1}
            onClick={() => setZoom(1)}
          >
            Fit width
          </Button>
        </div>
      </div>

      <div
        ref={frame}
        role="region"
        aria-label="Certificate page"
        tabIndex={0}
        className="max-h-[70dvh] overflow-auto rounded-b-panel border-t border-border bg-surface-muted p-4 outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset lg:h-[calc(100dvh-16rem)] lg:max-h-none"
      >
        <Document
          file={url}
          // Failures are reported to this component, which offers a retry,
          // instead of being thrown to the page's error boundary.
          suspense={false}
          onLoadSuccess={setPdf}
          onLoadError={onFailed}
          loading={<ViewerMessage>Loading the certificate…</ViewerMessage>}
          error={null}
        >
          {pdf && width > 0 && (
            <Page
              pageNumber={Math.min(Math.max(page, 1), pageCount)}
              suspense={false}
              width={Math.floor(width * zoom)}
              renderTextLayer={false}
              renderAnnotationLayer={false}
              className="certificate-page mx-auto w-fit"
              loading={<ViewerMessage>Drawing the page…</ViewerMessage>}
              onRenderSuccess={() => setRenderedPage(page)}
              onRenderError={onFailed}
            >
              {highlights
                .filter((highlight) => highlight.page === page)
                .map(({ id, box, exact, selected }) => (
                  <div
                    key={id}
                    ref={selected ? selectedBox : undefined}
                    data-evidence={id}
                    data-level={exact ? "value" : "label"}
                    className={`pointer-events-none absolute rounded-sm outline-evidence-border ${
                      exact ? (selected ? "bg-evidence/35" : "bg-evidence/20") : "outline-dashed"
                    } ${selected ? "outline-2" : "outline-1"} ${
                      // A label outline stays tight so it cannot touch the row above.
                      exact ? (selected ? "outline-offset-2" : "outline-offset-1") : ""
                    }`}
                    style={{
                      left: percent(box.left),
                      top: percent(box.top),
                      width: percent(box.width),
                      height: percent(box.height),
                    }}
                  />
                ))}
            </Page>
          )}
        </Document>
      </div>
    </div>
  );
}

function ViewerMessage({ children }: { children: string }) {
  return (
    <p className="py-16 text-center type-compact text-foreground-muted">{children}</p>
  );
}
