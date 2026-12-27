import EmbeddedPostgres from "embedded-postgres";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { database } from "../src/server/database";
import { authenticate } from "../src/server/auth";
async function run() {
  const password = crypto.randomUUID();
  const cluster = new EmbeddedPostgres({
    databaseDir: await mkdtemp(join(tmpdir(), "thela-browser-")),
    port: 56438,
    user: "postgres",
    password,
    persistent: false,
    autoRehydrateSymlinks: true,
    onLog: () => {},
  });
  await cluster.initialise();
  await cluster.start();
  try {
    delete process.env.THELA_DATA_DIR;
    process.env.THELA_DATABASE_URL =
      "postgresql://postgres:" + password + "@127.0.0.1:56438/postgres";
    process.env.THELA_TEST_PASSWORD = crypto.randomUUID();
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
        password: process.env.THELA_TEST_PASSWORD,
        role: "customer",
        name: "Review desk",
      });
      await db.query(
        "update users set role='admin' where email='desk@example.invalid'",
      );
    } finally {
      await db.close();
    }
    const runner = spawn(
      "node_modules/.bin/playwright",
      ["test", "live.spec.ts"],
      { stdio: "inherit", env: { ...process.env, THELA_NATIVE_BROWSER: "1" } },
    );
    process.exitCode = await new Promise<number>((resolve) =>
      runner.on("exit", (code) => resolve(code ?? 1)),
    );
  } finally {
    await cluster.stop();
  }
}
run().catch(() => {
  console.error("PostgreSQL browser check failed");
  process.exitCode = 1;
});
