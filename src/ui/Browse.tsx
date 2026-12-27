import { Diagram } from "./Diagram";
import { useState, useEffect, useRef } from "react";
import type { Listing } from "../market/catalog";
import { sample } from "./sample";
import { distance } from "../market/rules";

function StreetMap({
  vendors,
  choose,
  moving,
  demo,
  selected,
}: {
  vendors: Listing[];
  choose: (s: string) => void;
  moving: boolean;
  demo: boolean;
  selected: string;
}) {
  const host = useRef<HTMLDivElement>(null),
    [fallback, switchMap] = useState<"blocked" | "manual" | null>(null),
    [loaded, ready] = useState(false);
  const markers = useRef<HTMLButtonElement[]>([]);
  const selectedName = useRef(selected);
  useEffect(() => {
    selectedName.current = selected;
    markers.current.forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(b.title.startsWith(selected + " · ")),
      ),
    );
  }, [selected]);
  const playing = useRef(moving);
  useEffect(() => {
    playing.current = moving;
  }, [moving]);
  const points = JSON.stringify(
    vendors.filter((v) => v.lng != null && v.lat != null),
  );
  useEffect(() => {
    if (fallback) return;
    let active = true,
      map: import("maplibre-gl").Map | undefined,
      timer: ReturnType<typeof setInterval> | undefined;
    const blocked = () => {
      if (active) switchMap("blocked");
    };
    const timeout = setTimeout(blocked, 8000);
    async function draw() {
      const m = await import("maplibre-gl");
      if (!active || !host.current) return;
      const rows: Listing[] = JSON.parse(points);
      if (!rows.length) {
        blocked();
        return;
      }
      const bounds = new m.LngLatBounds();
      rows.forEach((v) => bounds.extend([v.lng!, v.lat!]));
      map = new m.Map({
        bounds,
        fitBoundsOptions: { padding: 46, maxZoom: 15 },
        container: host.current,
        style: {
          version: 8,
          sources: {
            osm: {
              type: "raster",
              tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
              tileSize: 256,
              maxzoom: 19,
              attribution:
                '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
            },
          },
          layers: [{ id: "streets", type: "raster", source: "osm" }],
        },
        attributionControl: { compact: false },
      });
      let decoded = false;
      map.on("sourcedata", (e) => {
        if (e.sourceId === "osm" && e.tile?.state === "loaded") decoded = true;
      });
      map.on("idle", () => {
        if (active && decoded && map?.areTilesLoaded()) {
          clearTimeout(timeout);
          ready(true);
        }
      });
      map.on("error", (e) => {
        if (("sourceId" in e && e.sourceId === "osm") || "tile" in e) blocked();
      });
      map.on("webglcontextlost", blocked);
      markers.current = [];
      const pins = rows.map((v, i) => {
        const b = document.createElement("button");
        b.className = "pin";
        b.textContent = String(i + 1);
        b.setAttribute(
          "aria-pressed",
          String(selectedName.current === v.stall),
        );
        markers.current.push(b);
        b.title = v.stall + " · " + v.state;
        b.setAttribute("aria-label", "Open " + v.stall);
        b.onclick = () => choose(v.stall);

        return new m.Marker({ element: b })
          .setLngLat([v.lng!, v.lat!])
          .addTo(map!);
      });

      let tick = 0;
      if (rows.some((v) => v.state === "Moving"))
        timer = setInterval(() => {
          if (!playing.current) return;
          tick++;
          rows.forEach((v, i) => {
            if (v.state === "Moving")
              pins[i].setLngLat([
                v.lng! + 0.001 * Math.sin((tick * Math.PI) / 20),
                v.lat!,
              ]);
          });
        }, 1000);
    }
    draw().catch(blocked);
    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(timeout);
      markers.current = [];
      map?.remove();
    };
  }, [points, choose, fallback]);
  const rows: Listing[] = JSON.parse(points);
  if (!rows.length) return <p>No shared locations. Select a vendor below.</p>;
  return (
    <>
      <div className="mapState">
        {fallback === "blocked" && "Street tiles unavailable. "}
        {fallback
          ? demo
            ? "Sample route diagram · fictional stops, not to scale"
            : "Approximate positions only · no street routing"
          : loaded
            ? "OpenStreetMap · " +
              (demo ? "fictional stops" : "approximate locations")
            : "Loading street tiles…"}
        <button
          onClick={() => {
            ready(false);
            switchMap(fallback ? null : "manual");
          }}
        >
          {fallback ? "Try street map" : "Use diagram"}
        </button>
        {selected && (
          <p>
            Selected · <b>{selected}</b>
          </p>
        )}
      </div>
      {fallback ? (
        <Diagram
          rows={rows}
          demo={demo}
          selected={selected}
          choose={choose}
          moving={moving}
        />
      ) : (
        <div ref={host} className="street" />
      )}
    </>
  );
}
export default function Browse({
  signIn,
  live,
  close,
  standalone,
  unavailable = false,
}: {
  standalone?: boolean;
  close?: () => void;
  signIn?: (product?: string) => void;
  live: Listing[];
  unavailable?: boolean;
}) {
  const [area, locate] = useState("");
  const [preview, switchTo] = useState<boolean>(),
    [filter, set] = useState("All"),
    [search, query] = useState(""),
    [vendor, choose] = useState(""),
    [map, show] = useState(false),
    [play, run] = useState(false);
  const demo = preview ?? !live.length,
    items = demo ? sample : live;
  const local = items.filter((p) => !area || p.area === area);
  const vendors = [...new Map(local.map((i) => [i.stall, i])).values()];
  const current = vendors.find((v) => v.stall === vendor);
  const filtered = local.filter(
    (p) =>
      (!current || p.stall === current.stall) &&
      (filter === "All" ||
        (filter === "Sunset deals" ? p.discount > 0 : p.category === filter)) &&
      [p.name, p.stall, p.category, p.area]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  function clear() {
    set("All");
    query("");
    choose("");
  }
  return (
    <section className="browse">
      <div className="mode">
        <strong>{demo ? "Sample market · Bengaluru" : "Live market"}</strong>
        <button
          onClick={() => {
            if (close) return close();
            locate("");
            switchTo(!demo);
            clear();
            show(false);
            run(false);
          }}
        >
          {standalone
            ? "Back to demo"
            : demo
              ? "View live market"
              : "View sample market"}
        </button>
      </div>
      <p>
        {demo ? (
          <>
            {!close &&
              !live.length &&
              (unavailable
                ? "Live market unavailable. "
                : "No live stock listed. ")}
            Fictional vendors, illustrated produce and simulated routes at 8 pm
            IST. Browsing only.
            {standalone
              ? " Return to the demo and choose Walking to try a simulated basket."
              : close
                ? " Switch to live listings and choose Walking for your real list. Sample items cannot be added."
                : ""}
          </>
        ) : (
          "Approved vendors · approximate locations · Sunset deals from 7:30 to 9:30 pm IST"
        )}
      </p>
      <div className="tools">
        <select
          aria-label="Pickup area"
          value={area}
          onChange={(e) => {
            locate(e.target.value);
            clear();
          }}
        >
          <option value="">All areas</option>
          {[...new Set(items.map((i) => i.area))].map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Search market"
          placeholder="Search produce, vendors or area"
          value={search}
          onChange={(e) => query(e.target.value)}
        />
        <button aria-expanded={map} onClick={() => show(!map)}>
          {map ? "Hide map" : "Vendor map"}
        </button>
      </div>
      {map && vendors.length > 0 && (
        <>
          <StreetMap
            key={String(demo) + area}
            demo={demo}
            selected={current?.stall || ""}
            vendors={vendors}
            choose={choose}
            moving={demo && play}
          />
          {demo && (
            <button onClick={() => run(!play)}>
              {play ? "Pause routes" : "Play sample routes"}
            </button>
          )}
          <div className="chips">
            {vendors.map((v) => (
              <button
                key={v.stall}
                aria-pressed={vendor === v.stall}
                onClick={() => {
                  clear();
                  choose(v.stall);
                }}
              >
                {v.lng != null && v.lat != null
                  ? vendors
                      .filter((s) => s.lng != null && s.lat != null)
                      .indexOf(v) +
                    1 +
                    ". "
                  : ""}
                {v.stall} · {v.state === "Moving" && !play ? "Paused" : v.state}
              </button>
            ))}
          </div>
        </>
      )}
      {current && (
        <div className="detail">
          <button onClick={clear}>All vendors</button>
          <h2>{current.stall}</h2>
          {current.area} ·{" "}
          {current.state === "Moving" && !play ? "Paused" : current.state}
          {demo &&
            " · " +
              Math.round(
                distance(
                  { lat: 12.921, lng: 77.5 },
                  { lat: current.lat!, lng: current.lng! },
                ),
              ) +
              " m from sample starting point"}
        </div>
      )}
      <div className="chips categories">
        {[
          ...new Set(["All", "Sunset deals", ...items.map((i) => i.category)]),
        ].map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => set(f)}>
            {demo && ["Fruit", "Greens", "Vegetables"].includes(f) && (
              <span
                aria-hidden="true"
                style={{
                  backgroundImage:
                    "url(" +
                    (standalone ? "." : "") +
                    "/produce/" +
                    (f === "Fruit" ? 6 : f === "Vegetables" ? 3 : 10) +
                    ".webp)",
                }}
              />
            )}
            {f}
          </button>
        ))}
      </div>
      {!filtered.length && (
        <p>
          {!items.length
            ? unavailable
              ? "Live inventory unavailable."
              : "No live stock listed yet."
            : "No matches."}{" "}
          <button
            onClick={() => {
              clear();
              if (!items.length) switchTo(true);
            }}
          >
            {items.length ? "Clear filters" : "Explore sample"}
          </button>
        </p>
      )}
      {filter === "All" &&
        !current &&
        !search &&
        local.some((p) => p.discount > 0) && (
          <section className="sunsetRow">
            <div>
              <b>Sunset specials</b>
              <small>{demo ? "Sample prices" : "7:30 – 9:30 pm IST"}</small>
            </div>
            {local
              .filter((p) => p.discount > 0)
              .slice(0, 4)
              .map((p) => (
                <button key={p.id} onClick={() => query(p.name)}>
                  {p.name} · ₹{Math.round(p.price * (1 - p.discount / 100))}/
                  {p.unit} <del>₹{p.price}</del>
                </button>
              ))}
          </section>
        )}
      <div className="shelves">
        {filtered.map((p) => (
          <article key={p.id}>
            {demo && (
              <>
                <span className="tag">Sample</span>
                <div
                  role="img"
                  aria-label={p.name + " illustration"}
                  style={{
                    backgroundImage:
                      "url(" + (standalone ? "." : "") + p.picture + ")",
                  }}
                />
              </>
            )}
            <h3>{p.name}</h3>
            <b>₹{Math.round((p.price * (100 - p.discount)) / 100)}</b> /{" "}
            {p.unit} {p.discount > 0 && <del>₹{p.price}</del>}
            <small>
              {p.stock} available · {p.area}
            </small>
            <button
              className="stall"
              onClick={() => {
                clear();
                choose(p.stall);
                document.querySelector(".browse")?.scrollIntoView();
              }}
            >
              {p.stall} →
            </button>
            {!demo && signIn && (
              <button onClick={() => signIn(p.name)}>Sign in to reserve</button>
            )}
          </article>
        ))}
      </div>
      {signIn && (
        <nav className="guestNav" aria-label="Guest shortcuts">
          <button
            onClick={() => {
              clear();
              show(false);
              window.scrollTo(0, 0);
            }}
          >
            Browse
          </button>
          <button
            onClick={() => {
              show(true);
              window.scrollTo(0, 0);
            }}
          >
            Map
          </button>
          <button
            onClick={() => {
              clear();
              show(false);
              set("Sunset deals");
              window.scrollTo(0, 0);
            }}
          >
            Deals
          </button>
          <button onClick={() => signIn()}>Sign in</button>
        </nav>
      )}
    </section>
  );
}
