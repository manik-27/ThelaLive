import { useState } from "react";
import { dayMs, estimate, markdown } from "../market/plan";
import { dayIST } from "../market/rules";
import type { Snapshot, Product, Fields } from "../market/model";
type Apply = (a: string, f: Fields) => Promise<void>;
export function Discount({
  p,
  cap,
  sold,
  evening,
  apply,
  today,
}: {
  p: Product;
  cap: number;
  sold: number;
  evening?: number | null;
  apply: Apply;
  today: string;
}) {
  const [cost, setCost] = useState(""),
    [margin, setMargin] = useState("10"),
    [adjust, setAdjust] = useState("");
  const guard = markdown(p.price, +cost, +margin, cap, p.stock, sold);
  const suggested =
    guard && Math.min(guard.max, Math.max(guard.suggested, evening || 0));
  const pct = Number(adjust || suggested);
  if (p.fresh_until < today || !p.stock || cap < 30)
    return <p>No eligible markdown. Check stock, date and discount cap.</p>;
  return (
    <details>
      <summary>Review evening markdown</summary>
      <p>
        {sold} sold today · {p.stock} left. More remaining than sold suggests
        40%, otherwise 30%, subject to your floor.{" "}
        {evening &&
          "Evening shelf-life rule suggests " +
            evening +
            "%. The higher suggestion is limited by your floor and cap."}{" "}
        Inspect freshness first.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (guard)
            void apply("deal", {
              id: p.id,
              cost: +cost,
              margin: +margin,
              price: p.price,
              discount: pct,
              safe: true,
            });
        }}
      >
        <label>
          Unit cost ₹
          <input
            type="number"
            required
            min={1}
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </label>
        <label>
          Minimum gross margin %
          <input
            type="number"
            required
            min={0}
            max={99}
            value={margin}
            onChange={(e) => setMargin(e.target.value)}
          />
        </label>
        {guard ? (
          <>
            <label>
              Discount %
              <input
                type="number"
                min={30}
                max={guard.max}
                required
                value={adjust || suggested || 30}
                onChange={(e) => setAdjust(e.target.value)}
              />
            </label>
            <p>
              Minimum ₹{guard.floor} · Suggested {suggested}% · Sale price ₹
              {Math.round((p.price * (100 - pct)) / 100)} from 7:30 to 9:30 pm
              IST today.
            </p>
            <label>
              <input type="checkbox" required />I checked the stock and it is
              safe to sell
            </label>
            <button>Approve markdown</button>
          </>
        ) : (
          <p>
            {cost
              ? "No discount fits your limits."
              : "Enter your costs to see the safe price floor."}
          </p>
        )}
      </form>
    </details>
  );
}
export default function Plan({
  data,
  area,
  demo,
}: {
  data: Snapshot;
  area: string;
  demo?: boolean;
}) {
  const [place, setPlace] = useState(area),
    [day, setDay] = useState("");
  const today = dayIST(data.now),
    target = day || today;
  const areas = [
    ...new Set([
      area,
      ...data.sales.map((s) => s.area),
      ...data.vendors.map((v) => v.area),
    ]),
  ];
  const own = data.products.filter((p) => p.vendor === data.me.id);
  return (
    <section className="planner">
      <h2>Today’s demand plan</h2>
      {demo && (
        <p>
          <b>Demo · synthetic sales history and illustrative recommendations</b>
        </p>
      )}
      <div className="controls">
        <label>
          Planning area
          <select value={place} onChange={(e) => setPlace(e.target.value)}>
            {areas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label>
          Plan for
          <input
            type="date"
            min={today}
            max={dayIST(data.now + 6 * dayMs)}
            value={target}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
      </div>
      {!own.length && (
        <p>
          Add a product to start planning. Suggestions require at least 21 days
          of history with sales on seven days.
        </p>
      )}
      {own.map((p) => {
        const plan = estimate(
          data.sales.filter((s) => s.product === p.id && s.area === place),
          data.now,
          target,
          p.fresh_until >= target ? p.stock : 0,
        );
        const f = "forecast" in plan ? plan.forecast : null;
        const signal = data.signals.find(
          (s) =>
            s.name === p.name.toLowerCase() &&
            s.unit === p.unit.toLowerCase() &&
            s.area === place.toLowerCase(),
        );
        const supply = data.products
          .filter(
            (row) =>
              row.name.toLowerCase() === p.name.toLowerCase() &&
              row.unit.toLowerCase() === p.unit.toLowerCase() &&
              row.fresh_until >= today &&
              data.vendors.some(
                (v) => v.id === row.vendor && v.area === place && v.online,
              ),
          )
          .reduce((sum, row) => sum + row.stock, 0);
        return (
          <section className="sku" key={p.id}>
            <b>
              {p.name} · {p.unit}
            </b>
            <p>
              {plan.sold} sold today · {p.stock} stock ·{" "}
              {p.fresh_until < target
                ? "Stock expires before plan date"
                : "Check freshness before sale"}
            </p>
            {f ? (
              <>
                <strong>
                  {f.low}–{f.high} {p.unit} estimated sales · Bring {f.bring}{" "}
                  additional {p.unit}
                </strong>
                <p>
                  {f.method} using previous matching days ({f.recent.join(", ")}
                  ). {f.remaining} estimated remaining before usable stock.
                </p>
                <details>
                  <summary>Evidence and uncertainty</summary>
                  <p>
                    {plan.days} days with recorded sales in 42 days. Before noon
                    IST {plan.morning} {p.unit} · later {plan.evening} {p.unit}.
                    Last {f.n} completed days tested in time order. Mean
                    absolute error in {p.unit}: weekday average{" "}
                    {f.mae.toFixed(1)}, previous week {f.naive.toFixed(1)}.
                    Range uses one historical mean error either side of the
                    better estimate. Missing days counted as zero after the
                    first sale. Stockouts and closures can bias estimates. Sales
                    are not guaranteed.
                  </p>
                </details>
              </>
            ) : (
              <p>
                Insufficient history · {plan.days} sales days. Need 21 days of
                observations and seven selling days. No forecast yet.
              </p>
            )}
            <small>
              Today in {place} · {supply} {p.unit} listed online ·{" "}
              {signal
                ? signal.qty + " " + p.unit + " requested by opted-in customers"
                : "No publishable demand total (minimum five verified customers)"}
            </small>
          </section>
        );
      })}
    </section>
  );
}
