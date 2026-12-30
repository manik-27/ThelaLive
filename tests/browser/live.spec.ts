import { test, expect, type BrowserContext, type Page } from "@playwright/test";
test("live vendor verification, inventory, negotiation, pickup and complaint review", async ({
  browser,
  baseURL,
}) => {
  const context = () =>
    browser.newContext({
      baseURL,
      permissions: ["geolocation"],
      geolocation: { latitude: 12.922, longitude: 77.499 },
    });
  const contexts: BrowserContext[] = await Promise.all([
    context(),
    context(),
    context(),
  ]);
  const [buyer, seller, desk] = await Promise.all(
    contexts.map((c) => c.newPage()),
  );
  const password = crypto.randomUUID();
  const unique = crypto.randomUUID();
  const register = async (p: Page, role: string, name: string) => {
    await p.goto("/");
    await p.getByRole("button", { name: "Vendor", exact: true }).click();
    await p.getByRole("button", { name: "Create new account" }).click();
    await p.getByLabel("Name", { exact: true }).fill(name);

    await p.getByLabel("Email").fill(role + unique + "@example.invalid");
    await p.getByLabel("Password").fill(password);
    await p.getByRole("button", { name: "Create account" }).click();
    await expect(p.getByRole("button", { name: "Sign out" })).toBeVisible();
  };
  try {
    await register(seller, "vendor", "Garden Cart");
    await seller.getByLabel("Operating area").fill("Station Road");
    await seller
      .getByRole("button", { name: "Apply for verification" })
      .click();
    await expect(seller.getByText("Verification · pending")).toBeVisible();
    await desk.goto("/");
    await desk.getByRole("button", { name: "Admin", exact: true }).click();
    await desk.getByLabel("Email").fill("desk@example.invalid");
    await desk.getByLabel("Password").fill(process.env.THELA_TEST_PASSWORD!);
    await desk.getByRole("button", { name: "Sign in", exact: true }).click();
    const v = desk
      .locator("article")
      .filter({ has: desk.getByRole("heading", { name: "Garden Cart" }) });
    await v.getByLabel("Reason").fill("Review shop identity in person");
    await v.getByRole("button", { name: "Review", exact: true }).click();
    await expect(v).toContainText("approved");
    await seller.reload();
    await seller.getByRole("button", { name: "Share location" }).click();
    await expect(seller.getByText(/Online · Keep/)).toBeVisible();
    await seller.getByLabel("Name", { exact: true }).fill("Carrots");
    await seller.getByLabel("Price", { exact: true }).fill("32");
    await seller.getByLabel("Quantity", { exact: true }).fill("7");
    await seller
      .getByRole("button", { name: "Add product", exact: true })
      .click();
    await expect(
      seller.getByRole("heading", { name: /Carrots/ }),
    ).toBeVisible();
    await expect(seller.getByText(/Insufficient history/)).toBeVisible();
    await seller.getByText("Current lot photo and time").click();
    await seller
      .getByLabel("Current lot photo", { exact: true })
      .setInputFiles({
        name: "lot.png",
        mimeType: "image/png",
        buffer: await seller
          .evaluate(() => {
            const c = document.createElement("canvas");
            c.width = 10;
            c.height = 10;
            return c.toDataURL().split(",")[1];
          })
          .then((s) => Buffer.from(s, "base64")),
      });
    await seller.getByRole("button", { name: "Publish lot" }).click();
    await expect(seller.getByText(/Recorded/).first()).toBeVisible();
    await buyer.goto("/");
    await buyer.getByRole("button", { name: /Live Marketplace/ }).click();
    await buyer.locator(".stallCard").first().click();
    await expect(buyer.getByText(/7 available/)).toBeVisible();
    await buyer.getByRole("button", { name: "Find nearby vendors" }).click();
    await expect(buyer.getByText(/Approximate estimates from/)).toBeVisible();
    await buyer.route("https://tile.openstreetmap.org/**", (route) =>
      route.abort(),
    );
    await buyer.getByText("Radar map").click();
    await expect(buyer.locator(".diagram")).toBeVisible({ timeout: 13000 });
    await buyer.getByRole("button", { name: "Sign in to reserve" }).click();
    await buyer.getByLabel("Email").fill("verified-shopper@example.invalid");
    await buyer.getByLabel("Password").fill(process.env.THELA_TEST_PASSWORD!);
    await buyer.getByRole("button", { name: "Sign in", exact: true }).click();
    const click = (name: string) =>
      buyer.getByRole("button", { name, exact: true }).click();
    await expect(buyer.getByRole("searchbox")).toHaveValue("Carrots");
    await click("Shop by Vendor");
    await buyer.locator(".stallCard").first().click();
    await buyer.getByRole("button", { name: "← Back to results" }).click();
    await click("Shop by Item");
    await buyer.getByPlaceholder("Product, vendor or category").fill("Carrots");
    await expect(buyer.getByText(/Vendor-provided lot photo/)).toBeVisible();
    await click("Save to shopping list");
    await expect(buyer.getByText(/Saved to shopping list/)).toBeVisible();
    await click("Add to Cart");
    await click("Increase Carrots");
    await buyer.locator(".cartBar").click();
    await expect(buyer.getByText("Subtotal ₹64")).toBeVisible();
    await click("← Back to market");
    await expect(
      buyer.getByPlaceholder("Product, vendor or category"),
    ).toHaveValue("Carrots");
    await buyer.locator(".brandHome").click();
    await click("Cart");
    await click("Estimate walk with my location");
    await expect(buyer.getByText(/Approximate location in use/)).toBeVisible();
    await click("Confirm hold · ₹64");
    const code = await buyer.locator(".notice code").innerText();
    await expect(buyer.getByText(/Server status.*left/)).toBeVisible();
    await click("← Back to market");
    await buyer.locator(".stallCard").first().click();
    await buyer.locator("summary").filter({ hasText: "Request visit" }).click();
    await buyer.getByLabel("Public meeting point").fill("Station gate");
    await buyer.getByRole("button", { name: "Request visit" }).click();
    await expect(buyer.getByRole("status")).toHaveText("Saved");
    await seller.reload();
    await seller.getByRole("button", { name: "Requests", exact: true }).click();
    await seller.getByLabel("Amount ₹").fill("12");
    await seller.getByRole("button", { name: "Counteroffer" }).click();
    await expect(seller.locator("article")).toContainText("countered");
    await buyer.reload();
    await buyer.getByRole("button", { name: "Requests", exact: true }).click();
    await buyer.getByRole("button", { name: "Accept", exact: true }).click();
    await expect(buyer.locator("article")).toContainText(
      "accepted · Incentive ₹12",
    );
    await seller.getByRole("button", { name: "Pickups", exact: true }).click();
    await seller.getByRole("button", { name: "Accept", exact: true }).click();
    await expect(seller.getByLabel("Pickup code")).toBeVisible();
    await buyer.reload();
    await click("Pickups");
    await buyer.getByText(/Inspect Carrots/).click();
    await buyer.getByLabel("New quantity").fill("1");
    await buyer.getByLabel(/Agreed unit price/).fill("30");
    await click("Propose change");
    await expect(buyer.getByText(/Proposed for/)).toBeVisible();
    await seller.reload();
    await seller.getByRole("button", { name: "Pickups", exact: true }).click();
    await seller.getByRole("button", { name: "Agree and update hold" }).click();
    await expect(seller.locator("article")).toContainText("Items ₹30");
    await seller.getByLabel("Pickup code").fill("incorrect");
    await seller.getByRole("button", { name: "Complete", exact: true }).click();
    await expect(
      seller.getByText(/Check acceptance and pickup code/),
    ).toBeVisible();
    await seller.getByLabel("Pickup code").fill(code);
    await seller.getByRole("button", { name: "Complete", exact: true }).click();
    await expect(seller.locator("article")).toContainText("completed");
    await buyer.reload();
    await buyer.getByRole("button", { name: "Pickups", exact: true }).click();
    await buyer.getByText("Pickup feedback").click();
    await buyer.getByLabel("What happened?").fill("Price label unclear");
    await buyer.getByRole("button", { name: "Submit complaint" }).click();
    await expect(buyer.getByRole("status")).toContainText("Saved");
    await desk.reload();
    await desk.getByRole("button", { name: "Cases", exact: true }).click();
    await desk
      .getByLabel("Decision and reason")
      .fill("Reviewed label with vendor");
    await desk.getByRole("button", { name: "Resolve case" }).click();
    await expect(desk.locator("article")).toContainText(
      "Reviewed label with vendor",
    );
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});
