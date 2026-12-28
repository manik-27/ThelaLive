import { test, expect } from "@playwright/test";
test("guest isolation and verified access", async ({ request, baseURL }) => {
  const post = (action: string, fields: Record<string, string | number>) =>
    request.post("/api/market", {
      headers: { origin: baseURL! },
      data: { action, fields },
    });
  expect((await post("hold", { id: 1, qty: 1 })).status()).toBe(401);
  expect((await post("checkout", { lines: "[]" })).status()).toBe(401);
  const f = {
    name: "Local",
    email: crypto.randomUUID() + "@example.invalid",
    password: crypto.randomUUID(),
  };
  expect((await post("register", { ...f, role: "admin" })).ok()).toBeFalsy();
  expect(
    (await post("register", { ...f, role: "customer" })).ok(),
  ).toBeTruthy();
  expect((await post("hold", { id: 1, qty: 1 })).status()).toBe(403);
  expect((await post("checkout", { lines: "[]" })).status()).toBe(403);
  expect((await post("login", { ...f, role: "admin" })).ok()).toBeFalsy();
  const results = await Promise.all(
    Array.from({ length: 12 }, () => request.get("/api/market?view=catalog")),
  );
  for (const r of results) expect(await r.json()).toEqual({ listings: [] });
});
test("mobile entry, sample market, map and offline cache", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByText("Admin", { exact: true }).click();
  await expect(page.getByText("Create new account")).toHaveCount(0);
  await page.getByText(/Install ThelaLive app/).click();
  await expect(page.getByText(/iPhone/)).toBeVisible();
  await page.getByText("Close", { exact: true }).click();
  await page.getByText(/Continue as guest/).click();
  await expect(page.locator(".shelves article")).toHaveCount(25);
  const guest = page.getByRole("navigation", { name: "Guest shortcuts" });
  await guest.getByRole("button", { name: "Cart" }).click();
  await expect(page.getByText("Sign in for cart")).toBeVisible();
  await page.getByText("Keep browsing").click();
  await guest.getByRole("button", { name: "Search" }).click();
  await expect(page.getByLabel("Search market")).toBeFocused();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  await page.getByText("Sunset deals", { exact: true }).click();
  await expect(page.locator(".shelves article").first()).toContainText("₹32");
  await page.getByText("All", { exact: true }).click();
  await page.getByLabel("Search market").fill("mint");
  await expect(page.locator(".shelves article")).toHaveCount(1);
  await page.getByLabel("Search market").clear();
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
  await page.getByText("Vendor map").click();
  await expect(page.locator(".diagram")).toBeVisible({ timeout: 12000 });
  await expect(page.locator("button.pin")).toHaveCount(10);
  await page.getByRole("button", { name: "Open Mango Lane" }).click();
  await expect(page.getByRole("heading", { name: "Mango Lane" })).toBeVisible();
  await page.getByText("Play sample routes").click();
  const marker = page.getByRole("button", { name: "Open Mango Lane" });
  await expect(marker).toHaveAttribute("aria-pressed", "true");
  const start = (await marker.boundingBox())!.x;
  await expect
    .poll(async () => Math.abs((await marker.boundingBox())!.x - start))
    .toBeGreaterThan(1);
  await page.getByText("Pause routes").click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/Offline sample/)).toBeVisible();
  expect(
    await page.evaluate(async () => {
      const c = await caches.open("thela-offline-2");
      return (await c.keys()).every((r) =>
        /^\/(produce\/\d+\.webp|offline\.html)$/.test(new URL(r.url).pathname),
      );
    }),
  ).toBe(true);
  await expect(page.locator("article")).toHaveCount(25);
  await page.getByText(/Offline vendor map/).click();
  await page.getByRole("button", { name: "Open Mango Lane" }).click();
  await expect(page.locator("article:visible")).toHaveCount(2);
});
test("demo shopper tracking, basket and scoped reports", async ({ page }) => {
  await page.goto("/demo/index.html");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 10000 });
  await click("Explore sample market");
  await expect(page.locator(".shelves article")).toHaveCount(25);
  await click("Back to demo");
  await click("Walking");
  await expect(page.getByText(/Nearby basket/)).toBeVisible();
  await click("Pickups");
  await expect(page.getByText(/Waiting for vendor/)).toBeVisible();
  for (const role of ["vendor", "admin"]) {
    await page.getByLabel("Demo role").selectOption(role);
    await click("Analytics");
    await click("Sales");
    await expect(page.getByText(/All completed pickups/)).toBeVisible();
    await click("At risk");
    await expect(page.getByText(/Actual waste/)).toBeVisible();
    if (role === "admin")
      await page
        .getByLabel("Filter by vendor")
        .selectOption({ label: "Rose Street Greens" });
    await expect(page.locator("meter")).toHaveCount(2);
  }
});
test("signed-in sample stays separate from customer list and stock", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByLabel("Email", { exact: true })
    .fill("verified-shopper@example.invalid");
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.THELA_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator(".shelves article")).toHaveCount(25);
  await expect(page.getByText(/Practice checkout only/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Reserve|Add item/ }),
  ).toHaveCount(0);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Vegetables");
  await page.getByLabel("Search market").fill("Tomatoes");
  await click("The Red Cart →");
  await page
    .locator(".shelves article")
    .filter({ hasText: "Tomatoes" })
    .getByRole("button", { name: "Add to Cart" })
    .click();
  await click("Increase Tomatoes");
  await click("← Back to results");
  await expect(page.getByLabel("Search market")).toHaveValue("Tomatoes");
  await expect(
    page.getByRole("button", { name: "Vegetables" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.locator(".cartBar").click();
  await click("Decrease Tomatoes");
  await expect(page.getByText("Subtotal ₹32")).toBeVisible();
  await click("← Back to market");
  await page.locator(".brandHome").click();
  await click("Cart");
  await click("Confirm simulated pickup · ₹32");
  await expect(page.locator(".practice code")).toBeVisible();
  await expect(page.locator("header")).toContainText("SAMPLE PICKUPS");
  await click("Simulate collection");
  await expect(page.getByText(/Simulated pickup complete/)).toBeVisible();
  await page.getByRole("button", { name: "Walking", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Basket Agent" }),
  ).toBeVisible();
  const data = await (await page.request.get("/api/market")).json();
  expect([data.items, data.products, data.holds]).toEqual([[], [], []]);
});
