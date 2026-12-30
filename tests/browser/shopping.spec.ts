import { test, expect } from "@playwright/test";
test("mobile repeat, comparison, correction and inventory draft", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechRecognition", { value: undefined });
    Object.defineProperty(window, "webkitSpeechRecognition", {
      value: undefined,
    });
  });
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
  await page.getByLabel("Fri", { exact: true }).check();
  await click("Save alert");
  await click("Pause alert");
  await click("Resume alert");
  await click("Remove alert");
  await click("Home");
  await page
    .locator(".stallCard")
    .filter({ hasText: "Metro Road Kirana" })
    .click();
  const shop = page
    .locator(".goods")
    .filter({ has: page.getByRole("heading", { name: "Tomatoes" }) });
  await shop.getByText("Compare pickup prices").click();
  await expect(shop).toContainText("₹26 pickup");
  await click("Set cart to 1 kg from Rose Street Greens");
  await click("Cart");
  await click("Confirm demo hold · ₹26");
  const code = await page.locator(".notice code").innerText();
  await role("vendor");
  await page.getByText(/Suggested stops/).click();
  await expect(page.getByText(/100% coverage/)).toBeVisible();
  await click("Dictate inventory");
  await expect(
    page.getByText(/On-device voice input unavailable/),
  ).toBeVisible();
  await page.getByPlaceholder("Tomatoes 5 kg 40").fill("Onions 5 kg 40");
  await expect(page.getByLabel("Quantity", { exact: true })).toHaveValue("5");
  await expect(
    page
      .locator("form:has(input[name=stock])")
      .getByLabel("Price", { exact: true }),
  ).toHaveValue("40");
  await expect(page.getByRole("heading", { name: /onions/i })).toHaveCount(0);
  await click("Pickups");
  const line = page.locator("article").filter({ hasText: "Tomatoes" }).first();
  await line.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(line).toContainText("accepted");
  await role("customer");
  await click("Pickups");
  await page.getByText(/Inspect Tomatoes/).click();
  await page.getByLabel("New quantity").fill("2");
  await page.getByLabel(/Agreed unit price/).fill("24");
  await click("Propose change");
  await expect(page.getByText(/Proposed for/)).toBeVisible();
  await role("vendor");
  await click("Pickups");
  await click("Agree and update hold");
  await expect(line).toContainText("Items ₹48");
  await line.getByLabel("Pickup code").fill(code);
  await click("Complete");
  await expect(line).toContainText("completed");
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
});
test("local speech adapter handles denial and editable Kannada result", async ({
  page,
}) => {
  await page.addInitScript(() => {
    class Speech {
      processLocally = false;
      lang = "";
      onerror = () => {};
      onresult = (_e: unknown) => {
        void _e;
      };
      abort() {}
      start() {
        if (!this.processLocally || this.lang !== "kn-IN") {
          queueMicrotask(() => this.onerror());
          return;
        }
        queueMicrotask(() =>
          this.onresult({ results: [[{ transcript: "ಟೊಮೇಟೊ ಐದು ಕೆಜಿ ೪೦" }]] }),
        );
      }
    }
    Object.defineProperty(window, "SpeechRecognition", { value: Speech });
  });
  await page.goto("/demo/index.html");
  await page.getByLabel("Demo role").selectOption("vendor");
  const speak = page.getByRole("button", { name: "Dictate inventory" });
  await speak.click();
  await expect(page.getByText(/permission denied/)).toBeVisible();
  await page.getByLabel("Language").selectOption("2");
  await speak.click();
  const form = page.locator('form:has(input[name="stock"])');
  await expect(form.locator('[name="price"]')).toHaveValue("40");
  await expect(form.locator('[name="stock"]')).toHaveValue("5");
  await form.locator('[name="price"]').fill("35");
  await expect(form.locator('[name="price"]')).toHaveValue("35");
});
