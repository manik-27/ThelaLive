import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { issueLink } from "../src/server/mail";
import { database } from "../src/server/database";
import { authenticate } from "../src/server/auth";
async function main() {
  if (process.env.THELA_DATABASE_URL)
    throw Error("Refusing to seed a hosted database");
  if (!process.env.THELA_DATA_DIR || !process.env.THELA_TEST_PASSWORD)
    throw Error("Use the Playwright test runner");
  const db = await database();
  try {
    await authenticate(db, "register", {
      email: "verified-shopper@example.invalid",
      password: process.env.THELA_TEST_PASSWORD!,
      role: "customer",
      name: "Market shopper",
    });
    await db.query(
      "update users set email_verified=true where email='verified-shopper@example.invalid'",
    );
    await authenticate(db, "register", {
      email: "desk@example.invalid",
      password: process.env.THELA_TEST_PASSWORD!,
      role: "customer",
      name: "Review desk",
    });
    await db.query(
      "update users set role='admin' where email='desk@example.invalid'",
    );
    for (const role of ["customer", "vendor", "admin"]) {
      for (const purpose of ["verify", "reset"] as const) {
        const email = role + "-" + purpose + "@example.invalid";
        await authenticate(db, "register", {
          email,
          role: role === "admin" ? "customer" : role,
          name: "Link test",
          password: process.env.THELA_TEST_PASSWORD!,
        });
        const {
          rows: [{ id }],
        } = await db.query<{ id: string }>(
          "update users set role=$1,email_verified=$2 where email=$3 returning id",
          [role, purpose === "reset", email],
        );
        await issueLink(db, email, purpose, id, async (_, action, secret) => {
          await writeFile(
            join(process.env.THELA_TEST_MAIL!, email),
            "#" + action + "=" + secret,
            { mode: 0o600 },
          );
        });
      }
    }
  } finally {
    await db.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
