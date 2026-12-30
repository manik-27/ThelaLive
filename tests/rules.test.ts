import test from "node:test";
import assert from "node:assert/strict";
import {
  corridor,
  sunset,
  surplus,
  impact,
  incentive,
} from "../src/market/rules";
const t = (hhmm: string) => Date.parse("2026-12-25T" + hhmm + ":00+05:30");
test("IST windows and surplus privacy threshold", () => {
  for (const [time, on] of [
    ["19:29", false],
    ["19:30", true],
    ["21:29", true],
    ["21:30", false],
  ] as const)
    assert.equal(sunset(t(time)), on);
  assert.equal(surplus(t("17:29"), 6, 10, 0, 1, 40, 3), null);
  const s = surplus(t("18:01"), 6, 10, 0, 1, 35, 2)!;
  assert.equal(s.warning, true);
  assert.equal(s.discount, 35);
  assert.equal(s.demand, null);
  assert.equal(surplus(t("18:01"), 6, 10, 0, 1, 25, 3)?.discount, null);
});
test("walking geometry and unit assumptions", () => {
  const a = { lat: 0, lng: 0 },
    b = { lat: 0.01, lng: 0 };
  const at = (x: number, y: number) =>
    corridor(a, b, { lat: y / 111320, lng: x / 111320 });
  assert.equal(at(20, 100)?.detour, 0);
  assert.ok(Math.abs(at(60, 100)!.detour - 120) < 0.01);
  assert.equal(at(81, 100), null);
  assert.equal(at(0, 201), null);
  assert.equal(at(0, -1), null);
  assert.equal(incentive(5, 4, 1, 500, 2), 9);
  assert.equal(impact(2).grams, 70);
  assert.equal(impact(1).kgCO2, 0.108);
});
test("stale cart fixes cannot extend a pickup", async () => {
  const { sharedPoint, pickupWindow } = await import("../src/market/rules");
  const stop = { kind: "cart", lat: 12.93, lng: 77.5, ping: 1000000 };
  const start = { lat: 12.92, lng: 77.5 };
  assert.ok(pickupWindow(start, sharedPoint(stop, 1120000)).minutes > 10);
  assert.equal(pickupWindow(start, sharedPoint(stop, 1120001)).minutes, 10);
  assert.equal(pickupWindow(undefined, stop).minutes, 10);
});
