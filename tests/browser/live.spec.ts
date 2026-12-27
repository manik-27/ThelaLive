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
    await buyer.goto("/");
    await buyer.getByLabel("Email").fill("verified-shopper@example.invalid");
    await buyer.getByLabel("Password").fill(process.env.THELA_TEST_PASSWORD!);
    await buyer.getByRole("button", { name: "Sign in", exact: true }).click();
    await buyer.getByRole("button", { name: "Reserve for 15 minutes" }).click();
    await expect(buyer.getByRole("status")).toContainText("Pickup code");
    const code = (await buyer.getByRole("status").innerText()).split(" ")[2];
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
