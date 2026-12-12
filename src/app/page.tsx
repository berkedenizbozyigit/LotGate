import Link from "next/link";
import { Suspense } from "react";
import { getCurrentActor } from "@/server/auth/current-actor";
import { listShipments } from "@/server/shipments/shipment-queries";
import { createShipmentAction } from "./actions";
import { ActionForm } from "./ui/action-form";
import { AppShell, NoAccess } from "./ui/app-header";
import {
  Input,
  Label,
  linkClass,
  Panel,
  TechnicalValue,
} from "./ui/primitives";
import { formatTimestamp } from "./ui/shared";
import { StatusIndicator } from "./ui/status-indicator";

async function Workspace() {
  const actor = await getCurrentActor();
  if (!actor) return <NoAccess />;
  const shipments = await listShipments();

  return (
    <AppShell actor={actor}>
      <div className="pt-4 pb-2">
        <h1 className="type-title">Shipments</h1>
        <p className="mt-2 max-w-xl text-foreground-muted">
          Check that a supplier&apos;s Certificate of Analysis belongs to the
          product and batch you intend to ship.
        </p>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        <Panel aria-labelledby="new-shipment">
          <h2 id="new-shipment" className="type-section">
            New shipment
          </h2>
          <p className="mt-2 mb-5 type-compact text-foreground-muted">
            The certificate you upload next is checked against exactly these
            values.
          </p>
          <ActionForm
            action={createShipmentAction}
            submitLabel="Create shipment"
            pendingLabel="Creating…"
          >
            <div className="grid grid-cols-2 gap-3">
              <Label>
                Product code
                <Input
                  className="font-mono"
                  name="productCode"
                  autoComplete="off"
                  spellCheck={false}
                  required
                />
              </Label>
              <Label>
                Batch
                <Input
                  className="font-mono"
                  name="batch"
                  autoComplete="off"
                  spellCheck={false}
                  required
                />
              </Label>
            </div>
          </ActionForm>
        </Panel>

        <Panel aria-labelledby="shipments">
          <h2 id="shipments" className="type-section">
            All shipments
          </h2>
          {shipments.length === 0 ? (
            <p className="mt-2 type-compact text-foreground-muted">
              No shipments yet. Create one to verify its certificate.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left type-compact">
                <thead>
                  <tr className="border-b border-border type-meta text-foreground-muted">
                    <th className="py-2 pr-4 font-medium">Product code</th>
                    <th className="py-2 pr-4 font-medium">Batch</th>
                    <th className="py-2 pr-4 font-medium">State</th>
                    <th className="hidden py-2 font-medium sm:table-cell">
                      Created
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shipments.map((shipment) => (
                    <tr key={shipment.id} className="border-b border-border">
                      <td className="py-2.5 pr-4">
                        <Link
                          href={`/shipments/${shipment.id}`}
                          className={`font-mono tabular-nums ${linkClass}`}
                        >
                          {shipment.target_product_code}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-4">
                        <TechnicalValue>{shipment.target_batch}</TechnicalValue>
                      </td>
                      <td className="py-2.5 pr-4">
                        <StatusIndicator state={shipment.state} />
                      </td>
                      <td className="hidden py-2.5 text-foreground-muted sm:table-cell">
                        <TechnicalValue className="text-xs">
                          {formatTimestamp(shipment.created_at)}
                        </TechnicalValue>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </AppShell>
  );
}

export default function HomePage() {
  return (
    // The session is read per request, so this renders at request time.
    <Suspense
      fallback={
        <p className="app-container py-8 type-compact text-foreground-muted">
          Loading…
        </p>
      }
    >
      <Workspace />
    </Suspense>
  );
}
