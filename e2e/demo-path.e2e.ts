import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const fixture = (file: string) => path.resolve("tests/fixtures", file);

function credentials(role: "OPERATOR" | "APPROVER") {
  const email = process.env[`DEMO_${role}_EMAIL`];
  const password = process.env[`DEMO_${role}_PASSWORD`];
  if (!email || !password) {
    throw new Error(`DEMO_${role}_EMAIL and DEMO_${role}_PASSWORD must be set.`);
  }
  return { email, password };
}

async function signIn(page: Page, role: "OPERATOR" | "APPROVER") {
  const { email, password } = credentials(role);
  await page.goto("/login");
  await page.getByLabel("Email address").filter({ visible: true }).fill(email);
  await page.getByLabel("Password").filter({ visible: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).filter({ visible: true }).click();
  await expect(page.getByRole("button", { name: "Sign out" }).filter({ visible: true })).toBeVisible();
}

async function upload(page: Page, file: string) {
  await page.locator("input[name=certificate]").filter({ visible: true }).setInputFiles(fixture(file));
  await page.getByRole("button", { name: "Upload and verify" }).filter({ visible: true }).click();
}

// Next keeps the previous render in the page, hidden, while it refreshes, so
// text is only looked for among visible elements.
const shown = (page: Page, text: string, exact = false) =>
  page.getByText(text, { exact }).filter({ visible: true });
const badge = (page: Page, label: string) => shown(page, label, true);
const listRow = (page: Page, shipmentUrl: string) =>
  page
    .locator("tr")
    .filter({ has: page.locator(`a[href="${new URL(shipmentUrl).pathname}"]`) })
    .filter({ visible: true });

test("a wrong certificate blocks the shipment until an approver releases the right one", async ({
  page,
}) => {
  await signIn(page, "OPERATOR");
  await page.getByLabel("Product code").filter({ visible: true }).fill("C1006");
  await page.getByLabel("Batch").filter({ visible: true }).fill("019176");
  await page.getByRole("button", { name: "Create shipment" }).filter({ visible: true }).click();
  await expect(badge(page, "Awaiting certificate")).toBeVisible();
  const shipmentUrl = page.url();

  // Certificate A is for another batch of the same product.
  await upload(page, "duchefa-c1006-6562.pdf");
  await expect(badge(page, "Blocked")).toBeVisible();
  await expect(shown(page, "Does not match", true)).toBeVisible();
  await expect(shown(page, "Batch on certificate: 018381")).toBeVisible();
  await expect(shown(page, "Simulated delivery")).toBeVisible();
  await expect(page.getByRole("button", { name: /release/i }).filter({ visible: true })).toHaveCount(0);

  // The list reflects the new state, and the shipment opens from it.
  await page.getByRole("link", { name: "All shipments" }).filter({ visible: true }).click();
  await expect(listRow(page, shipmentUrl)).toContainText("Blocked");
  await listRow(page, shipmentUrl).getByRole("link").click();

  await page.getByRole("button", { name: "Confirm correction request" }).filter({ visible: true }).click();
  await expect(badge(page, "Correction requested")).toBeVisible();

  // Certificate B is the right one.
  await upload(page, "duchefa-c1006-6923.pdf");
  await expect(badge(page, "Eligible for release")).toBeVisible();
  await expect(shown(page, "Does not match", true)).toHaveCount(0);
  await expect(shown(page, "Only an approver can release this shipment.")).toBeVisible();
  await expect(page.getByRole("button", { name: /release/i }).filter({ visible: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Sign out" }).filter({ visible: true }).click();
  await page.waitForURL("**/login");
  await signIn(page, "APPROVER");
  await expect(listRow(page, shipmentUrl)).toContainText("Eligible for release");
  await listRow(page, shipmentUrl).getByRole("link").click();
  await page.getByRole("button", { name: "Approve release" }).filter({ visible: true }).click();
  await expect(badge(page, "Released")).toBeVisible();
  await expect(shown(page, "Released by approver")).toBeVisible();
  await expect(shown(page, "Shipment released")).toBeVisible();
  await page.screenshot({ path: "test-results/released.png", fullPage: true });
  await page.getByRole("link", { name: "All shipments" }).filter({ visible: true }).click();
  await expect(listRow(page, shipmentUrl)).toContainText("Released");
});
