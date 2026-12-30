import type { Map as Street } from "maplibre-gl";
export async function localData() {
  const file = await fetch("./pattanagere.geojson.gz");
  if (!file.ok) throw Error("Street data unavailable");
  const bytes = await file.arrayBuffer();
  const response =
    new Uint8Array(bytes)[0] === 31
      ? new Response(
          new Blob([bytes])
            .stream()
            .pipeThrough(new DecompressionStream("gzip")),
        )
      : new Response(bytes);
  return response.json();
}
export function neighbourhood(view: Street, data: GeoJSON.FeatureCollection) {
  const source = "pattanagere";
  view.addSource(source, { type: "geojson", data, tolerance: 0.2 });
  for (const [id, color] of Object.entries({
    campus: "#f0e4cd",
    park: "#add69f",
    water: "#9ecfe6",
    building: "#e0d6c9",
  })) {
    view.addLayer({
      id,
      type: "fill",
      source,
      filter: ["==", "kind", id],
      paint: {
        "fill-color": color,
        "fill-outline-color": id === "building" ? "#cdc3b6" : color,
      },
    });
  }
  for (const border of [true, false])
    for (const [kind, width] of Object.entries({
      lane: 2,
      street: 5,
      major: 9,
    })) {
      const w = width + (border ? 1.6 : 0);
      view.addLayer({
        id: kind + (border ? "-border" : ""),
        source,
        type: "line",
        filter: ["==", "kind", kind],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": border
            ? kind === "major"
              ? "#d4a75a"
              : "#d0ccc0"
            : kind === "major"
              ? "#ffe0a1"
              : "#ffffff",
          "line-width": [
            "interpolate",
            ["exponential", 2],
            ["zoom"],
            14,
            w * 0.45,
            17,
            w * 1.45,
            20,
            w * 8,
          ],
        },
      });
    }
}
export function labels(view: Street) {
  for (const id of ["place", "poi"]) {
    view.addLayer({
      id,
      type: "symbol",
      minzoom: id === "place" ? 14 : 16.3,
      source: "pattanagere",
      filter: ["==", "kind", id],
      layout: {
        "text-field": "{name}",
        "text-font": ["Arial"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 15, 10, 19, 14],
        "text-max-width": 9,
        "text-padding": 6,
      },
      paint: {
        "text-color": id === "place" ? "#155f47" : "#724733",
        "text-halo-color": "#fffef7",
        "text-halo-width": 2,
      },
    });
  }
  for (const line of [true, false]) {
    view.addLayer({
      id: line ? "roadNames" : "places",
      minzoom: line ? 13 : 16,
      type: "symbol",
      source: "pattanagere",
      filter: [
        "all",
        ["!=", "name", ""],
        ["==", "$type", line ? "LineString" : "Polygon"],
      ],
      layout: {
        "symbol-placement": line ? "line" : "point",
        "text-field": "{name}",
        "text-size": line ? 12 : 11,
        "text-font": ["Arial"],
        "text-max-angle": 48,
        "symbol-spacing": 195,
        "text-keep-upright": true,
      },
      paint: {
        "text-color": "#473c30",
        "text-halo-width": 1.6,
        "text-halo-color": "#fffcf2",
      },
    });
  }
}
