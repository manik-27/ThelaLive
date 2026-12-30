import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { actor, authenticate, newPassphrase } from "../src/server/auth";
import { secureAccount, recover } from "../src/server/security";
for (const role of ["customer", "vendor", "admin"])
  test(
    role + " credential rotation, isolation and one-time recovery",
    async (t) => {
      const db = new PGlite();
      t.after(() => db.close());
      for (const file of [
        "001-market",
        "002-preferences",
        "003-recovery",
        "004-email",
      ])
        await db.exec(await readFile("db/" + file + ".sql", "utf8"));
      const f = {
        email: "desk@example.invalid",
        name: "Review",
        role: role === "admin" ? "customer" : role,
        password: crypto.randomUUID(),
      };
      const token = await authenticate(db, "register", f);
      const current = f.password;
      await assert.rejects(secureAccount(db, "invalid", "codes", { current }));
      if (role === "admin") await db.exec("update users set role='admin'");
      const other = {
        ...f,
        email: "other@example.invalid",
        password: crypto.randomUUID(),
      };
      await authenticate(db, "register", other);
      await assert.rejects(
        secureAccount(db, token, "credentials", {
          current,
          email: other.email,
        }),
        /Email unavailable/,
      );
      if (role === "admin")
        await assert.rejects(authenticate(db, "login", f), /Sign-in failed/);
      const second = await authenticate(db, "login", { ...f, role });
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
        await authenticate(db, "login", { ...f, role }),
        "credentials",
        { current, email, next },
      );
      await assert.rejects(authenticate(db, "login", { ...f, role }));
      const signed = await authenticate(db, "login", { email, password: next });
      const reset = { email, code: kit.codes[0], next: crypto.randomUUID() };
      await assert.rejects(recover(db, { ...reset, code: first.codes[0] }));
      await assert.rejects(recover(db, { ...reset, email: other.email }));
      await db.query("update users set disabled=true where email=$1", [email]);
      await assert.rejects(recover(db, reset));
      await db.query("update users set disabled=false where email=$1", [email]);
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
      assert.equal(
        (await db.transaction((tx) => actor(tx, final)))?.role,
        role,
      );
      const expired = await secureAccount(db, final, "codes", {
        current: reset.next,
      });
      await db.exec("update recovery_codes set expires=0");
      await assert.rejects(recover(db, { ...reset, code: expired.codes[0] }));
    },
  );
test("new passphrases allow all-lowercase and local scripts, reject trivial choices", () => {
  for (const good of [
    "blue mango tree",
    "ಹಸಿರು ತರಕಾರಿ ಮಾರುಕಟ್ಟೆ",
    "ताजा सब्जी बाजार",
  ])
    assert.doesNotThrow(() => newPassphrase(good));
  for (const bad of ["             ", "short", "password12345", "abcabcabcabc"])
    assert.throws(() => newPassphrase(bad));
});
