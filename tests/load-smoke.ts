import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { postgres } from "../src/server/postgres";
import { catalog } from "../src/market/catalog";
import { command, Rejected } from "../src/market/service";
import type { Actor } from "../src/market/model";

async function measure(
  label: string,
  count: number,
  parallel: number,
  job: (i: number) => Promise<"ok" | "stock conflict">,
) {
  const timings: number[] = [];
  let ok = 0,
    conflicts = 0,
    errors = 0,
    next = 0;
  await Promise.all(
    Array.from({ length: parallel }, async () => {
      while (next < count) {
        const i = next++,
          start = performance.now();
        try {
          if ((await job(i)) === "ok") ok++;
          else conflicts++;
        } catch {
          errors++;
        }
        timings.push(performance.now() - start);
      }
    }),
  );
  timings.sort((a, b) => a - b);
  const ms = (p: number) =>
    Number(timings[Math.ceil(p * count) - 1].toFixed(2));
  console.log({
    label,
    count,
    parallel,
    ok,
    conflicts,
    errors,
    p50ms: ms(0.5),
    p95ms: ms(0.95),
    p99ms: ms(0.99),
    maxMs: ms(1),
  });
  assert.equal(errors, 0);
  return { ok, conflicts };
}
async function main() {
  const password = crypto.randomUUID();
  const pg = new EmbeddedPostgres({
    databaseDir: await mkdtemp(join(tmpdir(), "thela-load-")),
    port: 56439,
    user: "postgres",
    password,
    persistent: false,
    autoRehydrateSymlinks: true,
    onLog: () => {},
  });
  await pg.initialise();
  await pg.start();
  const db = postgres(
    "postgresql://postgres:" + password + "@127.0.0.1:56439/postgres",
  );
  try {
    const now = Date.parse("2026-12-25T19:45:00+05:30");
    for (const f of [
      "db/001-market",
      "db/002-preferences",
      "db/003-recovery",
      "db/004-email",
      "db/005-needs","db/006-market","db/007-lists",
      "demo/seed",
    ])
      await db.transaction(async (tx) => {
        await tx.exec(await readFile(f + ".sql", "utf8"));
      });
    const buyers = (
      await db.query<Actor>(
        "insert into users(id,name,email,password,role,email_verified) select gen_random_uuid(),'Local',n||'@example.invalid','','customer',true from generate_series(1,32) n returning id,name,role,address",
      )
    ).rows;
    await db.query("update products set stock=1 where id=1");
    assert.equal((await catalog(db, now)).length, 3);
    await measure("catalog", 240, 12, async () => {
      assert.equal((await catalog(db, now)).length, 3);
      return "ok";
    });
    const outcome = await measure("last unit", 32, 16, async (i) => {
      try {
        await db.transaction((tx) =>
          command(tx, buyers[i], "hold", { id: 1, qty: 1 }, now),
        );
        return "ok";
      } catch (e) {
        if (
          e instanceof Rejected &&
          e.message === "Stock or vendor unavailable"
        )
          return "stock conflict";
        throw e;
      }
    });
    assert.deepEqual(outcome, { ok: 1, conflicts: 31 });
    assert.deepEqual(
      (
        await db.query(
          "select stock,(select count(*)::int from holds where product=1) as holds from products where id=1",
        )
      ).rows,
      [{ stock: 0, holds: 1 }],
    );
    console.log("Verified zero remaining units and exactly one hold.");
  } finally {
    await db.close();
    await pg.stop();
  }
}
main().catch((e) => {
  console.error(e.name, "local load smoke failed");
  process.exitCode = 1;
});
