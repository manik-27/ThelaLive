import { useEffect, useRef, useState } from "react";
import type { Snapshot } from "../market/model";
export default function Radar({ data }: { data: Snapshot }) {
  const [open, setOpen] = useState(false),
    [streets, setStreets] = useState(false);
  const el = useRef<HTMLDivElement>(null),
    [error, setError] = useState(false);
  const pins = JSON.stringify(
    data.vendors
      .filter((v) => v.online && v.lat != null && v.lng != null)
      .map((v) => [v.lng, v.lat, v.name]),
  );
  const line = JSON.stringify(data.route || null);
  useEffect(() => {
    let stopped = false;
    let map: import("maplibre-gl").Map | undefined;
    async function draw() {
      if (!open) return;
      const m = await import("maplibre-gl");
      if (stopped || !el.current) return;
      const points = JSON.parse(pins) as [number, number, string][],
        r = JSON.parse(line);
      const center = points[0];
      if (!center && !r) return;
      map = new m.Map({
        container: el.current,
        center: center ? [center[0], center[1]] : [r.lng, r.lat],
        zoom: 15,
        style: {
          version: 8,
          sources: {},
          layers: [
            {
              id: "base",
              type: "background",
              paint: { "background-color": "#e3eada" },
            },
          ],
        },
        attributionControl: { compact: false },
      });
      if (streets) {
        map.on("load", () => {
          if (!map) return;
          map.addSource("osm", {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            maxzoom: 19,
            attribution:
              '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
          });
          map.addLayer({ id: "streets", type: "raster", source: "osm" });
        });
      }
      map.addControl(new m.NavigationControl({ showCompass: false }));
      for (const [lng, lat, name] of points) {
        new m.Marker({ color: "#356747" })
          .setLngLat([lng, lat])
          .setPopup(new m.Popup().setText(name))
          .addTo(map);
      }
      map.on("load", () => {
        if (!r || !map) return;
        map.addSource("route", {
          type: "geojson",
          data: {
            type: "Feature",
            properties: {},
            geometry: {
              type: "LineString",
              coordinates: [
                [r.lng, r.lat],
                [r.end_lng, r.end_lat],
              ],
            },
          },
        });
        map.addLayer({
          id: "walk",
          type: "line",
          source: "route",
          paint: { "line-color": "#aa542d", "line-width": 4 },
        });
      });
    }
    draw().catch(() => setError(true));
    return () => {
      stopped = true;
      map?.remove();
    };
  }, [pins, line, open, streets]);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Radar map</summary>
      <p>
        Vendor pins and your saved straight walking segment. Distances are
        estimates.
      </p>
      {error && <p>Map rendering unavailable. Use the vendor list below.</p>}
      <button onClick={() => setStreets((v) => !v)}>
        {streets ? "Hide street tiles" : "Load street tiles from OpenStreetMap"}
      </button>
      <div className="map" ref={el} />
    </details>
  );
}
