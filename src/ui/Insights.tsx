import { useLocale } from "./locale";
import { translate } from "./i18n";
import { useState, useEffect } from "react";
import { dayIST, distance } from "../market/rules";
import type { Snapshot, Hold } from "../market/model";

export function Insights({ data }: { data: Snapshot }) {
  const [vendor, pick] = useState(data.me.role === "vendor" ? data.me.id : "");
  const products = data.products.filter((p) => !vendor || p.vendor === vendor);
  const sold = data.holds.filter(
    (h) => h.state === "completed" && (!vendor || h.vendor === vendor),
  );
  const value = (id: number) =>
    sold
      .filter((h) => h.product === id)
      .reduce((a, h) => a + h.qty * h.price, 0);
  const [metric, change] = useState("Stock");
  const rows = products
    .map((p) => ({
      p,
      n:
        metric === "Sales"
          ? value(p.id)
          : metric === "At risk" && p.fresh_until > dayIST(data.now)
            ? 0
            : p.stock,
    }))
    .sort((a, b) => b.n - a.n);
  return (
    <section>
      <h2>Market report</h2>
      {data.me.role === "admin" && (
        <label>
          Filter by vendor
          <select value={vendor} onChange={(e) => pick(e.target.value)}>
            <option value="">All vendors</option>
            {data.vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <p>
        {sold.length} completed pickups · ₹
        {sold.reduce((a, h) => a + h.price * h.qty, 0)} recorded sales ·{" "}
        {products.filter((p) => p.stock === 0).length} sold out
      </p>
      <div className="controls">
        {["Stock", "Sales", "At risk"].map((m) => (
          <button key={m} aria-pressed={metric === m} onClick={() => change(m)}>
            {m}
          </button>
        ))}
      </div>
      <h3>{metric}</h3>
      <p>
        {metric === "At risk"
          ? "Unsold stock dated today or earlier. Actual waste is not measured."
          : metric === "Sales"
            ? "All completed pickups, excluding incentives."
            : "Remaining stock by listing."}
      </p>
      {!rows.length && <p>No listings yet.</p>}
      {rows.map(({ p, n }) => (
        <article key={p.id}>
          {p.name} · {data.vendors.find((v) => v.id === p.vendor)?.name} ·{" "}
          {metric === "Sales" ? "₹" + n : n + " " + p.unit}
          <br />
          <meter
            aria-label={p.name}
            value={n}
            max={rows[0].n || 1}
            style={{ width: "100%" }}
          />
        </article>
      ))}
    </section>
  );
}

export function Pickup({
  data,
  h,
  demo,
  children,
}: {
  data: Snapshot;
  h: Hold;
  children?: React.ReactNode;
  demo?: boolean;
}) {
  const [locale] = useLocale();
  const [start] = useState(() => Date.now() - data.now),
    [now, tick] = useState(data.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now() - start), 1000);
    return () => clearInterval(id);
  }, [start]);
  const v = data.vendors.find((v) => v.id === h.vendor),
    left = Math.max(0, Math.ceil((Number(h.expires) - now) / 1000));
  return (
    <>
      {left > 0 && children}
      <p>
        {demo ? "Simulated" : "Server status"} ·{" "}
        {translate(
          h.state === "held" ? "Waiting for vendor" : "Accepted for pickup",
          locale,
        )}{" "}
        ·{" "}
        {left
          ? Math.floor(left / 60) +
            ":" +
            String(left % 60).padStart(2, "0") +
            " left"
          : "Checking expiry"}
        <br />
        {v?.area} ·{" "}
        {v?.ping && now - Number(v.ping) < 120000
          ? "Location shared recently"
          : "Location stale or unavailable"}
      </p>
    </>
  );
}

export function Basket({
  data,
  price,
}: {
  data: Snapshot;
  price: (p: Snapshot["products"][number]) => number;
}) {
  const origin = data.route;
  if (!origin || !data.items.length) return null;
  const options = data.products
    .flatMap((p) => {
      const v = data.vendors.find((v) => v.id === p.vendor);
      if (
        !v ||
        v.lat == null ||
        v.lng == null ||
        !p.stock ||
        p.fresh_until < dayIST(data.now) ||
        !data.items.some((i) => i.name.toLowerCase() === p.name.toLowerCase())
      )
        return [];
      const metres = distance(origin, { lat: v.lat, lng: v.lng });
      return metres <= 1000 ? [{ p, v, metres, cost: price(p) }] : [];
    })
    .sort((a, b) => a.cost - b.cost || a.metres - b.metres);
  if (!options.length) return null;
  const picks = options.filter(
    (x, i) =>
      options.findIndex(
        (y) =>
          y.p.name.toLowerCase() === x.p.name.toLowerCase() &&
          x.p.unit === y.p.unit,
      ) === i,
  );
  return (
    <section className="panel">
      <h3>Nearby basket · ₹{picks.reduce((s, x) => s + x.cost, 0)}</h3>
      <p>
        Lowest price for one of each matching product and unit within 1 km of
        your start. Missing items excluded.
      </p>
      {picks.map((x) => (
        <p key={x.p.id}>
          {x.p.name} · ₹{x.cost}/{x.p.unit} · {x.v.name} ·{" "}
          {Math.round(x.metres)} m
        </p>
      ))}
    </section>
  );
}
