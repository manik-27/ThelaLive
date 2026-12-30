import { streetPath } from "../../demo/movement";
import { neighbourhood, localData, labels } from "./neighbourhood";
import { useRef, useEffect, useState } from "react";
import type { Listing } from "../market/catalog";
import type { Point } from "../market/rules";
import { Diagram } from "./Diagram";
import type { Map as Street, Marker } from "maplibre-gl";
type Props = {
  vendors: Listing[];
  origin?: Point;
  selected: string;
  demo: boolean;
  choose: (id: string) => void;
  expanded?: boolean;
  inventory?: boolean;
};
export default function Radar({
  vendors,
  origin,
  selected,
  demo,
  choose,
  expanded = false,
  inventory = false,
}: Props) {
  const [open, toggle] = useState(expanded),
    [failed, fail] = useState(false),
    [loaded, ready] = useState(false);
  const focus = useRef("");
  const host = useRef<HTMLDivElement>(null),
    map = useRef<Street | undefined>(undefined),
    pins = useRef<Marker[]>([]);
  const points = vendors.filter((v) => v.lat != null && v.lng != null);
  const current = points.find((v) => v.key === selected);
  const key = JSON.stringify(points.map((v) => v.key)),
    initial = useRef(points),
    callback = useRef(choose);
  useEffect(() => {
    initial.current = points;
    callback.current = choose;
  });
  useEffect(() => {
    if (!open || failed || key === "[]") return;
    let active = true,
      instance: Street | undefined;
    const blocked = () => {
      if (active) fail(true);
    };
    const timeout = setTimeout(blocked, 8500);
    async function create() {
      const m = await import("maplibre-gl");
      if (!active || !host.current) return;
      const bounds = new m.LngLatBounds();
      initial.current.forEach((v) => bounds.extend([v.lng!, v.lat!]));
      const streets = demo ? await localData() : null;
      if (!active || !host.current) return;
      const view = (instance = new m.Map({
        container: host.current,
        ...(demo
          ? {
              maxBounds: [77.492, 12.915, 77.508, 12.931] as [
                number,
                number,
                number,
                number,
              ],
              maxZoom: 19,
              attributionControl: false as const,
            }
          : {}),
        bounds,
        fitBoundsOptions: { padding: 52, maxZoom: 17 },
        style: {
          version: 8,
          sources: {},
          layers: [
            {
              id: "base",
              type: "background",
              paint: { "background-color": "#f6f3ea" },
            },
          ],
        },
      }));
      map.current = view;
      view.on("moveend", () => {
        if (host.current) host.current.dataset.zoom = view.getZoom().toFixed(3);
      });
      view.on("resize", () => {
        if (view.getContainer().clientWidth > 150)
          view.fitBounds(bounds, { padding: 52, maxZoom: 17, duration: 0 });
      });
      view.addControl(new m.NavigationControl({ showCompass: false }));
      view.on("webglcontextlost", blocked);
      let tiles = false;
      view.on("sourcedata", (e) => {
        if (e.sourceId === "osm" && e.tile?.state === "loaded") tiles = true;
      });
      view.on("error", (e) => {
        if ("tile" in e) blocked();
      });
      view.on("load", () => {
        if (!active) return;
        if (demo) {
          neighbourhood(view, streets);
        } else {
          view.addSource("osm", {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            maxzoom: 19,
            attribution:
              '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
          });
          view.addLayer({ id: "streets", source: "osm", type: "raster" });
        }
        view.addSource("preview", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        view.addLayer({
          id: "preview",
          type: "line",
          source: "preview",
          paint: {
            "line-color": "#3159ce",
            "line-width": 4,
            "line-dasharray": [2, 2],
          },
        });
        if (demo) labels(view);
      });
      view.on("idle", () => {
        if (active && (demo || tiles)) {
          clearTimeout(timeout);
          ready(true);
        }
      });
      pins.current = initial.current.map((v, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pin";
        b.title = v.stall;
        b.textContent = String(i + 1);
        if (demo) {
          const tag = document.createElement("span");
          tag.textContent = v.stall.split(" ")[0];
          b.append(tag);
        }
        b.setAttribute("aria-label", "Open " + v.stall);
        b.onclick = () => callback.current(v.key!);
        return new m.Marker({ element: b })
          .setLngLat([v.lng!, v.lat!])
          .addTo(view);
      });
    }
    create().catch(blocked);
    return () => {
      active = false;
      clearTimeout(timeout);
      instance?.remove();
      map.current = undefined;
      focus.current = "";
      pins.current = [];
    };
  }, [open, failed, key, demo]);
  const geometry = JSON.stringify(
    points.map((v) => [v.lng, v.lat, v.key, v.state]),
  );
  useEffect(() => {
    const view = map.current;
    if (!view || !loaded) return;
    const rows = JSON.parse(geometry) as [number, number, string, string][];
    rows.forEach(([x, y, k], i) => {
      pins.current[i]
        ?.setLngLat([x, y])
        .getElement()
        .setAttribute("aria-pressed", String(k === selected));
    });
    const target = rows.find((v) => v[2] === selected && v[3] !== "Last known");
    const route =
      target && origin
        ? demo
          ? streetPath(
              initial.current[rows.indexOf(target)].stall,
              target.slice(0, 2) as number[],
            )
          : [[origin.lng, origin.lat], target.slice(0, 2) as number[]]
        : [];
    view.getSource<import("maplibre-gl").GeoJSONSource>("preview")?.setData({
      type: "FeatureCollection",
      features: route.length
        ? [
            {
              type: "Feature",
              properties: {},
              geometry: { type: "LineString", coordinates: route },
            },
          ]
        : [],
    });
    if (host.current) host.current.dataset.route = String(route.length);
    if (demo && focus.current !== selected) {
      focus.current = selected;
      const coords = route.length ? route : rows.map(([x, y]) => [x, y]);
      const xs = coords.map((a) => a[0]),
        ys = coords.map((a) => a[1]);
      view.fitBounds(
        [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
        { padding: 60, maxZoom: 18, duration: 350 },
      );
    }
  }, [geometry, loaded, origin, selected, demo]);
  useEffect(() => {
    const view = map.current;
    if (!view || !origin || !loaded) return;
    let pin: Marker | undefined,
      active = true;
    import("maplibre-gl").then((m) => {
      if (!active) return;
      const el = document.createElement("b");
      el.className = "myPoint";
      el.textContent = demo ? "You · demo" : "You";
      pin = new m.Marker({ element: el, anchor: "center" })
        .setLngLat([origin.lng, origin.lat])
        .addTo(view);
    });
    return () => {
      active = false;
      pin?.remove();
    };
  }, [loaded, origin, key, open, failed, demo]);
  return (
    <details
      open={open}
      onToggle={(e) => {
        toggle(e.currentTarget.open);
        if (!e.currentTarget.open) ready(false);
      }}
    >
      <summary>Radar map</summary>
      {open && (
        <>
          <p className="mapHint">
            {demo
              ? "Pattanagere, Bengaluru · simulated carts & customer."
              : "OpenStreetMap · vendor positions. Street labels depend on coverage."}{" "}
            {demo
              ? current
                ? "Estimated walk · not navigation."
                : "Tap a pin."
              : "Select a pin. Lines are estimates."}
          </p>
          {!points.length ? (
            <p>No shared locations available.</p>
          ) : failed ? (
            demo ? (
              <p>Street map unavailable. Choose a simulated stall below.</p>
            ) : (
              <>
                <p>Map unavailable · relative positions only</p>
                <Diagram
                  rows={points}
                  demo={demo}
                  selected={points.find((v) => v.key === selected)?.stall}
                  choose={(name) =>
                    choose(points.find((v) => v.stall === name)!.key!)
                  }
                />
              </>
            )
          ) : (
            <div className="mapFrame">
              <div ref={host} className="street map" />
              {demo && (
                <a
                  className="credit"
                  href="./map-source.txt"
                  target="_blank"
                  rel="noreferrer"
                >
                  © OpenStreetMap contributors · ODbL
                </a>
              )}
            </div>
          )}
          {demo && current && inventory && (
            <div className="osmCredit">
              <button
                onClick={() =>
                  document
                    .querySelector(".results")
                    ?.scrollIntoView({ block: "start" })
                }
              >
                {current.stall} · View stock ↓
              </button>
              <button className="return" onClick={() => choose("")}>
                All stalls
              </button>
            </div>
          )}
          <div className="chips">
            {points.map((v, i) => (
              <button key={v.key} onClick={() => choose(v.key!)}>
                {i + 1} · {v.stall} · {v.state}
              </button>
            ))}
          </div>
        </>
      )}
    </details>
  );
}
