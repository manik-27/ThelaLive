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
      email: "desk@example.invalid",
      password: process.env.THELA_TEST_PASSWORD!,
      role: "customer",
      name: "Review desk",
    });
    await db.query(
      "update users set role='admin' where email='desk@example.invalid'",
    );
  } finally {
    await db.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
