import { Compare } from "./ShoppingTools";
import type { Shop } from "./Cart";
import Browse from "./Browse";
import type { Snapshot, Product } from "../market/model";
import Radar from "./Radar";
import { useState } from "react";
import { dayIST, distance, sunset, type Point } from "../market/rules";
import { number, field, type Actions } from "./fields";
export default function Market({
  data,
  shop,
  demo,
  intent,
  frm,
  pos,
  location,
  t,
  price,
}: { shop: Shop; data: Snapshot; demo?: boolean; intent?: string } & Pick<
  Actions,
  "frm"
> & {
    pos?: Point;
    location: () => void;
    t: (s: string) => string;
    price: (p: Product) => number;
  }) {
  const [search, query] = useState(intent || ""),
    [filter, setFilter] = useState("All");
  const [stall, focus] = useState("");
  const change = shop.switchTo;
  const empty = !data.products.some(
    (p) => p.stock > 0 && p.fresh_until >= dayIST(data.now),
  );
  if (shop.simulated)
    return (
      <Browse
        initial={intent}
        shop={shop}
        standalone={demo}
        live={[]}
        close={() => change(false)}
      />
    );
  return (
    <>
      <div className="marketTop">
        <b>
          {demo
            ? "Pattanagere · Simulated pickup"
            : pos
              ? "Nearest vendors first"
              : "Local pickup"}
        </b>
        {demo && (
          <button onClick={() => change(true)}>Explore sample market</button>
        )}
        {!demo && (
          <>
            <button onClick={() => change(true)}>Explore sample market</button>
            {empty && <p>No live stock listed yet.</p>}
            {!data.me.email_verified && (
              <p>
                Verify your email under Profile to reserve or request visits.
              </p>
            )}
          </>
        )}
      </div>
      <div className="controls shopperSearch">
        <label>
          {t("Search")}
          <input
            type="search"
            placeholder="Product, vendor or category"
            value={search}
            onChange={(e) => query(e.target.value)}
          />
        </label>
        <label>
          Show
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            {["All", "cart", "shop", "Sunset Deals"].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <button onClick={() => location()}>Find nearby vendors</button>
      </div>
      <div className="chips">
        {["All", "cart", "shop", "Sunset Deals"].map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f === "cart" ? "Carts" : f === "shop" ? "Shops" : f}
          </button>
        ))}
      </div>
      <Radar data={data} />
      {stall && (
        <button className="return" onClick={() => focus("")}>
          ← Back to results
        </button>
      )}
      <div className="grid">
        {data.vendors
          .filter((v) => !stall || v.id === stall)
          .filter(
            (v) =>
              filter === "All" ||
              filter === "Sunset Deals" ||
              v.kind === filter,
          )
          .sort((a, b) =>
            pos && a.lat != null && b.lat != null
              ? distance(pos, { lat: a.lat, lng: a.lng! }) -
                distance(pos, { lat: b.lat, lng: b.lng! })
              : 0,
          )
          .map((v) => {
            const goods = data.products.filter(
              (p) =>
                p.vendor === v.id &&
                [p.name, v.name, v.category, v.area]
                  .join(" ")
                  .toLowerCase()
                  .includes(search.toLowerCase()) &&
                (filter !== "Sunset Deals" || price(p) < p.price),
            );
            if (!goods.length) return null;
            return (
              <section className="panel" key={v.id} data-stall={v.kind}>
                <p className="market-label">
                  {v.kind} · {v.category}
                </p>
                <h2>
                  {stall ? (
                    v.name
                  ) : (
                    <button className="stallTitle" onClick={() => focus(v.id)}>
                      {v.name} →
                    </button>
                  )}
                </h2>
                <p>
                  {v.area} ·{" "}
                  {v.rating
                    ? Number(v.rating).toFixed(1) + " ★"
                    : "Awaiting ratings"}
                </p>
                <p className="quiet">
                  {v.ping && data.now - Number(v.ping) > 120000
                    ? "Stale location"
                    : "Last shared"}{" "}
                  ·{" "}
                  {v.ping
                    ? new Date(Number(v.ping)).toLocaleTimeString()
                    : "unknown"}{" "}
                  {pos &&
                    v.lat != null &&
                    " · " +
                      Math.round(distance(pos, { lat: v.lat, lng: v.lng! })) +
                      " m straight-line"}
                </p>
                {goods.map((p) => (
                  <article key={p.id}>
                    {demo &&
                      !p.picture &&
                      ["Tomatoes", "Coriander"].includes(p.name) && (
                        <div
                          className="produceThumb"
                          role="img"
                          aria-label={p.name + " illustration"}
                          style={{
                            backgroundImage:
                              "url(./produce/" +
                              (p.name === "Tomatoes" ? 0 : 11) +
                              ".webp)",
                          }}
                        />
                      )}
                    {p.picture && (
                      <img className="picture" src={p.picture} alt={p.name} />
                    )}
                    <h3>{p.name}</h3>
                    <p>
                      <b className="price">₹{price(p)}</b> / {p.unit}{" "}
                      {price(p) < p.price && <del>₹{p.price}</del>}
                    </p>
                    <p>
                      Vendor-listed · {p.stock} available · Fresh until{" "}
                      {String(p.fresh_until).slice(0, 10)}
                    </p>
                    {p.lot_time && (
                      <p>
                        Vendor-provided lot photo ·{" "}
                        {new Date(p.lot_time).toLocaleString()}. Inspect at
                        handoff. Freshness is unverified.
                      </p>
                    )}
                    {shop.controls(p.id)}
                    <Compare
                      data={data}
                      p={p}
                      pos={pos}
                      price={price}
                      add={shop.edit}
                      demo={demo}
                    />
                  </article>
                ))}
                <details>
                  <summary>{t("Request visit")}</summary>
                  {frm(
                    "request",
                    "Request visit",
                    [
                      field("meeting", "Public meeting point"),
                      number("metres", "Additional metres", 100),
                      number("minutes", "Additional minutes", 2),
                    ],
                    { vendor: v.id },
                  )}
                  <small>
                    Incentive in ₹ = {data.settings.base} +{" "}
                    {data.settings.per_km}/km + {data.settings.per_min}/min.
                    Paid separately at pickup.
                  </small>
                </details>
              </section>
            );
          })}
      </div>
      {!data.products.length && <p>No available stock from online vendors.</p>}
      {filter === "Sunset Deals" && !sunset(data.now) && (
        <p>Deals open 19:30–21:30 IST.</p>
      )}
    </>
  );
}
