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
  await execute(await readFile("db/005-needs.sql", "utf8"));
  await execute(await readFile("db/006-market.sql", "utf8"));
  await execute(await readFile("db/007-lists.sql", "utf8"));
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
  await t.test(
    "scheduled interest requires consent and stock, is private, time bounded and deduplicated",
    async () => {
      const customer = { ...buyer, email_verified: true };
      const plan = {
        lat: 12.92203,
        lng: 77.49907,
        starts: now + 1000,
        ends: now + 60000,
        area: "Pattanagere",
        radius: 100,
        consent: true,
      };
      await assert.rejects(act(buyer, "publishList", plan));
      await assert.rejects(
        act(customer, "publishList", { ...plan, consent: false }),
      );
      await assert.rejects(act(vendor, "publishList", plan));
      await assert.rejects(act(customer, "participate", { enabled: true }));
      await execute(
        "update users set email_verified=true where role='customer'",
      );
      await act(customer, "publishList", plan);
      assert.deepEqual((await state(vendor)).interest, []);
      await execute("update items set qty=15");
      await act(vendor, "participate", { enabled: true });
      assert.deepEqual((await state(vendor)).interest, []);
      await execute("update items set qty=2");
      const view = await state(vendor);
      assert.equal(view.plan, undefined);
      assert.equal(view.interest?.length, 1);
      assert.match(view.interest![0], /Tomatoes.*2 kg/);
      assert.doesNotMatch(
        JSON.stringify([view.interest, view.notes]),
        /Asha|12\.922|77\.499|@|11111111/,
      );
      assert.equal((await state(customer)).notes.length, 0);
      const check = (time: number) =>
        db.transaction((tx) => snapshot(tx, customer, time));
      await execute("update vendors set lat=12.924 where area='Pattanagere'");
      assert.equal((await check(plan.starts)).notes.length, 0);
      await execute("update vendors set lat=12.922 where area='Pattanagere'");
      const hit = await check(plan.starts);
      assert.match(
        hit.notes[0].message,
        /Nearby.*Rose Street Greens.*Tomatoes/,
      );
      assert.equal((await check(plan.starts + 1)).notes.length, 1);
      assert.equal((await state(vendor)).notes.length, 1);
      await act(customer, "readNotes", { id: hit.notes[0].id });
      assert.equal((await state(customer)).notes[0].seen, true);
      await act(customer, "unpublish", {});
      assert.deepEqual((await state(vendor)).interest, []);
      await act(customer, "publishList", plan);
      assert.equal((await check(plan.ends)).notes.length, 0);
      await act(customer, "unpublish", {});
      await act(vendor, "participate", { enabled: false });
      await execute(
        "update items set qty=1;update users set email_verified=false;delete from notes where message like 'Route interest%' or message like 'Nearby%'",
      );
    },
  );
  await t.test("walks validate geometry and stay private", async () => {
    const route = {
      label: "To market",
      points: "[[77.49,12.92],[77.491,12.922]]",
    };
    await assert.rejects(
      act(buyer, "saveWalk", { ...route, points: "[[1,1],[1,1]]" }),
    );
    await assert.rejects(act(vendor, "saveWalk", route));
    await act(buyer, "saveWalk", route);
    const id = (await state(buyer)).walks![0].id;
    assert.equal((await state(vendor)).walks?.length, 0);
    await assert.rejects(act(other, "deleteWalk", { id }));
    await act(buyer, "saveWalk", { ...route, id, label: "New route" });
    assert.equal((await state(buyer)).walks![0].label, "New route");
    await act(buyer, "deleteWalk", { id });
  });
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
  await t.test(
    "cart rollback, scoped receipts and safe account projections",
    async () => {
      const a = { id: 1, name: "Tomatoes", qty: 2, unit: "kg", price: 26 },
        b = { id: 2, name: "Coriander", qty: 1, unit: "bunch", price: 12 };
      const checkout = (lines: unknown, who = buyer) =>
        act(who, "checkout", { lines: JSON.stringify(lines) });
      await assert.rejects(checkout([a], vendor));
      await assert.rejects(checkout([a], admin));
      await assert.rejects(checkout([{ ...a, id: -1 }]));
      await assert.rejects(checkout([a, a]));
      await assert.rejects(
        checkout([a, { ...b, price: 1 }]),
        /Listing changed/,
      );
      await assert.rejects(checkout([a, { ...b, qty: 99 }]), /unavailable/);
      const before = await state(buyer);
      assert.equal(before.holds.length, 0);
      assert.equal(before.products.find((p) => p.id === 1)?.stock, 14);
      const result = JSON.parse(await checkout([b, a]));
      assert.equal(result.length, 2);
      assert.equal(result[0].code, result[1].code);
      for (const who of [buyer, vendor, admin]) {
        const snap = await state(who);
        assert.doesNotMatch(
          JSON.stringify(snap),
          /"(password|digest|token|fingerprint|recovery_codes|sessions|secret)":/,
        );
        for (const r of result)
          assert.ok(!JSON.stringify(snap).includes(r.code));
        for (const person of snap.people)
          assert.deepEqual(Object.keys(person).sort(), [
            "disabled",
            "id",
            "name",
            "role",
          ]);
      }
      await act(buyer, "cancel", { id: result[0].id });
    },
  );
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
    await assert.rejects(act(vendor, "complete", { id: h.id, code }));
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
  await t.test(
    "private daily needs: fresh position, quantity, 99/101 m, cooldown",
    async () => {
      const point = { lat: 12.922, lng: 77.499 };
      const move = (metres: number) =>
        act(vendor, "online", { ...point, lat: point.lat + metres / 111320 });
      const wish = {
        name: "Tomatoes",
        unit: "kg",
        qty: 99,
        label: "Private stop",
        ...point,
        consent: true,
      };
      const alerts = async () =>
        (await state(buyer)).notes.filter((n) =>
          n.message.startsWith("Nearby"),
        );
      await move(99);
      await assert.rejects(act(buyer, "need", { ...wish, consent: false }));
      await act(buyer, "need", wish);
      assert.equal((await alerts()).length, 0);
      await move(101);
      await act(buyer, "need", { ...wish, qty: 2 });
      assert.equal((await alerts()).length, 0);
      await move(99);
      await move(98);
      await move(101);
      await move(99);
      assert.equal((await alerts()).length, 1);
      assert.match((await alerts())[0].message, /kg tomatoes.*99 m/);
      assert.equal((await state(vendor)).needs.length, 0);
      const need = (await state(buyer)).needs[0];
      await assert.rejects(act(other, "dropNeed", { id: need.id }));
      await act(buyer, "dropNeed", { id: need.id });
      await db.query("update vendors set ping=$1 where id=$2", [
        now - 121000,
        vendor.id,
      ]);
      await act(buyer, "need", { ...wish, qty: 2 });
      assert.equal((await alerts()).length, 1);
      await db.transaction((tx) => expire(tx, now + 86400000));
      assert.equal((await state(buyer)).needs.length, 0);
    },
  );
  await t.test(
    "grouped checkout, timed handoff, reviewed disputes and negotiated visits",
    async () => {
      const origin = { lat: 12.922, lng: 77.499 },
        dest = { ...origin, lat: origin.lat + 0.007 };
      await act(vendor, "online", origin);
      const { pickupWindow, incentive } = await import("../src/market/rules");
      const plan = pickupWindow(origin, dest);
      assert.equal(plan.minutes, 15);
      assert.equal(pickupWindow().minutes, 10);
      assert.equal(pickupWindow(origin, { lat: 13, lng: 77 }).minutes, 30);
      const fee = incentive(5, 4, 1, plan.metres!, plan.eta!);
      const lines = JSON.stringify([
        { id: 1, qty: 1, name: "Tomatoes", price: 26, unit: "kg" },
        { id: 2, qty: 1, name: "Coriander", unit: "bunch", price: 12 },
      ]);
      const order = {
        lines,
        ...dest,
        fee,
        visit: true,
        meeting: "Private gate",
        consent: true,
      };
      const visit = async () => JSON.parse(await act(buyer, "checkout", order));
      await assert.rejects(
        act(buyer, "checkout", { ...order, consent: false }),
      );
      await visit();
      const offer = async () => (await state(buyer)).offers[0];
      const reject = { id: (await offer()).id, state: "rejected" };
      await assert.rejects(act(other, "offer", reject));
      await act(vendor, "offer", reject);
      assert.equal((await state(buyer)).holds[0].state, "rejected");
      const [r, s] = await visit();
      assert.equal(r.code, s.code);
      assert.equal(r.expires, now + 15 * 60000);
      const id = (await offer()).id;
      const shared = async () => (await state(vendor)).offers[0].meeting;
      assert.notEqual(await shared(), order.meeting);
      await act(vendor, "offer", { id, state: "countered", amount: 18 });
      assert.notEqual(await shared(), order.meeting);
      await assert.rejects(
        act(buyer, "offer", { id, state: "accepted", fee: 19 }),
      );
      await act(buyer, "offer", { id, state: "accepted", fee: 18 });
      assert.equal(await shared(), order.meeting);
      assert.notEqual((await state(admin)).offers[0].meeting, order.meeting);
      const confirm = { id: r.id, code: r.code };
      await assert.rejects(act(vendor, "complete", confirm));
      await act(vendor, "offer", { id, state: "arrived" });
      await assert.rejects(
        act(vendor, "complete", { ...confirm, code: "wrong" }),
      );
      await act(vendor, "complete", confirm);
      await assert.rejects(act(vendor, "complete", { ...confirm, id: s.id }));
      assert.notEqual(await shared(), order.meeting);
      await act(buyer, "rate", {
        id: r.id,
        stars: 5,
        quality: "Yes",
        comments: "Fresh",
      });
      await assert.rejects(act(buyer, "rate", { id: s.id, stars: 1 }));
      assert.equal((await state(vendor)).feedback[0].comments, "Fresh");
      assert.equal((await state(other)).feedback.length, 0);
      const report = {
        id: r.id,
        reason: "Price refusal",
        detail: "Disputed amount",
      };
      await assert.rejects(act(other, "report", report));
      await act(vendor, "report", report);
      await assert.rejects(act(vendor, "report", report));
      const c = (await state(admin)).cases[0];
      assert.equal(c.subject, buyer.id);
      await act(buyer, "respond", { id: c.id, detail: "Receipt available" });
      await assert.rejects(
        act(vendor, "warn", { user: buyer.id, reason: "x" }),
      );
      await act(admin, "warn", { user: buyer.id, reason: "Human review" });
      await act(admin, "resolve", { id: c.id, detail: "Closed after review" });
      const [late] = await visit();
      await act(vendor, "offer", { id: (await offer()).id, state: "accepted" });
      await act(buyer, "offer", {
        id: (await offer()).id,
        state: "accepted",
        fee,
      });
      await act(vendor, "offer", { id: (await offer()).id, state: "arrived" });
      await assert.rejects(
        db.transaction((tx) =>
          command(
            tx,
            vendor,
            "complete",
            { id: late.id, code: late.code },
            late.expires,
          ),
        ),
      );
      await db.transaction((tx) => expire(tx, late.expires));
      assert.equal((await offer()).state, "expired");
      assert.equal(
        (await state(buyer)).products.find((p) => p.id === 1)?.stock,
        12,
      );
      await act(vendor, "report", {
        ...report,
        id: late.id,
        reason: "No-show",
      });
    },
  );
  await t.test(
    "weekly consent, pause, repeated days, dedup and expiry",
    async () => {
      const point = { lat: 12.922, lng: 77.499 };
      const alert = async () =>
        (await state(buyer)).notes.filter((n) => n.message.startsWith("Nearby"))
          .length;
      const before = await alert();
      await act(vendor, "online", point);
      await act(buyer, "need", {
        ...point,
        consent: true,
        name: "Tomatoes",
        qty: 1,
        unit: "kg",
        label: "Private",
        days: "56",
        end: "2026-12-31",
      });
      const id = (await state(buyer)).needs[0].id;
      await act(vendor, "online", point);
      assert.equal(await alert(), before + 1);
      await assert.rejects(act(other, "toggleNeed", { id, enabled: false }));
      await act(buyer, "toggleNeed", { id, enabled: false });
      const next = (d: number, who: Actor, a: string, f: Fields) =>
        db.transaction((tx) => command(tx, who, a, f, now + d * 86400000));
      await next(1, vendor, "online", point);
      assert.equal(await alert(), before + 1);
      await next(1, buyer, "toggleNeed", { id, enabled: true });
      await next(1, vendor, "online", point);
      await next(2, vendor, "online", point);
      assert.equal(await alert(), before + 2);
      await db.transaction((tx) => expire(tx, now + 7 * 86400000));
      assert.equal((await state(buyer)).needs.length, 0);
      await act(vendor, "online", point);
    },
  );
  await t.test(
    "customer proposal, substitution rollback, concurrent agreement and expiry",
    async () => {
      const stock = async (id: number) =>
        (await state(buyer)).products.find((p) => p.id === id)!.stock;
      const a = await stock(1),
        b = await stock(2);
      const receipt = await act(buyer, "hold", { id: 1, qty: 1 });
      const { id, expires } = (await state(buyer)).holds[0];
      await act(vendor, "accept", { id });
      const request = { id, product: 2, qty: 100, price: 11 };
      await assert.rejects(act(other, "correct", request));
      await assert.rejects(act(buyer, "correct", { ...request, product: 3 }));
      await act(buyer, "correct", request);
      const choice = async () => ({
        id,
        change: (await state(vendor)).changes[0].id,
        approve: true,
      });
      const failed = await choice();
      await assert.rejects(act(buyer, "decideCorrection", failed));
      await assert.rejects(act(other, "decideCorrection", failed));
      await assert.rejects(act(vendor, "decideCorrection", failed));
      await assert.rejects(
        act(vendor, "complete", { id, code: receipt.split(" ")[2] }),
      );
      assert.equal(await stock(1), a - 1);
      assert.equal(await stock(2), b);
      await act(buyer, "decideCorrection", { ...failed, approve: false });
      await act(buyer, "correct", { ...request, qty: 2 });
      const ok = await choice();
      const attempts = await Promise.allSettled([
        act(vendor, "decideCorrection", ok),
        act(vendor, "decideCorrection", ok),
      ]);
      assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 1);
      const h = (await state(buyer)).holds[0];
      assert.deepEqual(
        [h.product, h.qty, h.price, h.expires],
        [2, 2, 11, expires],
      );
      assert.equal(await stock(1), a);
      assert.equal(await stock(2), b - 2);
      await db.transaction((tx) => expire(tx, Number(expires)));
      assert.equal(await stock(2), b);
    },
  );
  await t.test(
    "area demand threshold, sale attribution and explicit markdown approval",
    async () => {
      const product = (await state(vendor)).products.find((p) => p.id === 1)!;
      assert.ok(
        (await state(vendor)).sales.some(
          (s) => s.product === 1 && s.area === "Pattanagere",
        ),
      );
      assert.deepEqual((await state(buyer)).sales, []);
      await execute(`insert into users(id,name,email,password,role,email_verified)
   select gen_random_uuid(),'Area QA',i||'@test.invalid','','customer',i<=4 from generate_series(1,5) i;
   insert into needs(owner,name,unit,qty,lat,lng,label,day,plan_area)
   select id,'onions','kg',2,12,77,'Private','2026-12-25','pattanagere' from users where name='Area QA'`);
      assert.deepEqual((await state(vendor)).signals, []);
      assert.deepEqual((await state(vendor)).stops, []);
      await execute(
        "update users set email_verified=true where name='Area QA'",
      );
      assert.deepEqual((await state(vendor)).signals, [
        { name: "onions", unit: "kg", area: "pattanagere", qty: 10 },
      ]);
      assert.deepEqual((await state(other)).signals, []);
      assert.deepEqual((await state(vendor)).stops, [
        {
          name: "onions",
          unit: "kg",
          area: "pattanagere",
          qty: 10,
          period: "Any time",
        },
      ]);
      assert.deepEqual((await state(buyer)).stops, []);
      assert.deepEqual((await state(buyer)).signals, []);
      const deal = {
        id: 1,
        price: product.price,
        cost: 10,
        margin: 10,
        discount: 30,
        safe: true,
      };
      await assert.rejects(act(vendor, "deal", { ...deal, safe: false }));
      await assert.rejects(
        act(vendor, "deal", { ...deal, cost: product.price }),
      );
      await assert.rejects(act(other, "deal", deal));
      await act(vendor, "deal", deal);
      await execute("update products set fresh_until='2026-12-24' where id=1");
      await assert.rejects(act(vendor, "deal", deal));
    },
  );
});
