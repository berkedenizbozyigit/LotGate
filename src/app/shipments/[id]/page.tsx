import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { getCurrentActor } from "@/server/auth/current-actor";
import { getShipmentDetail } from "@/server/shipments/shipment-queries";
import { AppHeader, NoAccess } from "../../ui/app-header";
import { formatTimestamp, sectionTitleClass } from "../../ui/shared";
import { StateBadge } from "../../ui/state-badge";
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
    <>
      <AppHeader actor={actor} />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-8">
        <div>
          <Link
            href="/"
            className="rounded-sm text-sm text-neutral-600 underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
          >
            All shipments
          </Link>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-4">
            <div>
              <p className={sectionTitleClass}>
                Shipment target, entered by operator
              </p>
              <h1 className="mt-1 font-mono text-xl font-medium">
                {shipment.target_product_code}
                <span className="mx-2 text-neutral-400">/</span>
                {shipment.target_batch}
              </h1>
            </div>
            <StateBadge state={shipment.state} />
          </div>
        </div>

        <div className="grid gap-10 lg:grid-cols-2">
          <div className="flex flex-col gap-8">
            {latestRun ? (
              <VerificationResult shipment={shipment} run={latestRun} />
            ) : (
              <p className="text-sm text-neutral-600">
                No certificate has been verified for this shipment yet.
              </p>
            )}
            <NextStep detail={detail} role={actor.role} />
            {earlierRuns.length > 0 && (
              <section aria-labelledby="earlier">
                <h2 id="earlier" className={sectionTitleClass}>
                  Earlier certificates
                </h2>
                <ul className="mt-3 text-sm">
                  {earlierRuns.map((run) => (
                    <li
                      key={run.id}
                      className="flex flex-wrap justify-between gap-x-4 border-b border-neutral-100 py-1.5"
                    >
                      <span>{run.certificate?.original_filename}</span>
                      <span className="font-mono text-xs text-neutral-600">
                        {run.verdict} · {formatTimestamp(run.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <section aria-labelledby="document">
            <h2 id="document" className={sectionTitleClass}>
              Original document
            </h2>
            {certificate && certificateUrl ? (
              <>
                <p className="mt-2 text-sm">{certificate.original_filename}</p>
                <p className="font-mono text-xs break-all text-neutral-500">
                  SHA-256 {certificate.sha256}
                </p>
                <iframe
                  src={`${certificateUrl}#view=FitH`}
                  title={`Certificate ${certificate.original_filename}`}
                  className="mt-3 h-[44rem] w-full border border-neutral-200"
                />
              </>
            ) : (
              <p className="mt-2 text-sm text-neutral-600">
                The uploaded certificate appears here next to the result.
              </p>
            )}
          </section>
        </div>

        <AuditTrail events={events} />
      </main>
    </>
  );
}

export default function ShipmentPage({ params }: PageProps<"/shipments/[id]">) {
  return (
    // Route parameters and the session are only known at request time.
    <Suspense
      fallback={<p className="px-6 py-8 text-sm text-neutral-600">Loading…</p>}
    >
      <ShipmentWorkspace params={params} />
    </Suspense>
  );
}
