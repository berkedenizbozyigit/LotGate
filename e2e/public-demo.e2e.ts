import { expect, test } from "@playwright/test";

test("the anonymous replay never submits a shipment or calls a model", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", request => {
    if (request.method() !== "GET" || !["document", "script", "stylesheet", "font", "image"].includes(request.resourceType())) {
      requests.push(request.method() + " " + new URL(request.url()).pathname);
    }
  });
  await page.goto("/demo");
  const act = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const approve = page.getByRole("button", { name: "Approve demo release" });
  await act("Verify certificate");
  await expect(page.getByText("Blocked", { exact: true })).toBeVisible();
  await expect(approve).toHaveCount(0);
  await act("Confirm correction request");
  await act("Verify replacement");
  await expect(approve).toHaveCount(0);
  await act("Switch to approver");
  await approve.click();
  await expect(page.getByText("Demo complete")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(4);
  await act("Start over");
  await expect(page.getByRole("listitem")).toHaveCount(0);
  expect(requests.filter(r => !r.startsWith("GET /login"))).toEqual([]);
});
