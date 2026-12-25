import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { photo } from "../src/server/photo";
import { suggestPrice } from "../src/market/rules";
test("images must decode and get re-encoded", async () => {
  await assert.rejects(photo("data:image/png;base64,iVBORw0KGgoAAA"));
  const raw = await sharp({
    create: { width: 5, height: 5, channels: 3, background: "#abcdef" },
  })
    .png()
    .toBuffer();
  assert.match(
    await photo("data:image/png;base64," + raw.toString("base64")),
    /^data:image\/jpeg;base64,/,
  );
});
test("explicit price references and reasoning", () => {
  assert.equal(suggestPrice(0, 10, 10, 0, 0, false), null);
  assert.deepEqual(suggestPrice(100, 2, 10, 0, 90000000, false), {
    price: 100,
    reasons: ["Reference price unchanged"],
  });
  assert.equal(suggestPrice(100, 10, 10, 3, 100, true)?.price, 83);
});
