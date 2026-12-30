import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { snapshot } from "../src/market/service";
import type { Actor } from "../src/market/model";
import { basketMatches } from "../src/market/rules";
test("Basket ranks zero detour before cheaper detours; excludes unavailable stock and existing holds", async () => {
  const db = new PGlite();
  try {
    for (const file of [
      "db/001-market.sql",
      "db/002-preferences.sql",
      "db/003-recovery.sql",
      "db/004-email.sql",
      "db/005-needs.sql",
      "db/006-market.sql",
      "db/007-lists.sql",
      "demo/seed.sql",
    ])
      await db.exec(await readFile(file, "utf8"));
    const buyer = (
      await db.query<Actor>("select * from users where role='customer'")
    ).rows[0];
    const data = await db.transaction((tx) =>
      snapshot(tx, buyer, Date.parse("2026-12-25T14:15:00Z")),
    );
    const matches = () =>
      basketMatches(data, (p) => p.price).map((r) => r.p.id);
    assert.deepEqual(matches(), [1, 3]);
    data.vendors.find((v) => v.kind === "cart")!.lng = 77.4995;
    assert.deepEqual(matches(), [3, 1]);
    data.products.find((p) => p.id === 3)!.stock = 0;
    assert.deepEqual(matches(), [1]);
    await db.exec(
      "insert into holds(buyer,product,qty,price,state,expires,digest) select id,1,1,40,'held',9999999999999,'test' from users where role='customer'",
    );
    data.holds = (
      await db.transaction((tx) => snapshot(tx, buyer, data.now))
    ).holds;
    assert.deepEqual(matches(), []);
  } finally {
    await db.close();
  }
});
