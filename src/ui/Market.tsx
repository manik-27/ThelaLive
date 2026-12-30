import { sampleStart } from "../../demo/movement";
import { useEffect, useState } from "react";
import type { Listing } from "../market/catalog";
import type { Snapshot, Product } from "../market/model";
import { dayIST, pickupWindow, type Point } from "../market/rules";
import type { Shop } from "./Cart";
import { Compare } from "./ShoppingTools";
import { field, number, type Actions } from "./fields";
import { sample } from "./sample";
import Radar from "./Radar";

const start = sampleStart;
type Signed = {
  searching?: boolean;
  favourite: (id: number, remove: boolean) => void;
  save: (name: string, unit: string) => void;
  data: Snapshot;
  shop: Shop;
  frm: Actions["frm"];
  price: (p: Product) => number;
  t: (s: string) => string;
  location: () => void;
  pos?: Point;
  demo?: boolean;
  intent?: string;
};
export default function Market(props: Signed) {
  const { data, price } = props;
  const rows = data.products.flatMap((p) => {
    const v = data.vendors.find(
      (v) => v.id === p.vendor && v.online && v.status === "approved",
    );
    if (!v) return [];
    return [
      {
        ...p,
        key: v.id,
        stall: v.name,
        category: v.category,
        area: v.area,
        lat: v.lat,
        lng: v.lng,
        ping: Number(v.ping),
        state:
          v.kind === "shop"
            ? "Shop"
            : data.now - Number(v.ping) > 120000
              ? "Last known"
              : "Cart",
        fresh: p.fresh_until,
        stock: p.fresh_until >= dayIST(data.now) ? p.stock : 0,
        discount: price(p) < p.price ? p.discount : 0,
      },
    ];
  });
  return <Directory rows={rows} signed={props} />;
}
const net = (p: Listing) => Math.round((p.price * (100 - p.discount)) / 100);
export function Directory({
  rows,
  signed,
  signIn,
}: {
  rows: Listing[];
  signed?: Signed;
  signIn?: (name: string) => void;
}) {
  const demo = !!signed?.demo;
  const [search, query] = useState(signed?.intent || ""),
    [items, byItem] = useState(!!signed?.intent),
    [stall, choose] = useState(""),
    [deals, filter] = useState(false),
    [point, set] = useState<Point>(),
    [hint, message] = useState("");
  useEffect(() => {
    const restore = (e: PopStateEvent) => choose(e.state?.stallKey || "");
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  const origin = demo ? start : signed?.pos || point;
  const pool = deals
    ? rows.filter((p) => p.stock > 0 && p.discount > 0 && net(p) < p.price)
    : rows;
  const all = [...new Map(pool.map((r) => [r.key, r])).values()];
  const selected = all.find((v) => v.key === stall);
  const match = (p: Listing) =>
    (!deals || p.discount > 0) &&
    [p.name, p.stall, p.category, p.area]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase());
  const visible = selected
    ? pool.filter((p) => p.key === stall)
    : pool.filter(match);
  const sellers = all.filter((v) => visible.some((p) => p.key === v.key));
  function walk(v: Listing) {
    const w = pickupWindow(
      origin,
      v.state === "Last known" || v.lat == null || v.lng == null
        ? undefined
        : { lat: v.lat, lng: v.lng },
    );
    return w.eta
      ? "≈ " + w.metres + " m · " + w.eta + " min walk"
      : v.state === "Last known"
        ? "Stale location"
        : "Distance unavailable";
  }
  function locate() {
    if (signed) return signed.location();
    if (!navigator.geolocation) return message("Location unavailable");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (coords.accuracy > 200) {
          message("Location too imprecise. Browse without distances.");
          set(undefined);
          return;
        }
        set({
          lat: +coords.latitude.toFixed(3),
          lng: +coords.longitude.toFixed(3),
        });
        message("Approximate estimates from this position.");
      },
      () => {
        set(undefined);
        message("Location unavailable. You can still browse.");
      },
      { timeout: 8000 },
    );
  }
  function open(key: string, pin = false) {
    if (key && !stall)
      history.pushState({ ...history.state, stallKey: key }, "");
    else history.replaceState({ ...history.state, stallKey: key }, "");
    choose(key);
    if (
      demo &&
      pin &&
      key &&
      document.querySelector(".directory details[open] .street")
    ) {
      requestAnimationFrame(() =>
        document
          .querySelector(".directory details[open]")
          ?.scrollIntoView({ block: "start" }),
      );
      return;
    }
    requestAnimationFrame(() =>
      document.querySelector(".results")?.scrollIntoView({ block: "start" }),
    );
  }
  const art = (p: Listing) =>
    demo
      ? sample
          .find((s) => s.name === p.name)
          ?.picture?.replace("/produce/", "./produce/")
      : p.picture;
  function card(p: Listing) {
    const product = signed?.data.products.find((x) => x.id === p.id);
    return (
      <article key={p.id} className="goods">
        {art(p) && (
          <div
            className="fruit"
            role="img"
            aria-label={p.name + (demo ? " illustration" : " vendor photo")}
            style={{ backgroundImage: "url(" + art(p) + ")" }}
          />
        )}
        <div>
          <small>{p.category}</small>
          <h3>{p.name}</h3>
          <b>
            ₹{net(p)} / {p.unit}
          </b>{" "}
          {p.discount > 0 && <del>₹{p.price}</del>}
          <p>
            {p.stock ? p.stock + " available" : "Out of stock"} · {p.unit}
          </p>
          {!selected && (
            <>
              <button className="return" onClick={() => open(p.key!)}>
                {p.stall} →
              </button>
              <p>{walk(p)} · Visit fee by quote</p>
            </>
          )}
          {p.fresh && <small>Vendor-listed freshness through {p.fresh}</small>}
          {product?.lot_time && (
            <p>
              Vendor-provided lot photo ·{" "}
              {new Date(product.lot_time).toLocaleString()}. Inspect at handoff.
            </p>
          )}
        </div>
        {signed
          ? signed.shop.controls(p.id)
          : p.stock > 0 && (
              <button onClick={() => signIn?.(p.name)}>
                Sign in to reserve
              </button>
            )}
        {signed && (
          <button
            className="return save"
            disabled={signed.data.items.some((i) => i.name === p.name)}
            onClick={() => signed.save(p.name, p.unit)}
          >
            {signed.data.items.some((i) => i.name === p.name)
              ? signed.t("Saved to shopping list ✓")
              : signed.t("Save to shopping list")}
          </button>
        )}
        {signed && (
          <button
            className="heart"
            aria-label={
              (signed.data.favourites?.some((x) => x.id === p.id)
                ? "Remove from wishlist "
                : "Save to wishlist ") + p.name
            }
            aria-pressed={!!signed.data.favourites?.some((x) => x.id === p.id)}
            onClick={() =>
              signed.favourite(
                p.id,
                !!signed.data.favourites?.some((x) => x.id === p.id),
              )
            }
          >
            {signed.data.favourites?.some((x) => x.id === p.id) ? "♥" : "♡"}
          </button>
        )}
        {signed && product && (
          <Compare
            data={signed.data}
            p={product}
            pos={origin}
            price={signed.price}
            add={signed.shop.edit}
            demo={demo}
          />
        )}
      </article>
    );
  }
  return (
    <section className="directory">
      <div className="paths">
        {["Shop by Vendor", "Shop by Item"].map((name, i) => (
          <button
            key={name}
            aria-pressed={items === !!i}
            onClick={() => {
              byItem(!!i);
              choose("");
              query("");
            }}
          >
            {signed?.t(name) || name}
          </button>
        ))}
      </div>
      <p className="flowHint">
        {items
          ? "Compare sellers before adding. Each vendor means a separate pickup."
          : "Choose a stall to see its full inventory. One vendor, one pickup code."}
      </p>
      <div className="find">
        <input
          type="search"
          aria-label="Search market"
          placeholder="Product, vendor or category"
          value={search}
          onChange={(e) => {
            query(e.target.value);
            choose("");
          }}
        />
        <button
          aria-label={signed?.t("Sunset Deals")}
          aria-pressed={deals}
          onClick={() => {
            filter(!deals);
            if (!deals) byItem(true);
            choose("");
          }}
        >
          {signed?.t("Sunset Deals") || "Sunset Deals"} · {deals ? "ON" : "OFF"}
        </button>
        {!demo && <button onClick={locate}>Find nearby vendors</button>}
      </div>
      {hint && <p role="status">{hint}</p>}
      {signed && !demo && !signed.data.me.email_verified && (
        <p>Verify your email under Profile to reserve or request visits.</p>
      )}
      {!rows.length ? (
        <div className="quietMarket">
          <h2>No live stock listed yet</h2>
          <p>
            Approved stalls appear here when they go online with available
            stock.
          </p>
          <a className="link" href="/demo/index.html">
            Explore Demo · simulated
          </a>
        </div>
      ) : (
        <>
          {!deals && signed?.searching && demo && !selected && !search && (
            <div className="suggestions">
              {["Tomatoes", "Bananas", "Spinach"].map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    byItem(true);
                    query(s);
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {!signed?.searching && !deals && (
            <Radar
              key={String(items || !!search)}
              expanded={!!demo && !items && !search}
              vendors={all}
              origin={origin}
              demo={demo}
              selected={stall}
              choose={(key) => open(key, true)}
              inventory
            />
          )}
          <div className="results">
            {selected ? (
              <>
                <button className="return" onClick={() => open("")}>
                  ← Back to results
                </button>
                <h2>{selected.stall}</h2>
                <p>
                  {selected.area} · {walk(selected)} · {selected.state}{" "}
                  {selected.ping
                    ? new Date(Number(selected.ping)).toLocaleTimeString()
                    : ""}
                </p>
                <div className="goodsGrid">{visible.map(card)}</div>
                {signed && (
                  <details>
                    <summary>{signed.t("Request visit")}</summary>
                    {signed.frm(
                      "request",
                      "Request visit",
                      [
                        field("meeting", "Public meeting point"),
                        number("metres", "Additional metres", 100),
                        number("minutes", "Additional minutes", 2),
                      ],
                      { vendor: stall },
                    )}
                    <small>
                      Separate visit request. For held items, request a visit in
                      Cart.
                    </small>
                  </details>
                )}
              </>
            ) : items ? (
              <div className="goodsGrid">
                {visible
                  .slice()
                  .sort(
                    (a, b) => a.name.localeCompare(b.name) || net(a) - net(b),
                  )
                  .map(card)}
              </div>
            ) : (
              <div className="stalls">
                {sellers.map((v) => {
                  const goods = pool.filter((p) => p.key === v.key);
                  return (
                    <button
                      className="stallCard"
                      key={v.key}
                      onClick={() => open(v.key!)}
                    >
                      <span className="trays">
                        {goods
                          .filter(art)
                          .slice(0, 3)
                          .map((p) => (
                            <span
                              key={p.id}
                              style={{ backgroundImage: "url(" + art(p) + ")" }}
                            />
                          ))}
                      </span>
                      <small>
                        {v.state} · {v.area}
                      </small>
                      <strong>{v.stall} →</strong>
                      <span>{goods.map((p) => p.name).join(" · ")}</span>
                      <small>
                        {goods.filter((p) => p.stock).length} in stock ·{" "}
                        {walk(v)}
                      </small>
                    </button>
                  );
                })}
              </div>
            )}
            {!visible.length && (
              <p>
                {deals
                  ? "No discounted items match right now."
                  : "No matches. Try another search."}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
