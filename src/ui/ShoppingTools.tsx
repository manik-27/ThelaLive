import type { Fields, Snapshot, Hold, Product } from "../market/model";
import { dayIST, distance, sharedPoint, type Point } from "../market/rules";
import { rankStops, equivalent } from "../market/shopping";
import { useState } from "react";
export function RoutePlan({ data, demo }: { data: Snapshot; demo?: boolean }) {
  const list = rankStops(
    data.stops,
    data.products.filter((p) => p.vendor === data.me.id),
    dayIST(data.now),
  );
  return (
    <details>
      <summary>Suggested stops · today</summary>
      <p>
        {demo ? "Fictional market · synthetic community totals. " : ""}Ranked by
        the share of requested units your fresh stock could cover at each stop
        independently. Each time window needs five verified shoppers. No
        individual locations, travel estimates or guaranteed sales.
      </p>
      {!list.length && (
        <p>
          No qualifying area matches your stock yet. Use the sales plan below.
        </p>
      )}
      <ol>
        {list.map((s, i) => (
          <li key={i}>
            <b>
              {s.area} · {s.period}
            </b>{" "}
            · {s.name} · {s.qty} {s.unit} requested, {s.stock} on hand ·{" "}
            {Math.round(s.coverage * 100)}% coverage.{" "}
            {s.qty > s.stock
              ? "Check the shortfall of " +
                (s.qty - s.stock) +
                " " +
                s.unit +
                " against your sales plan."
              : "Existing stock covers this signal."}
          </li>
        ))}
      </ol>
    </details>
  );
}
export function Correction({
  data,
  h,
  act,
}: {
  data: Snapshot;
  h: Hold;
  act: (a: string, f: Fields) => Promise<void>;
}) {
  const [product, set] = useState(h.product);
  const pending = data.changes.find((c) => c.pickup === h.id),
    buyer = data.me.role === "customer";
  const options = data.products.filter(
    (p) =>
      p.vendor === h.vendor &&
      (p.stock || p.id === h.product) &&
      p.fresh_until >= dayIST(data.now),
  );
  if (pending)
    return (
      <div className="notice">
        Proposed for {h.name} → {pending.name} · {pending.qty} {pending.unit} ×
        ₹{pending.price} = ₹{pending.qty * pending.price}. Timer and visit fee
        stay unchanged.
        {!buyer && (
          <button
            onClick={() =>
              act("decideCorrection", {
                id: h.id,
                change: pending.id,
                approve: true,
              })
            }
          >
            Agree and update hold
          </button>
        )}
        <button
          onClick={() =>
            act("decideCorrection", {
              id: h.id,
              change: pending.id,
              approve: false,
            })
          }
        >
          {buyer ? "Withdraw change" : "Decline change"}
        </button>
      </div>
    );
  if (!buyer) return null;
  return (
    <details>
      <summary>Inspect {h.name} · request a correction</summary>
      <p>
        Check freshness before showing the code. Choose a substitute or change
        quantity or price. The original hold and timer stay in place until
        vendor approval. Pay directly.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void act("correct", {
            id: h.id,
            product,
            qty: Number(f.get("qty")),
            price: Number(f.get("price")),
          });
        }}
      >
        <label>
          Item
          <select
            required
            value={product}
            onChange={(e) => set(+e.target.value)}
          >
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} / {p.unit}
              </option>
            ))}
          </select>
        </label>
        <label>
          New quantity
          <input
            type="number"
            name="qty"
            defaultValue={h.qty}
            min={1}
            max={100}
            required
          />
        </label>
        <label>
          Agreed unit price ₹
          <input
            key={product}
            type="number"
            name="price"
            defaultValue={
              product === h.product
                ? h.price
                : options.find((p) => p.id === product)?.price
            }
            min={1}
            max={100000}
            required
          />
        </label>
        <button>Propose change</button>
      </form>
    </details>
  );
}
export function Compare({
  data,
  p,
  pos,
  price,
  add,
  demo,
}: {
  data: Snapshot;
  p: Product;
  pos?: Point;
  price: (p: Product) => number;
  add: (id: number, qty: number) => void;
  demo?: boolean;
}) {
  const [qty, set] = useState(1);
  const rows = data.products
    .flatMap((item) => {
      const v = data.vendors.find(
          (v) => v.id === item.vendor && v.online && v.status === "approved",
        ),
        count = equivalent(p, item, qty);
      if (
        !v ||
        !count ||
        item.stock < count ||
        item.fresh_until < dayIST(data.now)
      )
        return [];
      const stop = sharedPoint(v, data.now),
        start = demo ? { lat: 12.921, lng: 77.5 } : pos;
      return [
        {
          item,
          count,
          v,
          total: count * price(item),
          metres: start && stop ? Math.round(distance(start, stop)) : null,
        },
      ];
    })
    .sort((a, b) => a.total - b.total);
  return (
    <details>
      <summary>Compare pickup prices</summary>
      <p>
        {demo ? "Simulated prices and distances. " : ""}Whole packs for the same
        quantity. Visit fee unknown until quoted in Requests. Compare pickup
        separately.
      </p>
      <label>
        Compare quantity ({p.unit})
        <input
          type="number"
          min={1}
          max={100000}
          value={qty || ""}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
      {rows.length < 2 && (
        <p>No second comparable in-stock option for this quantity.</p>
      )}
      {rows.map((r) => (
        <div key={r.item.id}>
          <b>
            {r.v.name} · ₹{r.total} pickup
          </b>{" "}
          · {r.count} × ₹{price(r.item)}/{r.item.unit} ·{" "}
          {r.metres === null
            ? "Distance unavailable"
            : r.metres + " m straight-line"}
          {r.item.id !== p.id && (
            <>
              <button type="button" onClick={() => add(r.item.id, r.count)}>
                Set cart to {r.count} {r.item.unit} from {r.v.name}
              </button>
            </>
          )}
        </div>
      ))}
      {data.offers
        .filter(
          (o) =>
            o.pickup &&
            ["countered", "accepted", "arrived"].includes(o.state) &&
            data.holds.some((h) => h.batch === o.pickup && h.product === p.id),
        )
        .map((o) => (
          <p key={o.id}>
            Existing pickup #{o.pickup} · ₹{o.subtotal} items + ₹{o.amount}{" "}
            {o.state === "countered" ? "quoted" : "accepted"} fee = ₹
            {Number(o.subtotal) + o.amount} at handoff
          </p>
        ))}
    </details>
  );
}
