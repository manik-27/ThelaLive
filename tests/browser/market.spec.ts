import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
test("standalone demo with live API blocked, three roles and reset", async ({
  page,
}) => {
  let attempts = 0;
  await page.route("**/api/**", (r) => {
    attempts++;
    return r.abort();
  });
  await page.goto("/demo/index.html");
  await expect(
    page.getByRole("heading", { name: "Market", exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await mkdir("docs/screenshots", { recursive: true });
  await page.screenshot({
    path: "docs/screenshots/customer-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page
    .locator("section.panel")
    .filter({ has: page.getByRole("heading", { name: "Rose Street Greens" }) })
    .getByRole("button", { name: "Reserve for 15 minutes" })
    .first()
    .click();
  await expect(page.getByRole("status")).toContainText("Pickup code");
  const code = (await page.getByRole("status").innerText()).split(" ")[2];
  await page.getByLabel("Demo role").selectOption("vendor");
  await expect(
    page.getByRole("heading", { name: "Inventory", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "docs/screenshots/vendor-mobile.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Pickups", exact: true }).click();
  const h = page.locator("article").first();
  await h.getByRole("button", { name: "Accept", exact: true }).click();
  await h.getByLabel("Pickup code").fill(code);
  await h.getByRole("button", { name: "Complete", exact: true }).click();
  await expect(h).toContainText("completed");
  await page.getByLabel("Demo role").selectOption("admin");
  await page.setViewportSize({ width: 1280, height: 820 });
  await expect(page.getByRole("heading", { name: "Desk" })).toBeVisible();
  await page.screenshot({
    path: "docs/screenshots/admin-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Cases", exact: true }).click();
  await page.getByLabel("Decision and reason").fill("Reviewed receipt");
  await page.getByRole("button", { name: "Resolve case" }).click();
  await expect(page.locator("article")).toContainText("Reviewed receipt");
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Market", exact: true }),
  ).toBeVisible();
  expect(attempts).toBe(0);
});
test("live registration, private list persistence and logout", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create new account" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Test shopper");
  await page.getByLabel("Email").fill(crypto.randomUUID() + "@example.invalid");
  await page.getByLabel("Password").fill(crypto.randomUUID());
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("button", { name: "Walking", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Cucumber");
  await page.getByRole("button", { name: "Add item" }).click();
  await expect(page.getByText("Cucumber")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Walking", exact: true }).click();
  await expect(page.getByText("Cucumber")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
test("static artifact on its own origin, localized hold and map controls", async ({
  page,
}) => {
  const { readFile } = await import("node:fs/promises");
  let backendCalls = 0;
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.host !== "portfolio.example" || url.pathname.startsWith("/api/")) {
      backendCalls++;
      return route.abort();
    }
    const file = url.pathname.slice(1);
    if (!/^[a-zA-Z0-9.-]+$/.test(file)) return route.abort();
    const mime: Record<string, string> = {
      html: "text/html",
      js: "text/javascript",
      css: "text/css",
      wasm: "application/wasm",
      png: "image/png",
    };
    try {
      await route.fulfill({
        body: await readFile("public/demo/" + file),
        contentType: mime[file.split(".").pop()!] || "application/octet-stream",
      });
    } catch {
      await route.fulfill({ status: 404, body: "" });
    }
  });
  await page.goto("https://portfolio.example/index.html");
  await expect(
    page.getByRole("heading", { name: "Market", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Language").selectOption("1");
  await expect(
    page.getByRole("button", { name: "15 मिनट के लिए रोकें" }).first(),
  ).toBeVisible();
  await page.getByLabel("Language").selectOption("2");
  await expect(
    page.getByRole("button", { name: "15 ನಿಮಿಷ ಕಾಯ್ದಿರಿಸಿ" }).first(),
  ).toBeVisible();
  await page.getByLabel("Language").selectOption("3");
  await expect(
    page.getByRole("button", { name: "15 நிமிடங்கள் முன்பதிவு செய்யவும்" }).first(),
  ).toBeVisible();
  await page.locator("summary").filter({ hasText: "Radar map" }).click();
  await expect(page.locator(".map canvas")).toBeVisible();
  await page.getByRole("link", { name: "Screenshot walkthrough" }).click();
  await expect(
    page.getByRole("heading", { name: "ThelaLive market walkthrough" }),
  ).toBeVisible();
  expect(backendCalls).toBe(0);
});
