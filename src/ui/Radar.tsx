import { useLocale } from "./locale";
import { translate } from "./i18n";
import { streetPath } from "../../demo/movement";
import { neighbourhood, localData, labels } from "./neighbourhood";
import { useRef, useEffect, useState } from "react";
import type { Listing } from "../market/catalog";
import type { Point } from "../market/rules";
import { Diagram } from "./Diagram";
import type { Map as Street, Marker } from "maplibre-gl";
type Props = {
  follow?: boolean;
  line?: number[][];
  journey?: "walk" | "visit" | "pending" | "arrived";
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
  line,
  follow,
  journey,
}: Props) {
  const [open, toggle] = useState(expanded),
    [failed, fail] = useState(false),
    [loaded, ready] = useState(false);
  const [locale] = useLocale();
  const [replay, again] = useState(0),
    [remaining, progress] = useState(12);
  const customer = useRef<Marker | undefined>(undefined);
  const focus = useRef("");
  const host = useRef<HTMLDivElement>(null),
    map = useRef<Street | undefined>(undefined),
    pins = useRef<Marker[]>([]);
  const points = vendors.filter((v) => v.lat != null && v.lng != null);
  if (line) points.sort((a, b) => a.key!.localeCompare(b.key!));
  const pathKey = JSON.stringify(line || []);
  const current = points.find((v) => v.key === selected);
  const key = JSON.stringify(points.map((v) => v.key)),
    initial = useRef(points),
    callback = useRef(choose);
  useEffect(() => {
    initial.current = points;
    callback.current = choose;
  });
  useEffect(() => {
    if (!open || failed || (key === "[]" && pathKey === "[]")) return;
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
      (JSON.parse(pathKey) as number[][]).forEach((p) =>
        bounds.extend([p[0], p[1]]),
      );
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
        if (!focus.current && view.getContainer().clientWidth > 150)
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
        b.textContent = !demo
          ? String(i + 1)
          : /fruit/i.test(v.category)
            ? "🍊"
            : /green|veg/i.test(v.category)
              ? "🥬"
              : v.state === "Cart"
                ? "🛒"
                : "🧺";
        if (demo) b.classList.add("cartPin");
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
      ready(false);
      map.current = undefined;
      focus.current = "";
      pins.current = [];
    };
  }, [open, failed, key, demo, pathKey]);
  const geometry = JSON.stringify(
    points.map((v) => [v.lng, v.lat, v.key, v.state]),
  );
  useEffect(() => {
    const view = map.current;
    if (!view || !loaded) return;
    const rows = JSON.parse(geometry) as [number, number, string, string][];
    const frames: number[] = [];
    rows.forEach(([x, y, k], i) => {
      const marker = pins.current[i];
      if (!marker) return;
      marker.getElement().setAttribute("aria-pressed", String(k === selected));
      if (
        demo &&
        k === selected &&
        journey &&
        journey !== "walk" &&
        journey !== "pending"
      )
        return;
      const from = marker.getLngLat();
      if (!demo || journey || (from.lng === x && from.lat === y)) {
        marker.setLngLat([x, y]);
        return;
      }
      const time = performance.now();
      function move(now: number) {
        const f = Math.min(1, (now - time) / 950);
        marker.setLngLat([
          from.lng + (x - from.lng) * f,
          from.lat + (y - from.lat) * f,
        ]);
        if (f < 1) frames[i] = requestAnimationFrame(move);
      }
      frames[i] = requestAnimationFrame(move);
    });
    const target = rows.find((v) => v[2] === selected && v[3] !== "Last known");
    const route =
      line ??
      (target && origin
        ? demo
          ? streetPath(
              initial.current[rows.indexOf(target)].stall,
              target.slice(0, 2) as number[],
            )
          : [[origin.lng, origin.lat], target.slice(0, 2) as number[]]
        : []);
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
    if (demo && focus.current !== selected && (rows.length || route.length)) {
      focus.current = selected;
      const coords = route.length ? route : rows.map(([x, y]) => [x, y]);
      const xs = coords.map((a) => a[0]),
        ys = coords.map((a) => a[1]);
      view.fitBounds(
        [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
        { padding: 60, maxZoom: 18, duration: 350 },
      );
    }
    return () => frames.forEach(cancelAnimationFrame);
  }, [geometry, loaded, origin, selected, demo, line, journey]);
  const lat = origin?.lat,
    lng = origin?.lng;
  useEffect(() => {
    if (!follow || lat == null || lng == null || !loaded || !map.current)
      return;
    const view = map.current;
    if (view.isMoving() && !demo) return;
    view.easeTo({
      center: [lng, lat],
      duration: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 200,
      easing: (x) => x,
    });
  }, [follow, lat, lng, loaded, demo]);
  const hasOrigin = !!origin;
  const currentOrigin = useRef(origin);
  useEffect(() => {
    currentOrigin.current = origin;
    if (origin && customer.current && !journey)
      customer.current.setLngLat([origin.lng, origin.lat]);
  }, [origin, journey]);
  useEffect(() => {
    const view = map.current;
    if (!view || !hasOrigin || !loaded) return;
    let pin: Marker | undefined,
      active = true;
    import("maplibre-gl").then((m) => {
      const origin = currentOrigin.current;
      if (!active || !origin) return;
      const el = document.createElement("b");
      el.className = "myPoint";
      el.textContent = demo ? "You · demo" : "You";
      customer.current = pin = new m.Marker({ element: el, anchor: "center" })
        .setLngLat([origin.lng, origin.lat])
        .addTo(view);
    });
    return () => {
      active = false;
      pin?.remove();
      customer.current = undefined;
    };
  }, [loaded, hasOrigin, key, open, failed, demo]);
  useEffect(() => {
    if (
      !demo ||
      !loaded ||
      !open ||
      !journey ||
      journey === "pending" ||
      !selected
    )
      return;
    const index = initial.current.findIndex((v) => v.key === selected),
      v = initial.current[index];
    if (!v) return;
    const path = streetPath(v.stall, [v.lng!, v.lat!]);
    if (path.length < 2) return;
    if (journey !== "walk") path.reverse();
    const lengths = path
      .slice(1)
      .map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
    const total = lengths.reduce((a, b) => a + b, 0),
      started = performance.now();
    let frame = 0,
      last = -1;
    function animate(time: number) {
      const f =
        journey === "arrived" ? 1 : Math.min(1, (time - started) / 12000);
      const left = Math.ceil(12 * (1 - f));
      if (left !== last) {
        progress(left);
        last = left;
      }
      let d = total * f,
        j = 0;
      while (j < lengths.length - 1 && d > lengths[j]) {
        d -= lengths[j];
        j++;
      }
      const here = path[j].map(
        (x, k) => x + ((path[j + 1][k] - x) * d) / (lengths[j] || 1),
      );
      const marker =
        journey === "walk" ? customer.current : pins.current[index];
      marker?.setLngLat([here[0], here[1]]);
      if (f < 1 || !marker) frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      if (origin) customer.current?.setLngLat([origin.lng, origin.lat]);
      pins.current[index]?.setLngLat([v.lng!, v.lat!]);
    };
  }, [demo, loaded, open, journey, selected, replay, origin, key]);
  return (
    <details
      open={open}
      onToggle={(e) => {
        toggle(e.currentTarget.open);
        if (!e.currentTarget.open) ready(false);
      }}
    >
      <summary>{translate("Radar map", locale)}</summary>
      {open && (
        <>
          <p className="mapHint">
            {demo
              ? "Pattanagere, Bengaluru · " +
                translate("Simulated carts and customer", locale) +
                "."
              : "OpenStreetMap · vendor positions. Street labels depend on coverage."}{" "}
            {demo
              ? current
                ? "Estimated walk · not navigation."
                : translate("Tap a pin.", locale)
              : "Select a pin. Lines are estimates."}
          </p>
          {!points.length && !line?.length ? (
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
          {demo && journey && current && (
            <div className="trip" key={selected}>
              <b>{current.stall}</b>
              <span>
                {translate("Simulated movement", locale)} ·{" "}
                {journey === "pending"
                  ? translate("Waiting for visit agreement", locale)
                  : journey === "arrived"
                    ? translate("Vendor arrived", locale)
                    : remaining === 0
                      ? translate("Arrived in preview", locale)
                      : (journey === "visit"
                          ? translate("Cart approaching", locale)
                          : translate("Walking to stall", locale)) +
                        " · " +
                        remaining +
                        "s preview"}
              </span>
              {["walk", "visit"].includes(journey) && (
                <button onClick={() => again((n) => n + 1)}>
                  {translate("Replay", locale)}
                </button>
              )}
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
