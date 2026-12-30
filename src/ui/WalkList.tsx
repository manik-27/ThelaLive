import { useLocale } from "./locale";
import { translate } from "./i18n";
import { useState, useEffect } from "react";
import type { Product, Snapshot, Fields } from "../market/model";
import type { Shop } from "./Cart";
import { distance, dayIST, sharedPoint, type Point } from "../market/rules";
import { walkDistance } from "./Routes";
import Radar from "./Radar";
const point = ([lng, lat]: number[]) => ({ lng, lat });
function along(path: number[][], metres: number) {
  for (let i = 1; i < path.length; i++) {
    const a = point(path[i - 1]),
      b = point(path[i]),
      d = distance(a, b);
    if (metres <= d)
      return {
        lat: a.lat + ((b.lat - a.lat) * metres) / d,
        lng: a.lng + ((b.lng - a.lng) * metres) / d,
      };
    metres -= d;
  }
  return point(path.at(-1)!);
}
export function WalkList({
  children,
  data,
  demo,
  act,
  price,
  shop,
  openProfile,
}: {
  children: React.ReactNode;
  data: Snapshot;
  demo?: boolean;
  act: (a: string, f: Fields) => Promise<void>;
  price: (p: Product) => number;
  shop: Shop;
  openProfile: () => void;
}) {
  const [locale] = useLocale(),
    t = (s: string) => translate(s, locale);
  const [follow, track] = useState(false);
  const [route, pick] = useState(0),
    [active, start] = useState(false),
    [paused, pause] = useState(false),
    [gps, fix] = useState<Point>(),
    [metres, advance] = useState(0),
    [hint, set] = useState(""),
    [stall, choose] = useState(""),
    [summary, report] = useState("");
  const walk = data.walks?.find((w) => w.id === route) || data.walks?.[0];
  const path = walk?.points || [];
  const length = path
    .slice(1)
    .reduce((sum, p, i) => sum + distance(point(path[i]), point(p)), 0);
  const routeId = walk?.id;
  useEffect(() => {
    if (!active || paused || !routeId) return;
    if (demo) {
      const id = setInterval(
        () => advance((v) => Math.min(length, v + 2)),
        200,
      );
      return () => clearInterval(id);
    }
    if (!navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (coords.accuracy > 100) {
          set("Location imprecise. Walk paused.");
          pause(true);
          return;
        }
        fix({ lat: coords.latitude, lng: coords.longitude });
        set("");
      },
      () => {
        set("Location unavailable. Allow GPS to resume.");
        pause(true);
      },
      { timeout: 10000, enableHighAccuracy: true },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [active, paused, demo, length, routeId]);
  if (!active || !walk)
    return (
      <>
        <section className="walkStart">
          {summary && <p role="status">{summary}</p>}
          {walk ? (
            <>
              <label>
                {t("Saved route")}
                <select value={walk.id} onChange={(e) => pick(+e.target.value)}>
                  {data.walks?.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                disabled={!data.items.length}
                onClick={() => {
                  if (!demo && !navigator.geolocation)
                    return set("Location unavailable");
                  start(true);
                  advance(0);
                  fix(undefined);
                  pause(false);
                  set("");
                  choose("");
                }}
              >
                {!demo && "Use my GPS · "}
                {walk.label === "College to Home"
                  ? t("Start Walking Home")
                  : walk.label === "College to Metro"
                    ? t("Start Walking to Metro")
                    : t("Start Walking") + " " + walk.label}
              </button>
              {!data.items.length && <p>Add an item to start walking.</p>}
            </>
          ) : (
            <button onClick={openProfile}>Save a route in Profile</button>
          )}
          <details>
            <summary>Paste shopping list</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const input = String(new FormData(e.currentTarget).get("text"))
                  .trim()
                  .split("\n");
                const lines = input.map((s) => {
                  const m = s
                    .trim()
                    .match(/^(.+?)\s+(\d+)\s+(kg|bunch|piece|4 pcs)$/i);
                  return m
                    ? { name: m[1], qty: Number(m[2]), unit: m[3] }
                    : null;
                });
                if (lines.includes(null) || lines.length > 30)
                  return set(
                    "Use one item per line, like Tomatoes 2 kg. Up to 30 lines.",
                  );
                set("");
                void act("importList", { lines: JSON.stringify(lines) });
              }}
            >
              <label>
                One item per line
                <textarea
                  name="text"
                  placeholder={"Tomatoes 2 kg\nSpinach 1 bunch"}
                  required
                />
              </label>
              <button>Import list</button>
            </form>
          </details>
          {hint && <p role="alert">{hint}</p>}
        </section>
        {children}
      </>
    );
  const origin = demo ? along(path, metres) : gps;
  const matches = data.vendors
    .flatMap((v) => {
      const p = sharedPoint(v, data.now);
      if (
        !p ||
        !v.online ||
        v.status !== "approved" ||
        !Number.isFinite(walkDistance(path, p))
      )
        return [];
      const goods = data.products.filter(
        (g) =>
          g.vendor === v.id &&
          g.fresh_until >= dayIST(data.now) &&
          data.items.some(
            (i) =>
              i.name.toLowerCase() === g.name.toLowerCase() &&
              i.unit.toLowerCase() === g.unit.toLowerCase() &&
              g.stock >= i.qty,
          ),
      );
      return goods.length
        ? [
            {
              ...p,
              goods,
              metres: origin ? Math.round(distance(origin, p)) : null,
              key: v.id,
              id: 0,
              stall: v.name,
              state: v.kind,
              area: v.area,
              category: v.category,
              name: v.name,
              price: 0,
              unit: "",
              stock: 0,
              discount: 0,
            },
          ]
        : [];
    })
    .sort(
      (a, b) =>
        Number(b.key === stall) - Number(a.key === stall) ||
        (a.metres ?? 0) - (b.metres ?? 0),
    );
  return (
    <section className="journey">
      <h2>{walk.label}</h2>
      <p>
        {demo
          ? t("Simulated walk") + " · 10 m/s preview"
          : "GPS walk · estimated segment"}{" "}
        · {Math.round(length)} m · {matches.length} matching stalls
      </p>
      <div className="controls">
        <button onClick={() => pause(!paused)}>
          {locale
            ? t(paused ? "Resume walk" : "Pause walk")
            : paused
              ? "Resume"
              : "Pause"}
        </button>
        <button
          onClick={() => {
            start(false);
            set("");
            report(
              walk.label +
                " · " +
                matches.length +
                " matching stalls · " +
                data.items.length +
                " items remaining",
            );
          }}
        >
          {t("Stop walk")}
        </button>
        <button aria-pressed={follow} onClick={() => track(!follow)}>
          {t("Follow me")} · {follow ? "ON" : "OFF"}
        </button>
      </div>
      {hint && <p role="alert">{hint}</p>}
      {demo && metres >= length && <b>End of route</b>}
      <Radar
        demo={!!demo}
        expanded
        origin={origin}
        follow={follow && !paused}
        line={path}
        vendors={matches}
        selected={stall}
        choose={choose}
      />
      {!matches.length && <p>No matching stock within 80 m of this route.</p>}
      {matches.map((v) => (
        <article key={v.key}>
          <h3>{v.stall}</h3>
          <p>
            {v.metres == null
              ? "Waiting for GPS"
              : (v.metres <= 100 ? "Nearby · " : "") +
                v.metres +
                " m · ≈ " +
                Math.max(1, Math.ceil(v.metres / 75)) +
                " min walk"}
          </p>
          {v.goods.map((g) => (
            <div key={g.id}>
              {g.name} · ₹{price(g)}/{g.unit} · {g.stock} available{" "}
              {shop.controls(g.id)}
              <button
                className="return"
                onClick={() =>
                  act("remove", {
                    id: data.items.find(
                      (i) =>
                        i.name.toLowerCase() === g.name.toLowerCase() &&
                        i.unit.toLowerCase() === g.unit.toLowerCase(),
                    )!.id,
                  })
                }
              >
                {t("Mark fulfilled")}
              </button>
            </div>
          ))}
        </article>
      ))}
    </section>
  );
}
