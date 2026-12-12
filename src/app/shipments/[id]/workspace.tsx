"use client";

import { useMemo, useState, type ReactNode } from "react";
import { locateEvidence, type PageText } from "@/domain/evidence-location";
import type { CertificateField } from "@/domain/run-comparison";
import { selectRun } from "@/domain/run-selection";
import { Button, Divider, Panel, TechnicalValue } from "../../ui/primitives";
import { formatTimestamp } from "../../ui/shared";
import { CertificateDocument } from "./certificate-document";
import {
  Decision,
  EvidenceList,
  IdentifierComparison,
  RunChanges,
  type EvidenceLocations,
  type Run,
} from "./inspector";

const RUN_OUTCOME: Record<Run["verdict"], string> = {
  MATCH: "Match",
  MISMATCH: "Mismatch",
  MANUAL_REVIEW: "Needs review",
};

const workspaceGrid =
  "grid items-start gap-[18px] lg:grid-cols-[minmax(0,3fr)_minmax(360px,2fr)]";

type WorkspaceProps = {
  target: Record<"productCode" | "batch", string>;
  runs: Run[];
  // The step the shipment is waiting for, rendered by the server.
  action: ReactNode;
};

export function Workspace({ target, runs, action }: WorkspaceProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selection = selectRun(runs, selectedId);

  if (!selection) {
    return (
      <div className={workspaceGrid}>
        <Panel aria-labelledby="document" flush>
          <DocumentHeading />
          <p className="rounded-b-panel border-t border-border bg-surface-muted px-6 py-16 text-center type-compact text-foreground-muted sm:px-8">
            The uploaded certificate appears here next to the result.
          </p>
        </Panel>
        <Panel className="flex flex-col gap-6">
          <p className="type-compact text-foreground-muted">
            No certificate has been verified for this shipment yet.
          </p>
          <Divider />
          {action}
        </Panel>
      </div>
    );
  }

  const { run, isCurrent, previous } = selection;
  return (
    <RunWorkspace
      // Page, selection and document text belong to one certificate.
      key={run.id}
      target={target}
      run={run}
      previous={previous}
      selector={
        runs.length > 1 && (
          <CertificateSelector runs={runs} shownId={run.id} onSelect={setSelectedId} />
        )
      }
      footer={
        isCurrent ? (
          action
        ) : (
          <div className="flex flex-col items-start gap-3">
            <p className="type-compact">
              This is an earlier certificate. It was replaced and cannot be
              used to release the shipment.
            </p>
            <Button variant="secondary" onClick={() => setSelectedId(null)}>
              Back to the current certificate
            </Button>
          </div>
        )
      }
      historical={!isCurrent}
    />
  );
}

function DocumentHeading({ run }: { run?: Run }) {
  const certificate = run?.certificate;
  return (
    <div className="px-6 py-4 sm:px-8">
      <h2 id="document" className="type-label">
        Original document
      </h2>
      {certificate && (
        <p className="mt-1 type-compact break-all text-foreground-muted">
          {certificate.original_filename}
          <TechnicalValue className="ml-2 text-xs">
            SHA-256 {certificate.sha256.slice(0, 16)}…
          </TechnicalValue>
        </p>
      )}
    </div>
  );
}

function CertificateSelector({
  runs,
  shownId,
  onSelect,
}: {
  runs: Run[];
  shownId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <nav
      aria-label="Certificates for this shipment"
      className="flex flex-wrap gap-2 border-t border-border px-4 py-3 sm:px-6"
    >
      {runs.map((run, index) => (
        <button
          key={run.id}
          type="button"
          aria-pressed={run.id === shownId}
          onClick={() => onSelect(run.id)}
          className="min-w-0 rounded-input border border-border px-3 py-2 text-left outline-none hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-focus aria-pressed:border-border-strong aria-pressed:bg-surface-hover"
        >
          <span className="block type-meta text-foreground-muted">
            {index === 0 ? "Current" : "Earlier"} · {RUN_OUTCOME[run.verdict]}
          </span>
          <span className="block type-compact break-all">
            {run.certificate?.original_filename ?? "Certificate"}
          </span>
          <TechnicalValue className="block text-xs text-foreground-muted">
            {formatTimestamp(run.createdAt)}
          </TechnicalValue>
        </button>
      ))}
    </nav>
  );
}

function RunWorkspace({
  target,
  run,
  previous,
  selector,
  footer,
  historical,
}: {
  target: WorkspaceProps["target"];
  run: Run;
  previous: Run | null;
  selector: ReactNode;
  footer: ReactNode;
  historical: boolean;
}) {
  const [texts, setTexts] = useState<PageText[] | null>(null);
  const [page, setPage] = useState(1);
  // A discrepancy is the first thing to look at.
  const [selected, setSelected] = useState<CertificateField | null>(
    () => (["batch", "productCode"] as const).find((field) => run[field] === "differs") ?? null,
  );

  const locations = useMemo<EvidenceLocations | null>(() => {
    if (!texts) return null;
    const locate = (field: CertificateField) => {
      const read = run.fields[field];
      return read.status === "accepted" ? locateEvidence(texts, field, read.value) : null;
    };
    return {
      productCode: locate("productCode"),
      batch: locate("batch"),
      supplierName: locate("supplierName"),
      productName: locate("productName"),
      analysisDate: locate("analysisDate"),
      expirationDate: locate("expirationDate"),
    };
  }, [texts, run.fields]);

  const highlights = Object.entries(locations ?? {}).flatMap(([field, location]) =>
    location && location.level !== "PAGE_ONLY"
      ? [
          {
            id: field,
            page: location.page,
            box: location.box,
            exact: location.level === "EXACT_VALUE",
            selected: field === selected,
          },
        ]
      : [],
  );

  // Open the page of the value selected from the start, once it is known.
  const [opened, setOpened] = useState(false);
  if (locations && !opened) {
    setOpened(true);
    const location = selected ? locations[selected] : null;
    if (location?.page) setPage(location.page);
  }

  const url = run.certificateUrl;
  return (
    <div className={workspaceGrid}>
      <Panel aria-labelledby="document" flush className="lg:sticky lg:top-4">
        <DocumentHeading run={run} />
        {selector}
        {url ? (
          <CertificateDocument
            url={url}
            page={page}
            onPageChange={setPage}
            highlights={highlights}
            onText={setTexts}
          />
        ) : (
          <p className="rounded-b-panel border-t border-border bg-surface-muted px-6 py-16 text-center type-compact text-foreground-muted sm:px-8">
            The stored file for this certificate is not available.
          </p>
        )}
      </Panel>

      <Panel flush className="flex flex-col">
        <div className="flex flex-col gap-6 p-6 sm:p-8">
          <Decision run={run} historical={historical} />
          <IdentifierComparison target={target} run={run} />
          <Divider />
          <EvidenceList
            run={run}
            locations={locations}
            selected={selected}
            onSelect={(field, fieldPage) => {
              setSelected(field);
              setPage(fieldPage);
            }}
          />
          {previous && (
            <>
              <Divider />
              <RunChanges previous={previous} run={run} />
            </>
          )}
        </div>
        <footer className="rounded-b-panel border-t border-border bg-surface p-6 sm:px-8">
          {footer}
        </footer>
      </Panel>
    </div>
  );
}
