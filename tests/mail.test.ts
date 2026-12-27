import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { actor, authenticate } from "../src/server/auth";
import { secureAccount, recover } from "../src/server/security";
import { issueLink, consumeLink, unavailable } from "../src/server/mail";

for (const role of ["customer", "vendor", "admin"]) {
  test(role + " email verification, reset and recovery fallback", async (t) => {
    const db = new PGlite();
    t.after(() => db.close());
    for (const file of ["001-market", "002-preferences", "003-recovery"])
      await db.exec(await readFile("db/" + file + ".sql", "utf8"));
    const email = role + "@example.invalid",
      password = crypto.randomUUID();
    const session = await authenticate(db, "register", {
      email,
      password,
      name: "Test",
      role: role === "admin" ? "customer" : role,
    });
    if (role === "admin") await db.exec("update users set role='admin'");
    await db.exec(await readFile("db/004-email.sql", "utf8"));
    const who = (token: string) => db.transaction((tx) => actor(tx, token));
    const me = await who(session);
    assert.ok(me && me.role === role && me.email_verified === false);
    let secret = "";
    const capture = async (_email: string, _purpose: string, value: string) => {
      secret = value;
    };
    const request = (purpose: "verify" | "reset", owner = me.id) =>
      issueLink(db, email, purpose, owner, capture);
    const use = (
      purpose: "verify" | "reset",
      password: string,
      value = secret,
    ) => consumeLink(db, { purpose, secret: value, password });
    assert.equal(await request("reset"), false);
    assert.equal(await request("verify", crypto.randomUUID()), false);
    assert.equal(await request("verify"), true);
    await db.exec("update email_links set expires=0");
    await assert.rejects(use("verify", password), /invalid or expired/);
    await request("verify");
    await assert.rejects(use("verify", crypto.randomUUID()), /incorrect/);
    await use("verify", password);
    await assert.rejects(use("verify", password), /invalid or expired/);
    assert.equal((await who(session))?.email_verified, true);
    const kit = await secureAccount(db, session, "codes", {
      current: password,
    });
    const login = (password: string) =>
      authenticate(db, "login", { email, password });
    const a = await login(password),
      b = await login(password);
    await request("reset");
    await db.exec("update email_links set expires=0");
    const next = crypto.randomUUID();
    await assert.rejects(use("reset", next), /invalid or expired/);
    await request("reset");
    const sibling = secret;
    await request("reset");
    const results = await Promise.allSettled([
      use("reset", next),
      use("reset", next),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    await assert.rejects(use("reset", next, sibling), /invalid or expired/);
    assert.equal(await who(a), undefined);
    assert.equal(await who(b), undefined);
    await assert.rejects(login(password));
    await assert.rejects(
      recover(db, { email, code: kit.codes[0], next: password }),
    );
    const signed = await login(next);
    assert.equal((await who(signed))?.role, role);
    await request("reset");
    const changed = "new-" + email;
    const fallback = await secureAccount(db, signed, "credentials", {
      current: next,
      email: changed,
    });
    await assert.rejects(use("reset", password), /invalid or expired/);
    assert.equal(
      await issueLink(db, changed, "reset", undefined, capture),
      false,
    );
    await assert.rejects(
      issueLink(db, changed, "verify", me.id, async () => {
        throw Error("offline");
      }),
      { message: unavailable },
    );
    assert.equal(
      (await db.query("select owner from email_links")).rows.length,
      0,
    );
    await recover(db, {
      email: changed,
      code: fallback.codes[0],
      next: password,
    });
    const final = await authenticate(db, "login", { email: changed, password });
    assert.equal((await who(final))?.role, role);
  });
}
