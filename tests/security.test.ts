import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { actor, authenticate } from "../src/server/auth";
import { secureAccount, recover } from "../src/server/security";
test("Administrator credential rotation, isolation and one-time recovery", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  for (const file of ["001-market", "002-preferences", "003-recovery"])
    await db.exec(await readFile("db/" + file + ".sql", "utf8"));
  const f = {
    email: "desk@example.invalid",
    name: "Review",
    role: "customer",
    password: crypto.randomUUID(),
  };
  const token = await authenticate(db, "register", f);
  const current = f.password;
  await assert.rejects(secureAccount(db, token, "codes", { current }));
  await db.exec("update users set role='admin'");
  const second = await authenticate(db, "login", f);
  await assert.rejects(
    secureAccount(db, token, "codes", { current: crypto.randomUUID() }),
  );
  const first = await secureAccount(db, token, "codes", { current });
  assert.equal(await db.transaction((tx) => actor(tx, second)), undefined);
  await assert.rejects(secureAccount(db, token, "codes", { current }));
  const email = "new@example.invalid",
    next = crypto.randomUUID();
  const kit = await secureAccount(
    db,
    await authenticate(db, "login", f),
    "credentials",
    { current, email, next },
  );
  await assert.rejects(authenticate(db, "login", f));
  const signed = await authenticate(db, "login", { email, password: next });
  const reset = { email, code: kit.codes[0], next: crypto.randomUUID() };
  await assert.rejects(recover(db, { ...reset, code: first.codes[0] }));
  const attempts = await Promise.allSettled([
    recover(db, reset),
    recover(db, reset),
  ]);
  assert.equal(attempts.filter((a) => a.status === "fulfilled").length, 1);
  await assert.rejects(recover(db, { ...reset, code: kit.codes[1] }));
  assert.equal(await db.transaction((tx) => actor(tx, signed)), undefined);
  const final = await authenticate(db, "login", {
    email,
    password: reset.next,
  });
  assert.equal((await db.transaction((tx) => actor(tx, final)))?.role, "admin");
  const expired = await secureAccount(db, final, "codes", {
    current: reset.next,
  });
  await db.exec("update recovery_codes set expires=0");
  await assert.rejects(recover(db, { ...reset, code: expired.codes[0] }));
});
