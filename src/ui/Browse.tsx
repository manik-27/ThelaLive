import { equivalent } from "../market/shopping";
import { ShopNav } from "./ShopNav";
import type { Shop } from "./Cart";
import { Diagram } from "./Diagram";
import { useState, useEffect, useRef } from "react";
import type { Listing } from "../market/catalog";
import { sample } from "./sample";
import { distance } from "../market/rules";

export function StreetMap({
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
  const onChoose = useRef(choose);
  useEffect(() => {
    onChoose.current = choose;
  }, [choose]);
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
        b.onclick = () => onChoose.current(v.stall);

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
  }, [points, fallback]);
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
  shop,
  initial,
  live,
  close,
  standalone,
  unavailable = false,
}: {
  initial?: string;
  shop?: Shop;
  standalone?: boolean;
  close?: () => void;
  signIn?: (product?: string, sample?: boolean) => void;
  live: Listing[];
  unavailable?: boolean;
}) {
  const [area, locate] = useState("");
  const [preview, switchTo] = useState<boolean>(),
    [filter, set] = useState("All"),
    [shortcut, setShortcut] = useState("Home"),
    [search, query] = useState(initial || ""),
    [vendor, choose] = useState(""),
    [map, show] = useState(false),
    [play, run] = useState(false);
  const demo = preview ?? !live.length,
    items = demo ? (shop?.practice ?? sample) : live;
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
  const previous = useRef({ search: "", filter: "All", top: 0 });
  function detail(name: string) {
    if (!vendor) previous.current = { search, filter, top: window.scrollY };
    query("");
    set("All");
    choose(name);
  }
  function back() {
    query(previous.current.search);
    set(previous.current.filter);
    choose("");
    requestAnimationFrame(() => window.scrollTo(0, previous.current.top));
  }
  function clear() {
    set("All");
    query("");
    choose("");
  }
  return (
    <section className="browse">
      {signIn && (
        <>
          <ShopNav
            guest
            active={shortcut}
            open={(next) => {
              if (next === "Profile") return signIn();
              if (next === "Cart") {
                setShortcut(next);
                return;
              }
              setShortcut(next);
              show(false);
              if (next === "Home") {
                clear();
                locate("");
                run(false);
              }
              window.scrollTo(0, 0);
            }}
          />
          {shortcut === "Cart" && (
            <aside className="guestPrompt" role="status">
              Sign in to add items, reserve stock or practice checkout.{" "}
              <button onClick={() => signIn()}>Sign in for cart</button>
              <button onClick={() => setShortcut("Home")}>Keep browsing</button>
            </aside>
          )}
        </>
      )}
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
            IST.{" "}
            {shop
              ? "Practice checkout only. No real orders or payments."
              : "Sign in to practice checkout. No real orders."}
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
            choose={detail}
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
                  detail(v.stall);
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
          <button onClick={back}>← Back to results</button>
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
            <h3>
              <button
                className="itemTitle"
                onClick={() => {
                  detail(p.stall);
                  document.querySelector(".browse")?.scrollIntoView();
                }}
              >
                {p.name}
              </button>
            </h3>
            <span>
              <b>₹{Math.round((p.price * (100 - p.discount)) / 100)}</b> /{" "}
              {p.unit} {p.discount > 0 && <del>₹{p.price}</del>}
            </span>
            <small>
              {p.stock} available · {p.area}
            </small>
            <button
              className="stall"
              onClick={() => {
                detail(p.stall);
                document.querySelector(".browse")?.scrollIntoView();
              }}
            >
              {p.stall} →
            </button>
            {!demo && (
              <details>
                <summary>Compare pickup prices</summary>
                <p>
                  Whole packs for one {p.unit}. Visit fees unknown until quoted.
                </p>
                {live.flatMap((row) => {
                  const qty = equivalent(p, row, 1);
                  return qty && row.stock >= qty
                    ? [
                        <p key={row.id}>
                          {row.stall} · {row.area} · ₹
                          {qty *
                            Math.round(
                              (row.price * (100 - row.discount)) / 100,
                            )}{" "}
                          for {qty} {row.unit}
                        </p>,
                      ]
                    : [];
                })}
              </details>
            )}
            {shop && shop.controls(p.id)}
            {demo && signIn && (
              <button className="addItem" onClick={() => signIn(p.name, true)}>
                Sign in to practice
              </button>
            )}
            {!demo && signIn && (
              <button onClick={() => signIn(p.name)}>Sign in to reserve</button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
