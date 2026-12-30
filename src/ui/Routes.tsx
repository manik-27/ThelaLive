import { useState } from "react";
import { corridor, distance, sharedPoint, dayIST } from "../market/rules";
import type { Snapshot, Fields } from "../market/model";
import Radar from "./Radar";
import tracks from "../../demo/tracks.json";
import { useLocale } from "./locale";
import { translate } from "./i18n";
type Walk = NonNullable<Snapshot["walks"]>[number];
const point = ([lng, lat]: number[]) => ({ lng, lat });
export function walkDistance(
  points: number[][],
  v: { lat: number; lng: number },
) {
  let travelled = 0,
    best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = point(points[i - 1]),
      b = point(points[i]),
      d = distance(a, b);
    const pieces = Math.ceil(d / 190);
    for (let j = 0; j < pieces; j++) {
      const at = (n: number) => ({
        lat: a.lat + ((b.lat - a.lat) * n) / pieces,
        lng: a.lng + ((b.lng - a.lng) * n) / pieces,
      });
      const hit = corridor(at(j), at(j + 1), v);
      if (hit)
        best = Math.min(
          best,
          travelled + (d * j) / pieces + hit.ahead + hit.detour,
        );
    }
    travelled += d;
  }
  return best;
}
type Props = {
  data: Snapshot;
  act: (a: string, f: Fields) => Promise<void>;
  demo?: boolean;
};
function Editor({ walk, act, demo }: Omit<Props, "data"> & { walk?: Walk }) {
  const [error, show] = useState("");
  return (
    <details>
      <summary>{walk ? "Edit route" : "Save a route"}</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const points = demo
            ? Object.values(tracks)[Number(f.get("path"))]
            : [
                [Number(f.get("startLng")), Number(f.get("startLat"))],
                [Number(f.get("endLng")), Number(f.get("endLat"))],
              ];
          if (
            !points ||
            points.length < 2 ||
            distance(point(points[0]), point(points.at(-1)!)) < 1
          )
            return show("Choose two different points.");
          show("");
          void act("saveWalk", {
            id: walk?.id || 0,
            label: String(f.get("label")),
            points: JSON.stringify(points),
          });
        }}
      >
        <label>
          Route name
          <input
            required
            name="label"
            maxLength={60}
            defaultValue={walk?.label}
          />
        </label>
        {demo ? (
          <label>
            Simulated endpoint
            <select
              name="path"
              defaultValue={Math.max(
                0,
                Object.values(tracks).findIndex(
                  (p) => JSON.stringify(p) === JSON.stringify(walk?.points),
                ),
              )}
            >
              {Object.keys(tracks).map((n, i) => (
                <option key={n} value={i}>
                  Junction → {n}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <>
            <p>
              Enter your own walking segment. The line is an estimate. Your
              route stays private.
            </p>
            {["startLat", "startLng", "endLat", "endLng"].map((n, i) => (
              <label key={n}>
                {i < 2 ? "Start" : "End"} {i % 2 ? "longitude" : "latitude"}
                <input
                  name={n}
                  type="number"
                  step="any"
                  required
                  min={i % 2 ? -180 : -90}
                  max={i % 2 ? 180 : 90}
                  defaultValue={walk?.points[i < 2 ? 0 : 1][i % 2 ? 0 : 1]}
                />
              </label>
            ))}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button>Save route</button>
      </form>
    </details>
  );
}
export function Routes({ data, act, demo }: Props) {
  const [selected, set] = useState(0),
    [stall, choose] = useState(""),
    [locale] = useLocale();
  const walk = data.walks?.find((w) => w.id === selected);
  const vendors = walk
    ? data.vendors.flatMap((v) => {
        const p = sharedPoint(v, data.now);
        if (!v.online || v.status !== "approved" || !p) return [];
        const d = walkDistance(walk.points, p);
        if (!Number.isFinite(d)) return [];
        return [
          {
            ...p,
            key: v.id,
            id: 0,
            stall: v.name,
            state: v.kind,
            area: v.area,
            category: v.category,
            name: v.name,
            eta: Math.max(1, Math.ceil(d / 80)),
            price: 0,
            unit: "",
            stock: 0,
            discount: 0,
          },
        ];
      })
    : [];
  return (
    <section className="walks">
      <h3>{translate("Saved Routes", locale)}</h3>
      {demo && (
        <small>Fictional endpoints on mapped Pattanagere streets.</small>
      )}
      {walk ? (
        <>
          <h3>{walk.label}</h3>
          <button onClick={() => set(0)}>← All routes</button>
          <p>Only sellers within 80 m of this path · estimated walk</p>
          {
            <Radar
              demo={!!demo}
              line={walk.points}
              vendors={vendors}
              origin={point(walk.points[0])}
              expanded
              selected={stall}
              choose={choose}
            />
          }
          {!vendors.length && <p>No vendors on this route right now.</p>}
          {vendors.map((v) => (
            <details key={v.key} open={v.key === stall}>
              <summary
                onClick={(e) => {
                  e.preventDefault();
                  choose(stall === v.key ? "" : v.key);
                }}
              >
                {v.name} · {v.eta} min · {v.area}
              </summary>
              {data.products
                .filter(
                  (p) =>
                    p.vendor === v.key &&
                    p.stock &&
                    p.fresh_until >= dayIST(data.now),
                )
                .map((p) => (
                  <p key={p.id}>
                    {p.name} · ₹{p.price}/{p.unit} · {p.stock} available
                  </p>
                ))}
            </details>
          ))}
        </>
      ) : (
        <>
          {data.walks?.map((w) => (
            <article key={w.id}>
              <b>{w.label}</b>
              <button
                onClick={() => {
                  set(w.id);
                  choose("");
                }}
              >
                I&apos;m walking this route
              </button>
              <Editor walk={w} act={act} demo={demo} />
              <button onClick={() => act("deleteWalk", { id: w.id })}>
                Delete route
              </button>
            </article>
          ))}
          <Editor act={act} demo={demo} />
        </>
      )}
    </section>
  );
}
