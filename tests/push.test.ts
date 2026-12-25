import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import {
  allowedEndpoint,
  deliver,
  subscribe,
  keypair,
} from "../src/server/push";
import { digest } from "../src/market/service";
test("push endpoint scope, delivery boundary and session revocation", async () => {
  assert.equal(allowedEndpoint("https://localhost:3000/test"), false);
  assert.equal(
    allowedEndpoint("https://fcm.googleapis.com.other.test/wp/1"),
    false,
  );
  const db = new PGlite();
  const old = process.env.THELA_PUSH_CONTACT;
  process.env.THELA_PUSH_CONTACT = "mailto:test@example.invalid";
  try {
    for (const f of [
      "db/001-market.sql",
      "db/002-preferences.sql",
      "demo/seed.sql",
    ])
      await db.exec(await readFile(f, "utf8"));
    const token = crypto.randomUUID(),
      id = "11111111-1111-4111-8111-111111111111";
    await db.query("insert into sessions values($1,$2,$3)", [
      await digest(token),
      id,
      Date.now() + 60000,
    ]);
    await db.transaction(async (tx) => {
      await keypair(tx);
      await subscribe(tx, token, {
        endpoint: "https://fcm.googleapis.com/wp/test",
        keys: { p256dh: "A".repeat(87), auth: "B".repeat(22) },
      });
    });
    await db.query(
      "insert into notes(owner,message) values($1,'Private detail')",
      [id],
    );
    let sent = 0;
    const send = async (_sub: unknown, payload?: string | Buffer | null) => {
      sent++;
      assert.ok(!String(payload).includes("Private detail"));
      return { statusCode: 201, headers: {}, body: "" };
    };
    await deliver(db, send);
    await deliver(db, send);
    assert.equal(sent, 1);
    await db.exec("delete from sessions");
    assert.equal(
      (await db.query("select * from subscriptions")).rows.length,
      0,
    );
  } finally {
    if (old === undefined) delete process.env.THELA_PUSH_CONTACT;
    else process.env.THELA_PUSH_CONTACT = old;
    await db.close();
  }
});
