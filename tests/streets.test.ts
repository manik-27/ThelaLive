import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import assert from "node:assert/strict";
import tracks from "../demo/tracks.json";
import { position, sampleStart, streetPath } from "../demo/movement";
test("offline Pattanagere geometry and simulated routes share mapped road segments", () => {
  const file = JSON.parse(
    gunzipSync(readFileSync("demo/pattanagere.geojson.gz")).toString(),
  ) as GeoJSON.FeatureCollection;
  const edges = new Set<string>(),
    names = new Set<string>();
  for (const { properties, geometry } of file.features) {
    if (geometry.type !== "LineString" || properties?.kind === "lane") continue;
    names.add(properties?.name);
    geometry.coordinates.slice(1).forEach((p, i) => {
      const prev = geometry.coordinates[i];
      edges.add(prev + "|" + p);
      edges.add(p + "|" + prev);
    });
  }
  for (const name of [
    "Global Village Road",
    "Pattanagere Main Road",
    "Mysore Road",
  ])
    assert(names.has(name));
  assert.equal(Object.keys(tracks).length, 12);
  for (const [name, path] of Object.entries(tracks)) {
    assert.deepEqual(path[0], [sampleStart.lng, sampleStart.lat]);
    path.slice(1).forEach((p, i) => assert(edges.has(path[i] + "|" + p), name));
    for (let i = 0; i <= 30; i++) {
      const target = position(name, i),
        line = streetPath(name, target);
      assert.deepEqual(line[0], path[0]);
      assert.deepEqual(line.at(-1), target);
    }
    assert.deepEqual(streetPath(name, [77.4, 12.9]), []);
  }
});
