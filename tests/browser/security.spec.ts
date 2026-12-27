import { test, expect } from "@playwright/test";
for (const role of ["customer", "vendor", "admin"])
  test(role + " profile update and recovery", async ({ page }) => {
    const heading =
      role === "customer" ? "Market" : role === "vendor" ? "Inventory" : "Desk";
    const original = process.env.THELA_TEST_PASSWORD!;
    const initialEmail =
      role === "admin"
        ? "desk@example.invalid"
        : crypto.randomUUID() + "@example.invalid";
    const email = crypto.randomUUID() + "@example.invalid",
      next = crypto.randomUUID(),
      replacement = crypto.randomUUID();
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    const fill = (name: string, value: string) =>
      page.getByLabel(name, { exact: true }).fill(value);
    const login = async (email: string, password: string) => {
      await fill("Email", email);
      await fill("Password", password);
      await click("Sign in");
      await expect(
        page.getByRole("heading", { name: heading, exact: true }),
      ).toBeVisible();
    };
    const change = async (password: string) => {
      await page.locator("input[name=next]").fill(password);
      await fill("Confirm new password", password);
    };
    await page.goto("/");
    await click(role[0].toUpperCase() + role.slice(1));
    if (role === "admin") await login(initialEmail, original);
    else {
      await click("Create new account");
      await fill("Name", "Security check");

      await fill("Email", initialEmail);
      await fill("Password", original);
      await click("Create account");
      await expect(
        page.getByRole("heading", { name: heading, exact: true }),
      ).toBeVisible();
    }
    await click("Profile");
    await fill("Current password", crypto.randomUUID());
    await fill("New email", email);
    await fill("Confirm new email", email);
    await change(next);
    await click("Update credentials");
    await expect(page.locator("form").getByRole("alert")).toHaveText(
      "Current password incorrect",
    );
    await fill("Current password", original);
    await click("Update credentials");
    await expect(page.locator("code")).toHaveCount(4);
    const code = await page.locator("code").first().innerText();
    await click("I saved my codes · Sign in");
    await login(email, next);
    await click("Sign out");
    if (role === "admin") {
      await expect(page.getByText("Recover account")).toHaveCount(0);
      await click("Customer");
    }
    const reset = async () => {
      await click("Recover account");
      await fill("Sign-in email", email);
      await fill("Recovery code", code);
      await change(replacement);
      await click("Reset password");
    };
    await reset();
    await expect(page.getByRole("status")).toContainText("Password reset");
    await reset();
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "Invalid or expired",
    );
    await click("Back to sign in");
    if (role === "admin") await click("Admin");
    await login(email, replacement);
    await click("Profile");
    await fill("Current password", replacement);
    await click("Generate recovery codes only");
    await expect(page.locator("code")).toHaveCount(4);
  });

test("role changes close registration and keep recovery off Admin", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const recovery = button("Recover account");
  await page.goto("/");
  await expect(recovery).toBeVisible();
  for (const role of ["Vendor", "Customer"]) {
    await button(role).click();
    await recovery.click();
    await expect(
      page.getByLabel("Recovery code", { exact: true }),
    ).toBeVisible();
    await button("Back to sign in").click();
    await button("Create new account").click();
    await expect(recovery).toHaveCount(0);
    await button("Admin").click();
    await expect(button("Admin")).toHaveAttribute("aria-pressed", "true");
    await expect(button("Sign in")).toBeVisible();
    await expect(recovery).toHaveCount(0);
    await expect(page.getByLabel("Recovery code", { exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByText(/Create (new )?account/i)).toHaveCount(0);
  }
  await button("Vendor").click();
  await expect(recovery).toBeVisible();
});
