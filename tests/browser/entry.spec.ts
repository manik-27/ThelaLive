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
  await expect(page.getByText(/No live stock/)).toBeVisible();
  await expect(page.locator(".pin")).toHaveCount(0);
  await context.grantPermissions([]);
  await page.getByRole("button", { name: "Find nearby vendors" }).click();
  await expect(page.getByText(/Location unavailable/)).toBeVisible({
    timeout: 11000,
  });
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByLabel("Search market")).toBeFocused();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/Offline sample/)).toBeVisible();
  expect(
    await page.evaluate(async () => {
      const c = await caches.open("thela-offline-3");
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
  await click("Shopping list");
  await expect(page.getByText(/Nearby basket/)).toBeVisible();
  await click("Pickups");
  await expect(page.getByText(/No reservations yet/)).toBeVisible();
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
    await expect(page.locator("meter").first()).toBeVisible();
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
  await expect(page.getByText(/No live stock/)).toBeVisible();
  await page.getByRole("link", { name: /Explore Demo/ }).click();
  await page
    .locator(".stallCard")
    .filter({ hasText: "Rose Street Greens" })
    .click();
  await page.getByRole("button", { name: "Add to Cart" }).first().click();
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await page.locator(".confirmHold").click();
  await expect(page.locator(".notice code")).toBeVisible();
  const data = await (await page.request.get("/api/market")).json();
  expect([data.items, data.products, data.holds]).toEqual([[], [], []]);
});
