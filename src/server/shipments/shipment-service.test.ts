import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const fixture = (file: string) =>
  readFile(new URL(`../../../tests/fixtures/${file}`, import.meta.url));

// The demo path end to end against the real Supabase project and the real
// OpenAI API. Costs money and leaves one released shipment behind, so it only
// runs through `pnpm test:live`. Needs `pnpm seed:demo-users` first.
describe.skipIf(process.env.LIVE !== "1")(
  "shipment workflow against Supabase and OpenAI",
  () => {
    it(
      "blocks on the wrong certificate and releases after the replacement",
      async () => {
        const { createAdminClient } = await import("../supabase/admin");
        const service = await import("./shipment-service");
        const db = createAdminClient();

        const actorFor = async (displayName: string, role: "operator" | "approver") => {
          const { data, error } = await db
            .from("profiles")
            .select("id")
            .eq("display_name", displayName)
            .eq("role", role)
            .single();
          if (error) throw new Error(`Demo ${role} not found: run pnpm seed:demo-users`);
          return { id: data.id, role };
        };
        const operator = await actorFor("operator", "operator");
        const approver = await actorFor("approver", "approver");

        const shipment = await service.createShipment(db, operator, {
          productCode: "C1006",
          batch: "019176",
        });

        const wrong = await service.submitCertificate(db, operator, shipment.id, {
          name: "duchefa-c1006-6562.pdf",
          bytes: await fixture("duchefa-c1006-6562.pdf"),
        });
        expect(wrong.policy.verdict).toBe("MISMATCH");
        expect(wrong.state).toBe("BLOCKED");

        await expect(
          service.releaseShipment(db, approver, shipment.id),
        ).rejects.toThrow(service.WorkflowError);

        expect(
          await service.confirmCorrectionRequest(db, operator, shipment.id),
        ).toBe("CORRECTION_REQUESTED");

        const replacement = await service.submitCertificate(
          db,
          operator,
          shipment.id,
          {
            name: "duchefa-c1006-6923.pdf",
            bytes: await fixture("duchefa-c1006-6923.pdf"),
          },
        );
        expect(replacement.policy.verdict).toBe("MATCH");
        expect(replacement.state).toBe("ELIGIBLE");

        await expect(
          service.releaseShipment(db, operator, shipment.id),
        ).rejects.toThrow(service.WorkflowError);
        expect(await service.releaseShipment(db, approver, shipment.id)).toBe(
          "RELEASED",
        );

        const { data: events } = await db
          .from("audit_events")
          .select("event_type")
          .eq("shipment_id", shipment.id)
          .order("id");
        expect(events?.map((event) => event.event_type)).toEqual([
          "SHIPMENT_CREATED",
          "CERTIFICATE_UPLOADED",
          "VERIFICATION_COMPLETED",
          "CORRECTION_REQUEST_CONFIRMED",
          "CERTIFICATE_UPLOADED",
          "VERIFICATION_COMPLETED",
          "SHIPMENT_RELEASED",
        ]);

        const { data: requests } = await db
          .from("correction_requests")
          .select("status, delivery, body")
          .eq("shipment_id", shipment.id);
        expect(requests).toHaveLength(1);
        expect(requests?.[0]).toMatchObject({
          status: "CONFIRMED",
          delivery: "SIMULATED",
        });
        expect(requests?.[0]?.body).toContain("Batch on certificate: 018381");
      },
      240_000,
    );
  },
);
