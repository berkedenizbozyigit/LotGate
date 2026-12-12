import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { getCurrentActor } from "@/server/auth/current-actor";
import { getShipmentDetail } from "@/server/shipments/shipment-queries";
import { AppShell, NoAccess } from "../../ui/app-header";
import { Panel } from "../../ui/primitives";
import { StatusIndicator } from "../../ui/status-indicator";
import { AuditTrail, NextStep } from "./panels";
import { Workspace } from "./workspace";

export const metadata: Metadata = { title: "Shipment · LotGate" };

async function ShipmentWorkspace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await getCurrentActor();
  if (!actor) return <NoAccess />;

  const detail = z.uuid().safeParse(id).success
    ? await getShipmentDetail(id)
    : null;
  if (!detail) notFound();

  const { shipment, runs, events } = detail;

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

      <Workspace
        target={{
          productCode: shipment.target_product_code,
          batch: shipment.target_batch,
        }}
        runs={runs}
        action={<NextStep detail={detail} role={actor.role} />}
      />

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
