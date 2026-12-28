import test from "node:test";
import assert from "node:assert/strict";
import { estimate, markdown } from "../src/market/plan";
import { examples } from "../demo/history";
const now = Date.parse("2026-12-25T19:45:00+05:30"),
  today = "2026-12-25";
test("cold start, weekday backtest, remaining sales and usable stock", () => {
  const rows = examples(now).filter((x) => x.product === 1);
  assert.ok(!("forecast" in estimate(rows.slice(-20), now, today, 2)));
  const steady = rows.map((s) => ({ ...s, qty: 9 }));
  const plan = estimate(
    [...steady, { ...steady[0], stamp: now, qty: 3 }],
    now,
    today,
    2,
  );
  assert.ok("forecast" in plan && plan.forecast);
  assert.deepEqual(
    [
      plan.forecast.mae,
      plan.forecast.naive,
      plan.forecast.n,
      plan.forecast.bring,
      plan.forecast.low,
      plan.forecast.high,
    ],
    [0, 0, 21, 4, 9, 9],
  );
  assert.equal(plan.morning + plan.evening, 315);
  const trend = estimate(
    rows.map((s, i) => ({ ...s, qty: i + 1 })),
    now,
    "2026-12-31",
    0,
  );
  assert.ok("forecast" in trend && trend.forecast);
  assert.equal(trend.forecast.naive, 7);
  assert.equal(trend.forecast.method, "Last week");
  assert.equal(trend.forecast.bring, 35);
  assert.equal(trend.forecast.high, 42);
});
test("markdown respects margin and cap including integer boundaries", () => {
  assert.equal(markdown(40, 31, 10, 40, 8, 1), null);
  assert.equal(markdown(40, 10, 10, 40, 0, 1), null);
  assert.deepEqual(markdown(40, 28, 0, 40, 5, 1), {
    floor: 28,
    max: 30,
    suggested: 30,
  });
  assert.equal(markdown(40, 10, 10, 35, 5, 1)?.suggested, 35);
});
