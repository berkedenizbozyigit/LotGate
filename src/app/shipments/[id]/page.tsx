import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { getCurrentActor } from "@/server/auth/current-actor";
import { getShipmentDetail } from "@/server/shipments/shipment-queries";
import { AppShell, NoAccess } from "../../ui/app-header";
import { Divider, Panel, TechnicalValue } from "../../ui/primitives";
import { formatTimestamp } from "../../ui/shared";
import { StatusIndicator } from "../../ui/status-indicator";
import { AuditTrail, NextStep, VerificationResult } from "./panels";

export const metadata: Metadata = { title: "Shipment · LotGate" };

async function ShipmentWorkspace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await getCurrentActor();
  if (!actor) return <NoAccess />;

  const detail = z.uuid().safeParse(id).success
    ? await getShipmentDetail(id)
    : null;
  if (!detail) notFound();

  const { shipment, runs, certificateUrl, events } = detail;
  const [latestRun, ...earlierRuns] = runs;
  const certificate = latestRun?.certificate;

  return (
    <AppShell actor={actor}>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 rounded-hero bg-brand px-6 py-6 text-brand-foreground sm:px-8 sm:py-7">
        <div>
          <Link
            href="/"
            className="rounded-sm type-compact underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-brand-foreground"
          >
            All shipments
          </Link>
          <p className="mt-4 type-meta">Operator target</p>
          <h1 className="type-batch">
            {shipment.target_product_code}
            <span aria-hidden className="mx-2 opacity-50">
              /
            </span>
            {shipment.target_batch}
          </h1>
        </div>
        <StatusIndicator state={shipment.state} />
      </div>

      <div className="grid items-start gap-[18px] lg:grid-cols-[minmax(0,1.38fr)_minmax(380px,1fr)]">
        <Panel aria-labelledby="document" flush>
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
          {certificate && certificateUrl ? (
            <iframe
              src={`${certificateUrl}#view=FitH`}
              title={`Certificate ${certificate.original_filename}`}
              className="h-[60dvh] min-h-[26rem] w-full rounded-b-panel lg:h-[46rem] border-t border-border bg-surface-muted"
            />
          ) : (
            <p className="rounded-b-panel border-t border-border bg-surface-muted px-6 py-16 text-center type-compact text-foreground-muted sm:px-8">
              The uploaded certificate appears here next to the result.
            </p>
          )}
        </Panel>

        <Panel className="flex flex-col gap-6">
          {latestRun ? (
            <VerificationResult shipment={shipment} run={latestRun} />
          ) : (
            <p className="type-compact text-foreground-muted">
              No certificate has been verified for this shipment yet.
            </p>
          )}
          <Divider />
          <NextStep detail={detail} role={actor.role} />
          {earlierRuns.length > 0 && (
            <>
              <Divider />
              <div>
                <h2 className="type-section">Earlier certificates</h2>
                <ul className="mt-3 type-compact">
                  {earlierRuns.map((run) => (
                    <li
                      key={run.id}
                      className="flex flex-wrap justify-between gap-x-4 border-b border-border py-2"
                    >
                      <span>{run.certificate?.original_filename}</span>
                      <TechnicalValue className="text-xs text-foreground-muted">
                        {run.verdict} · {formatTimestamp(run.createdAt)}
                      </TechnicalValue>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </Panel>
      </div>

      <Panel aria-labelledby="audit-trail">
        <AuditTrail events={events} />
      </Panel>
    </AppShell>
  );
}

export default function ShipmentPage({ params }: PageProps<"/shipments/[id]">) {
  return (
    // Route parameters and the session are only known at request time.
    <Suspense
      fallback={
        <p className="app-container py-8 type-compact text-foreground-muted">
          Loading…
        </p>
      }
    >
      <ShipmentWorkspace params={params} />
    </Suspense>
  );
}
