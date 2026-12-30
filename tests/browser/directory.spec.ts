import { test, expect } from "@playwright/test";
test("direct recruiter entry, moving pins, offline reload, list and two intentional pickups", async ({
  page,
  context,
  baseURL,
}) => {
  await page.setViewportSize({ width: 360, height: 810 });
  const leaks: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (
      u.pathname.startsWith("/api/") ||
      (/^https?:/.test(u.protocol) && u.origin !== baseURL)
    )
      leaks.push(u.host);
  });
  await page.goto("/demo/index.html");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const pin = button("Open Fatima Fruits");
  await expect(pin).toBeVisible({ timeout: 12000 });
  const x = (await pin.boundingBox())!.x;
  await expect
    .poll(async () => Math.abs((await pin.boundingBox())!.x - x), {
      timeout: 11000,
    })
    .toBeGreaterThan(1);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".myPoint")).toBeVisible({ timeout: 12000 });
  await expect(page.locator(".map canvas")).toBeVisible();
  await expect(page.locator(".pin")).toHaveCount(12);
  await page.waitForTimeout(1200);
  await button("Open Rose Street Greens").click({ timeout: 8000 });
  await expect(page.locator(".goods")).toHaveCount(5);
  await expect(page.getByText(/Out of stock/)).toBeVisible();
  const goods = (name: string) =>
    page
      .locator(".goods")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  await goods("Carrots").getByText("Save to shopping list").click();
  await expect(goods("Carrots")).toContainText("Saved to shopping list");
  await button("Cart").click();
  await expect(page.getByText(/Your cart is empty/)).toBeVisible();
  await button("← Back to market").click();
  await goods("Tomatoes").getByText("Add to Cart").click();
  await button("Cart").click();
  await page.getByText("Other sellers").click();
  const swap = page.getByRole("button", { name: /Swap for Metro/ });
  page.once("dialog", (d) => d.dismiss());
  await swap.click();
  await expect(page.locator(".vendorGroup h3").first()).toContainText(
    "Rose Street",
  );
  page.once("dialog", (d) => d.accept());
  await swap.click();
  await expect(page.locator(".vendorGroup h3").first()).toContainText(
    "Metro Road",
  );
  await button("← Back to market").click();
  await button("Shop by Item").click();
  await page.getByRole("searchbox").fill("Bananas");
  page.once("dialog", (d) => d.dismiss());
  await goods("Bananas").getByText("Add to Cart").click();
  await expect(page.locator(".shopNav span")).toHaveText("1");
  page.once("dialog", (d) => d.accept());
  await goods("Bananas").getByText("Add to Cart").click();
  await button("Cart").click();
  await expect(page.locator(".vendorGroup")).toHaveCount(2);
  await page.locator(".confirmHold").click();
  await expect(page.locator(".notice code")).toHaveCount(2);
  await button("Cancel").first().click();
  await expect(page.locator(".notice code")).toHaveCount(1);
  expect(leaks).toEqual([]);
});
for (const width of [360, 390])
  test(
    "standalone sign-in shortcut and offline street controls " + width,
    async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        viewport: { width, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      try {
        await context.addInitScript(() => {
          const match = window.matchMedia.bind(window);
          window.matchMedia = (q) =>
            q === "(display-mode: standalone)"
              ? Object.assign(match("all"), {})
              : match(q);
          Object.defineProperty(navigator, "geolocation", {
            get() {
              throw Error("Unexpected location access");
            },
          });
        });
        const p = await context.newPage(),
          errors: string[] = [];
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("request", (r) => {
          const url = new URL(r.url());
          if (
            /^https?:/.test(url.protocol) &&
            (url.origin !== baseURL || url.pathname.startsWith("/api/"))
          )
            errors.push(url.pathname);
        });
        await p.goto("/#sign-in");
        const link = p
          .locator("#sign-in")
          .getByRole("link", { name: /Explore Demo/ });
        await expect(link).toBeInViewport();
        await p.screenshot({ path: "docs/preview/signin" + width + ".png" });
        await link.tap();
        await expect(p.locator(".myPoint")).toBeVisible({ timeout: 12000 });
        await expect(p.locator(".credit")).toContainText("OpenStreetMap");
        await p.evaluate(async () => {
          await navigator.serviceWorker.ready;
        });
        await context.setOffline(true);
        await p.reload();
        await expect(p.locator(".myPoint")).toBeVisible({ timeout: 12000 });
        const map = p.locator(".street.map"),
          shop = p.getByRole("button", { name: "Open Metro Road Kirana" });
        const initial = (await shop.boundingBox())!.x;
        const box = (await map.boundingBox())!;
        await p.mouse.move(box.x + 80, box.y + 110);
        await p.mouse.down();
        await p.mouse.move(box.x + 110, box.y + 124, { steps: 15 });
        await p.mouse.up();
        await expect
          .poll(async () => Math.abs((await shop.boundingBox())!.x - initial))
          .toBeGreaterThan(10);
        const zoom = async () => Number(await map.getAttribute("data-zoom"));
        await expect.poll(zoom).toBeGreaterThan(10);
        const before = await zoom();
        await p.locator(".maplibregl-ctrl-zoom-in").tap();
        await expect.poll(zoom).toBeGreaterThan(before + 0.5);
        await p.locator(".maplibregl-ctrl-zoom-out").tap();
        await expect.poll(zoom).toBeLessThan(before + 0.5);
        await p.getByRole("button", { name: "Open Fatima Fruits" }).tap();
        await expect
          .poll(async () => Number(await map.getAttribute("data-route")))
          .toBeGreaterThan(3);
        await p
          .getByRole("button", { name: /Fatima Fruits · View stock/ })
          .tap();
        await expect(p.getByRole("heading", { name: "Bananas" })).toBeVisible();
        await context.setOffline(false);
        await p.locator(".more").tap();
        await p.getByRole("link", { name: /Live sign in/ }).tap();
        await expect(link).toBeInViewport();
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    },
  );
