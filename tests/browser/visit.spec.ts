import { test, expect } from "@playwright/test";
test("independent mobile needs, visit quote, handoff, feedback and vendor plan", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/demo/index.html");
  const menu = async () => {
    await page.locator(".workhead").waitFor();
    if (!(await page.getByLabel("Demo role").isVisible()))
      await page.locator(".more").click();
  };
  const click = async (name: string) => {
    if (["Needs", "Pickups", "Requests", "Cases"].includes(name)) await menu();
    await page
      .getByRole("button", { name, exact: true })
      .click({ timeout: 9000 });
  };
  const role = async (user: string) => {
    await menu();
    await page.getByLabel("Demo role").selectOption(user);
    await expect(page.locator(".market-label").first()).toContainText(user);
  };
  await click("Needs");
  await page.getByText(/Needs alerts ·/).click();
  await page.getByLabel("Produce needed").fill("Tomatoes");
  await page.getByLabel("Use fictional point").check();
  await click("Save alert");
  await expect(page.getByText(/Nearby · Rose Street Greens/)).toBeVisible();
  await click("Search");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.getByRole("searchbox").fill("Tomatoes");
  await page
    .locator(".stallCard")
    .filter({ hasText: "Rose Street Greens" })
    .click();
  await page
    .locator(".goods")
    .filter({ has: page.getByRole("heading", { name: "Tomatoes" }) })
    .getByRole("button", { name: "Add to Cart" })
    .click();
  await expect(page.locator(".shopNav span")).toHaveText("1");
  await click("Home");
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await click("Cart");
  await page
    .getByRole("combobox", { name: "Collection" })
    .selectOption("visit");
  await page.getByLabel(/Safe meeting point/).fill("West gate");
  await page.getByLabel(/Share this description/).check();
  await click("Hold stock and request visit · ₹26");
  await expect(page.getByText(/Awaiting vendor quote/)).toBeVisible();
  await expect(page.locator(".notice code")).toBeVisible();
  await expect(page.getByText(/Simulated.*left/)).toBeVisible();
  await role("vendor");
  await expect(page.getByText(/synthetic sales history/)).toBeVisible();
  await expect(page.getByText(/estimated sales · Bring/).first()).toBeVisible();
  await page.getByLabel("Planning area").selectOption("Pattanagere Main Road");
  await expect(page.getByText(/Insufficient history/).first()).toBeVisible();
  await click("Requests");
  await expect(page.getByText("West gate")).toHaveCount(0);
  await page.getByLabel("Amount ₹").fill("18");
  await click("Counteroffer");
  await expect(
    page.getByText(/Waiting for customer confirmation/),
  ).toBeVisible();
  await role("customer");
  await click("Requests");
  await click("Confirm fee ₹18");
  await expect(page.getByText(/Visit agreed/)).toBeVisible();
  await click("Pickups");
  await expect(page.locator(".trip")).toContainText("Cart approaching");
  const pos = () =>
    page.locator(".orderMap .pin").first().getAttribute("style");
  const before = await pos();
  await expect.poll(pos).not.toBe(before);
  await expect(page.locator(".trip")).toContainText("Arrived in preview", {
    timeout: 16000,
  });
  await click("Replay");
  await expect(page.locator(".trip")).toContainText("Cart approaching");
  await role("vendor");
  await click("Requests");
  await expect(page.getByText("West gate")).toBeVisible();
  await click("I have arrived");
  await expect(page.getByText(/At meeting point/)).toBeVisible();
  await role("customer");
  await click("Pickups");
  const code = await page.locator(".notice code").innerText({ timeout: 5000 });
  await role("vendor");
  await click("Pickups");
  const pickup = page
    .locator("article")
    .filter({ hasText: "Tomatoes" })
    .first();
  await pickup.getByLabel("Pickup code").fill("wrong");
  await click("Complete");
  await expect(page.getByText(/Check acceptance/)).toBeVisible();
  await pickup.getByLabel("Pickup code").fill(code);
  await click("Complete");
  await expect(pickup).toContainText("completed");
  await pickup.getByText("Report a pickup issue").click();
  await pickup
    .getByLabel("Factual explanation")
    .fill("Simulated disputed item weight.");
  await pickup.getByRole("button", { name: "Submit report" }).click();
  await expect(pickup.getByText("Report a pickup issue")).toHaveCount(0);
  await role("customer");
  await click("Pickups");
  await pickup.getByText("Pickup feedback").click();
  await pickup.getByLabel(/Comments/).fill("Fresh tomatoes");
  await click("Rate vendor");
  await expect(pickup.getByLabel(/Comments/)).toHaveCount(0);
  await role("admin");
  await click("Cases");
  await expect(page.getByText(/Fresh tomatoes/)).toBeVisible();
  await expect(page.getByText(/Simulated disputed item weight/)).toBeVisible();
});
