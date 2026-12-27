import { catalog } from "../src/market/catalog";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { postgres } from "../src/server/postgres";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { authenticate, actor } from "../src/server/auth";
import { command, expire, snapshot } from "../src/market/service";
import type { Actor, Fields } from "../src/market/model";
test("PostgreSQL transactions, roles, sessions and moderation", async (t) => {
  const external = process.env.TEST_NATIVE_POSTGRES === "1";
  const password = crypto.randomUUID();
  const cluster = external
    ? new EmbeddedPostgres({
        databaseDir: await mkdtemp(join(tmpdir(), "thela-pg-")),
        port: 56437,
        user: "postgres",
        password,
        persistent: false,
        autoRehydrateSymlinks: true,
        onLog: () => {},
      })
    : undefined;
  if (cluster) {
    await cluster.initialise();
    await cluster.start();
  }
  const db = cluster
    ? postgres(
        "postgresql://postgres:" + password + "@127.0.0.1:56437/postgres",
      )
    : new PGlite();
  t.after(async () => {
    await db.close();
    await cluster?.stop();
  });
  const execute = (sql: string) => db.transaction((tx) => tx.exec(sql));
  await execute(await readFile("db/001-market.sql", "utf8"));
  await execute(await readFile("db/002-preferences.sql", "utf8"));
  await execute(await readFile("db/003-recovery.sql", "utf8"));
  await execute(await readFile("demo/seed.sql", "utf8"));
  await execute(await readFile("db/004-email.sql", "utf8"));
  assert.equal(
    (await db.query("select id from users where not email_verified")).rows
      .length,
    4,
  );
  const users = (await db.query<Actor>("select * from users order by id")).rows,
    [buyer, vendor, admin, other] = users;
  const now = Date.parse("2026-12-25T19:45:00+05:30");
  const act = (u: Actor, a: string, f: Fields) =>
    db.transaction((tx) => command(tx, u, a, f, now));
  const state = (u: Actor) => db.transaction((tx) => snapshot(tx, u, now));
  let code = "";
  await t.test("session expiry and role escalation", async () => {
    const f = {
      email: "test@example.invalid",
      name: "QA",
      role: "customer",
      password: crypto.randomUUID(),
    };
    await assert.rejects(authenticate(db, "register", { ...f, role: "admin" }));
    const token = await authenticate(db, "register", f);
    assert.equal(
      (await db.transaction((tx) => actor(tx, token)))?.role,
      "customer",
    );
    await assert.rejects(
      authenticate(db, "login", { ...f, password: crypto.randomUUID() }),
    );
    await execute("update sessions set expires=0");
    assert.equal(await db.transaction((tx) => actor(tx, token)), undefined);
    await assert.rejects(
      act(buyer, "moderate", {
        vendor: vendor.id,
        status: "approved",
        reason: "x",
      }),
    );
  });
  await t.test("public listings and account isolation", async () => {
    const listings = await catalog(db, now);
    assert.equal(listings.length, 3);
    assert.equal(listings.find((x) => x.id === 1)?.discount, 35);
    assert.ok(
      listings.every((x) => !("email" in x || "address" in x || "vendor" in x)),
    );
    await db.query("update users set disabled=true where id=$1", [vendor.id]);
    assert.equal((await catalog(db, now)).length, 1);
    await db.query("update users set disabled=false where id=$1", [vendor.id]);
  });
  await t.test("concurrent last stock and cancellation", async () => {
    const result = await Promise.allSettled(
      Array.from({ length: 16 }, () => act(buyer, "hold", { id: 1, qty: 14 })),
    );
    assert.equal(result.filter((r) => r.status === "fulfilled").length, 1);
    const h = (await state(buyer)).holds[0];
    await assert.rejects(act(other, "reject", { id: h.id }));
    await act(buyer, "cancel", { id: h.id });
    assert.equal(
      (await state(buyer)).products.find((p) => p.id === 1)?.stock,
      14,
    );
  });
  await t.test("hold limit, expiry release and validation", async () => {
    for (let i = 0; i < 3; i++) await act(buyer, "hold", { id: 2, qty: 1 });
    await assert.rejects(act(buyer, "hold", { id: 2, qty: 1 }));
    await db.transaction((tx) => expire(tx, now + 900000));
    assert.equal(
      (await state(buyer)).products.find((p) => p.id === 2)?.stock,
      18,
    );
    await assert.rejects(act(buyer, "hold", { id: 2, qty: -1 }));
  });
  await t.test("deal price snapshot and idempotent pickup", async () => {
    code = (await act(buyer, "hold", { id: 1, qty: 1 })).split(" ")[2];
    const h = (await state(buyer)).holds[0];
    assert.equal(h.price, 26);
    await act(vendor, "accept", { id: h.id });
    await assert.rejects(
      act(vendor, "complete", { id: h.id, code: "incorrect" }),
    );
    await act(vendor, "complete", { id: h.id, code });
    await act(vendor, "complete", { id: h.id, code });
    assert.equal((await state(buyer)).holds[0].state, "completed");
    await act(buyer, "rate", { id: h.id, stars: 4 });
    await act(buyer, "complaint", { id: h.id, detail: "Price dispute" });
    assert.equal(
      (await state(buyer)).vendors.find((v) => v.id === vendor.id)?.status,
      "approved",
    );
  });
  await t.test("case visibility, suspension, response and appeal", async () => {
    const c = (await state(admin)).cases[0];
    assert.equal((await state(other)).cases.length, 0);
    await assert.rejects(act(other, "respond", { id: c.id, detail: "x" }));
    await act(vendor, "respond", { id: c.id, detail: "Receipt supplied" });
    await act(admin, "resolve", { id: c.id, detail: "Reviewed" });
    await act(admin, "moderate", {
      vendor: vendor.id,
      status: "suspended",
      reason: "Review",
    });
    await assert.rejects(act(vendor, "online", { lat: 1, lng: 1 }));
    await act(vendor, "appeal", { detail: "Review again" });
    assert.equal((await state(admin)).cases[0].kind, "appeal");
    await act(admin, "moderate", {
      vendor: vendor.id,
      status: "approved",
      reason: "Reviewed appeal",
    });
    assert.ok((await state(admin)).audit.length >= 3);
  });
});
