import { useState, useEffect, useRef } from "react";
import type { Listing } from "../market/catalog";
import { sample } from "./sample";
import { distance } from "../market/rules";

function StreetMap({
  vendors,
  choose,
  moving,
}: {
  vendors: Listing[];
  choose: (s: string) => void;
  moving: boolean;
}) {
  const host = useRef<HTMLDivElement>(null),
    [failed, fail] = useState(false);
  const playing = useRef(moving);
  useEffect(() => {
    playing.current = moving;
  }, [moving]);
  const points = JSON.stringify(
    vendors.filter((v) => v.lng != null && v.lat != null),
  );
  useEffect(() => {
    let active = true,
      map: import("maplibre-gl").Map | undefined,
      timer: ReturnType<typeof setInterval> | undefined;
    async function draw() {
      const m = await import("maplibre-gl");
      if (!active || !host.current) return;
      const rows: Listing[] = JSON.parse(points);
      if (!rows.length) {
        fail(true);
        return;
      }
      map = new m.Map({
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
      map.on("error", () => {
        if (active) fail(true);
      });
      const bounds = new m.LngLatBounds();
      const pins = rows.map((v) => {
        const b = document.createElement("button");
        b.className = "pin";
        b.textContent = v.stall.slice(0, 1);
        b.title = v.stall + " · " + v.state;
        b.setAttribute("aria-label", "Open " + v.stall);
        b.onclick = () => choose(v.stall);
        bounds.extend([v.lng!, v.lat!]);
        return new m.Marker({ element: b })
          .setLngLat([v.lng!, v.lat!])
          .addTo(map!);
      });
      map.fitBounds(bounds, { padding: 46, maxZoom: 15, duration: 0 });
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
    draw().catch(() => {
      if (active) fail(true);
    });
    return () => {
      active = false;
      clearInterval(timer);
      map?.remove();
    };
  }, [points, choose]);
  return (
    <>
      {failed && <p>Street map unavailable. Use the vendor list.</p>}
      <div ref={host} className="street" />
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
          <StreetMap vendors={vendors} choose={choose} moving={demo && play} />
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
