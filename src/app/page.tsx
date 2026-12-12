import Link from "next/link";
import { Suspense } from "react";
import { getCurrentActor } from "@/server/auth/current-actor";
import { listShipments } from "@/server/shipments/shipment-queries";
import { createShipmentAction } from "./actions";
import { ActionForm } from "./ui/action-form";
import { AppHeader, NoAccess } from "./ui/app-header";
import {
  formatTimestamp,
  inputClass,
  labelClass,
  sectionTitleClass,
} from "./ui/shared";
import { StateBadge } from "./ui/state-badge";

async function Workspace() {
  const actor = await getCurrentActor();
  if (!actor) return <NoAccess />;
  const shipments = await listShipments();

  return (
    <>
      <AppHeader actor={actor} />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-8">
        <section aria-labelledby="new-shipment">
          <h2 id="new-shipment" className={sectionTitleClass}>
            New shipment
          </h2>
          <p className="mt-2 max-w-xl text-sm text-neutral-600">
            Enter the product code and batch you intend to ship. The
            certificate you upload next is checked against exactly these
            values.
          </p>
          <div className="mt-4 max-w-xl">
            <ActionForm
              action={createShipmentAction}
              submitLabel="Create shipment"
              pendingLabel="Creating…"
            >
              <div className="grid grid-cols-2 gap-3">
                <label className={labelClass}>
                  Product code
                  <input
                    className={`${inputClass} font-mono`}
                    name="productCode"
                    autoComplete="off"
                    spellCheck={false}
                    required
                  />
                </label>
                <label className={labelClass}>
                  Batch
                  <input
                    className={`${inputClass} font-mono`}
                    name="batch"
                    autoComplete="off"
                    spellCheck={false}
                    required
                  />
                </label>
              </div>
            </ActionForm>
          </div>
        </section>

        <section aria-labelledby="shipments">
          <h2 id="shipments" className={sectionTitleClass}>
            Shipments
          </h2>
          {shipments.length === 0 ? (
            <p className="mt-3 text-sm text-neutral-600">
              No shipments yet. Create one above to verify its certificate.
            </p>
          ) : (
            <table className="mt-3 w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                  <th className="py-2 pr-4 font-medium">Product code</th>
                  <th className="py-2 pr-4 font-medium">Batch</th>
                  <th className="py-2 pr-4 font-medium">State</th>
                  <th className="py-2 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {shipments.map((shipment) => (
                  <tr key={shipment.id} className="border-b border-neutral-100">
                    <td className="py-2 pr-4 font-mono">
                      <Link
                        href={`/shipments/${shipment.id}`}
                        className="rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
                      >
                        {shipment.target_product_code}
                      </Link>
                    </td>
                    <td className="py-2 pr-4 font-mono">{shipment.target_batch}</td>
                    <td className="py-2 pr-4">
                      <StateBadge state={shipment.state} />
                    </td>
                    <td className="py-2 font-mono text-xs text-neutral-600">
                      {formatTimestamp(shipment.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </>
  );
}

export default function HomePage() {
  return (
    // The session is read per request, so this renders at request time.
    <Suspense
      fallback={<p className="px-6 py-8 text-sm text-neutral-600">Loading…</p>}
    >
      <Workspace />
    </Suspense>
  );
}
