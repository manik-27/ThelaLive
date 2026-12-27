import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
for (const [role, heading] of Object.entries({
  customer: "Market",
  vendor: "Inventory",
  admin: "Desk",
})) {
  test(role + " local email links", async ({ page }) => {
    for (const purpose of ["verify", "reset"]) {
      const email = role + "-" + purpose + "@example.invalid";
      const fragment = await readFile(
        join(process.env.THELA_TEST_MAIL!, email),
        "utf8",
      );
      const reset = purpose === "reset";
      const password = reset
        ? crypto.randomUUID()
        : process.env.THELA_TEST_PASSWORD!;
      await page.goto("/" + fragment);
      await page
        .getByLabel(reset ? "New password" : "Current password", {
          exact: true,
        })
        .fill(password);
      expect(new URL(page.url()).hash).toBe("");
      if (reset) await page.getByLabel("Confirm new password").fill(password);
      await page
        .getByRole("button", {
          name: reset ? "Reset password" : "Confirm email",
          exact: true,
        })
        .click();
      await expect(page.getByRole("status")).toContainText(
        reset ? "Password reset." : "Email verified.",
      );
      await page.getByRole("button", { name: "Return to ThelaLive" }).click();
      await page
        .getByRole("button", {
          name: role[0].toUpperCase() + role.slice(1),
          exact: true,
        })
        .click();
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(
        page.getByRole("heading", { name: heading, exact: true }),
      ).toBeVisible();
      await page.context().clearCookies();
      await page.goto("about:blank");
    }
  });
}
