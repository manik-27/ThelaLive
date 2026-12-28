import test from "node:test";
import assert from "node:assert/strict";
import { draft, equivalent, rankStops } from "../src/market/shopping";
import type { Product } from "../src/market/model";
test("inventory transcripts and keyboard fallback", () => {
  for (const s of [
    "Tomato five kg 40",
    "टमाटर पाँच किलो ४०",
    "ಟೊಮೇಟೊ ಐದು ಕೆಜಿ ೪೦",
    "தக்காளி ஐந்து கிலோ ௪௦",
  ]) {
    const r = draft(s);
    assert.deepEqual([r.qty, r.unit, r.price], [5, "kg", 40]);
  }
  assert.deepEqual(draft("Mint"), { name: "Mint" });
});
test("same-item comparison and stock coverage", () => {
  const p = {
    name: "Tomatoes",
    unit: "kg",
    stock: 7,
    fresh_until: "2027-01-01",
  } as Product;
  assert.equal(equivalent(p, { name: " tomatoes ", unit: "500 g" }, 1), 2);
  assert.equal(equivalent(p, { name: " tomatoes ", unit: "g" }, 1), 0);
  assert.equal(equivalent({ ...p, unit: "g" }, p, 1000), 1);
  assert.equal(equivalent(p, { ...p, unit: "bunch" }, 1), 0);
  assert.equal(equivalent(p, { ...p, name: "Potatoes" }, 1), 0);
  const demand = [14, 5].map((qty, i) => ({
    name: "tomatoes",
    unit: "kg",
    period: "Morning",
    area: String(i),
    qty,
  }));
  assert.deepEqual(
    rankStops(demand, [p], "2026-12-25").map((s) => s.coverage),
    [1, 0.5],
  );
  assert.equal(rankStops(demand, [p], "2027-01-02").length, 0);
});
