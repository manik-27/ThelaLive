import { test, expect } from "@playwright/test";
test("mobile deals, wishlist, language, scheduled list, saved walk and collection", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 824 });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = (name: string) => button(name).click();
  await page.goto("/demo/index.html");
  await expect(page.locator(".shopNav button")).toHaveCount(4, {
    timeout: 15000,
  });
  await click("Search");
  await expect(page.locator(".map")).toHaveCount(0);
  await page.getByRole("searchbox").fill("Rose");
  await page.locator(".stallCard").first().click();
  await expect(page.locator(".goods")).toHaveCount(5);
  await page.goBack();
  await expect(page.locator(".stallCard")).toHaveCount(1);
  await expect(page.getByRole("searchbox")).toHaveValue("Rose");
  await click("Home");
  await click("Sunset Deals");
  const goods = page.locator(".goods");
  await expect(goods.first()).toBeVisible();
  expect(await goods.count()).toBeGreaterThan(1);
  await expect(goods.locator("del")).toHaveCount(await goods.count());
  await goods.first().locator(".heart").click();
  await expect(goods.first().locator(".heart")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("Sunset Deals");
  await expect(button("Sunset Deals")).toHaveAttribute("aria-pressed", "false");
  await click("Profile");
  await expect(page.getByText("No active holds")).toBeVisible();
  const lang = page.locator(".demoProfile select");
  for (const value of ["1", "2"]) {
    await lang.selectOption(value);
    await expect(page.locator(".shopNav button").first()).toHaveText(
      value === "1" ? "होम" : "ಮುಖಪುಟ",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  }
  await page.reload();
  await expect(button("ಮುಖಪುಟ")).toBeVisible({ timeout: 12000 });
  await click("ಪ್ರೊಫೈಲ್");
  await lang.selectOption("0");
  await page.getByText("Your Wishlist · 1").click();
  await page.locator(".demoProfile details button").first().click();
  await expect(page.getByText("Your Wishlist · 0")).toBeVisible();
  await click("Shopping list");
  await page.locator(".schedule input[type=checkbox]").check();
  await click("Publish list");
  await expect(button("Cancel window")).toBeVisible();
  await expect(
    page.getByText(/Nearby · Rose Street Greens/).first(),
  ).toBeVisible();
  await click("View stock →");
  await expect(page.getByRole("searchbox")).toHaveValue("Rose Street Greens");
  await click("Shopping list");
  await click("Cancel window");
  await page.getByText("Paste shopping list").click();
  await page.locator(".walkStart textarea").fill("Carrots 1 kg");
  await click("Import list");
  await expect(button("Remove Carrots")).toBeVisible();
  await page
    .locator(".walkStart select")
    .selectOption({ label: "College to Metro" });
  await click("Start Walking to Metro");
  await expect(page.locator(".journey .map canvas")).toBeVisible();
  await click("Stop walk");
  await page
    .locator(".walkStart select")
    .selectOption({ label: "College to Home" });
  await click("Start Walking Home");
  const walk = page.locator(".journey");
  await expect(walk.locator(".myPoint")).toBeVisible();
  await expect(walk.locator(".pin")).toHaveCount(1);
  await expect(walk).toContainText("Rose Street Greens");
  const here = () => walk.locator(".myPoint").getAttribute("style");
  const old = await here();
  await expect.poll(here).not.toBe(old);
  await click("Follow me · OFF");
  await expect(button("Follow me · ON")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("Pause");
  await click("Resume");
  await walk.getByText("Add to Cart").first().click();
  await page.locator(".cartBar").click();
  await page.locator(".confirmHold").click();
  await expect(page.locator(".codeCard code")).toBeVisible();
  await expect(page.locator(".orderMap .myPoint")).toBeVisible();
  await click("Replay");
  await click("Profile");
  await expect(page.getByText("Active holds · 1")).toBeVisible();
});
test("consented item request reaches a simulated vendor and visit agreement holds no stock", async ({
  page,
}) => {
  await page.goto("/demo/index.html");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const role = async (name: string) => {
    if (!(await page.getByLabel("Demo role").isVisible()))
      await page.locator(".more").click();
    await page.getByLabel("Demo role").selectOption(name);
    await expect(page.locator(".market-label").first()).toContainText(name);
  };
  await page.locator(".needNow").click();
  await page.locator(".discovery input[name=name]").fill("Tomatoes");
  await page.locator(".discovery input[type=checkbox]").check();
  await click("Create request");
  await expect(
    page.getByText(/Nearby · Rose Street Greens/).first(),
  ).toBeVisible();
  await expect(page.getByText(/Visit requested/).first()).toBeVisible();
  await role("vendor");
  if (
    !(await page
      .getByRole("button", { name: "Requests", exact: true })
      .isVisible())
  )
    await page.locator(".more").click();
  await click("Requests");
  await click("Accept");
  await role("customer");
  await page.locator(".needNow").click();
  await expect(page.getByText(/Visit agreed/).first()).toBeVisible();
  await click("Profile");
  await expect(page.getByText("No active holds")).toBeVisible();
});
