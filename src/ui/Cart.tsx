import { sampleStart } from "../../demo/movement";
import {
  incentive,
  pickupWindow,
  sharedPoint,
  type Point,
} from "../market/rules";
import Radar from "./Radar";
import { StreetMap } from "./Browse";
import { useEffect, useRef, useState } from "react";
import type { Product, Repository, Snapshot } from "../market/model";
import { sample } from "./sample";
import { dayIST } from "../market/rules";
type Item = {
  id: number;
  name: string;
  unit: string;
  price: number;
  stock: number;
  vendor: string;
  point?: Point;
  stall: string;
  area: string;
};
type Line = Item & { qty: number };
type Practice = Line & { expires: number; code: string; picked: boolean };
export type Shop = ReturnType<typeof useShopping>;
export function useShopping(
  data: Snapshot | undefined,
  repo: Repository,
  demo: boolean,
  price: (p: Product) => number,
  go: (tab: string) => void,
  refresh: (data: Snapshot) => void,
  t: (key: string) => string,
  initialPractice?: boolean,
  demoCodes?: Record<number, string>,
) {
  const [mode, preview] = useState<boolean | undefined>(initialPractice),
    [lines, update] = useState<Line[]>([]),
    [orders, save] = useState<Practice[]>([]),
    [codes, store] = useState<Record<number, string>>({ ...demoCodes }),
    [error, report] = useState(""),
    [pending, wait] = useState(false),
    [now, tick] = useState(0);
  const [origin, setOrigin] = useState<Point>(),
    [hint, explain] = useState(""),
    [selected, choose] = useState("");
  const [visit, request] = useState(false),
    [meeting, setMeeting] = useState(""),
    [consent, allow] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (!orders.length) return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [orders.length]);
  const practice = sample.map((p) => ({
    ...p,
    vendor: p.stall,
    point: { lat: p.lat!, lng: p.lng! },
    stock:
      p.stock -
      orders
        .filter((o) => o.id === p.id && (o.picked || o.expires > now))
        .reduce((n, o) => n + o.qty, 0),
  }));
  const live: Item[] = (data?.products || []).map((p) => {
    const v = data!.vendors.find((v) => v.id === p.vendor);
    return {
      ...p,
      point: v ? sharedPoint(v, data!.now) : undefined,
      stock: p.fresh_until >= dayIST(data!.now) ? p.stock : 0,
      stall: v?.name || "Vendor",
      area: v?.area || "",
      price: price(p),
    };
  });
  const simulated = mode ?? false;
  const inventory: Item[] = simulated
    ? practice.map((p) => ({
        ...p,
        price: Math.round((p.price * (100 - p.discount)) / 100),
      }))
    : live;
  const active = lines.filter((l) => l.id < 0 === simulated);
  const start = simulated
    ? { lat: 12.921, lng: 77.5 }
    : demo
      ? sampleStart
      : origin;
  const groups = [...new Set(active.map((l) => l.vendor))].map((id) =>
    active.filter((l) => l.vendor === id),
  );
  const windowFor = (line: Line) =>
    pickupWindow(start, inventory.find((p) => p.id === line.id)?.point);
  function locate() {
    if (!navigator.geolocation) return explain("Location unavailable.");
    explain("Checking your approximate location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (coords.accuracy > 200) {
          setOrigin(undefined);
          explain("Location too imprecise.");
          return;
        }
        setOrigin({
          lat: +coords.latitude.toFixed(3),
          lng: +coords.longitude.toFixed(3),
        });
        explain("Approximate location in use.");
      },
      () => {
        setOrigin(undefined);
        explain("Location unavailable.");
      },
      { timeout: 8000, maximumAge: 0 },
    );
  }
  const travel = active.length ? windowFor(active[0]) : undefined,
    rates = data?.settings;
  const fee =
    travel?.eta && rates
      ? incentive(
          rates.base,
          rates.per_km,
          rates.per_min,
          travel.metres!,
          travel.eta,
        )
      : 0;
  const total = active.reduce((s, l) => s + l.qty * l.price, 0),
    count = active.reduce((s, l) => s + l.qty, 0);

  const switchTo = (val: boolean) => {
    preview(val);
    request(false);
    allow(false);
    setMeeting("");
    report("");
  };
  function edit(id: number, qty: number) {
    if (lock.current) return;
    const item = inventory.find((i) => i.id === id);
    if (
      qty > 0 &&
      item &&
      active.length &&
      !active.some((l) => l.vendor === item.vendor) &&
      !window.confirm(
        "Add " +
          item.stall +
          " as a separate pickup? You will need another stop, timer and pickup code.",
      )
    )
      return;
    preview(simulated);
    report("");
    update((prev) =>
      qty > 0 && item && prev.some((l) => l.id === id)
        ? prev.map((l) => (l.id === id ? { ...l, qty } : l))
        : [
            ...prev.filter((l) => l.id !== id),
            ...(item && qty > 0
              ? [
                  {
                    id,
                    vendor: item.vendor,
                    point: item.point,
                    name: item.name,
                    price: item.price,
                    stock: item.stock,
                    unit: item.unit,
                    stall: item.stall,
                    area: item.area,
                    qty,
                  },
                ]
              : []),
          ],
    );
  }
  function controls(id: number) {
    const row = inventory.find((i) => i.id === id),
      qty = active.find((l) => l.id === id)?.qty || 0;
    if (!row?.stock) return <small>Unavailable</small>;
    return qty ? (
      <div className="step">
        <button
          aria-label={"Decrease " + row.name}
          onClick={() => edit(id, qty - 1)}
        >
          −
        </button>
        <b aria-live="polite">{qty}</b>
        <button
          aria-label={"Increase " + row.name}
          disabled={qty >= Math.min(100, row.stock)}
          onClick={() => edit(id, qty + 1)}
        >
          +
        </button>
      </div>
    ) : (
      <button className="addItem" onClick={() => edit(id, 1)}>
        {t("Add to Cart")}
      </button>
    );
  }
  const invalid = active.some((l) => {
    const p = inventory.find((i) => i.id === l.id);
    return (
      !p ||
      l.qty > p.stock ||
      p.price !== l.price ||
      p.unit !== l.unit ||
      p.name !== l.name
    );
  });
  const held = simulated
    ? orders.filter((o) => !o.picked && o.expires > now).length
    : data?.holds.filter((h) => ["held", "accepted"].includes(h.state))
        .length || 0;
  const limit = held + active.length > 3;
  async function reserve(time: number) {
    if (lock.current || invalid || limit || !active.length) return;
    lock.current = true;
    wait(true);
    report("");
    try {
      if (simulated) {
        tick(time);
        const keys = new Map(
          groups.map((g) => [
            g[0].vendor,
            "S-" + crypto.randomUUID().slice(0, 6),
          ]),
        );
        const records = active.map((l) => ({
          ...l,
          expires: time + windowFor(l).minutes * 60000,
          code: keys.get(l.vendor)!,
          picked: false,
        }));
        save((old) => [...records, ...old]);
      } else {
        const result: { id: number; code: string }[] = JSON.parse(
          await repo.act("checkout", {
            ...start,
            visit,
            fee,
            meeting: visit ? meeting : "",
            consent: visit && consent,
            lines: JSON.stringify(
              active
                .map((l) => ({ ...l, minutes: windowFor(l).minutes }))
                .map(({ id, name, unit, price, qty, minutes }) => ({
                  minutes,
                  id,
                  name,
                  unit,
                  price,
                  qty,
                })),
            ),
          }),
        );
        store((old) => ({
          ...old,
          ...Object.fromEntries(result.map((r) => [r.id, r.code])),
        }));
      }
      update((old) => old.filter((l) => l.id < 0 !== simulated));
      go("Pickups");
      request(false);
      setMeeting("");
      allow(false);
    } catch (e) {
      report((e as Error).message + " Check Pickups before retrying.");
    } finally {
      if (!simulated)
        await repo
          .read()
          .then(refresh)
          .catch(() => {});
      lock.current = false;
      wait(false);
    }
  }
  const panel = (
    <section className="checkout">
      <button className="return" onClick={() => go("Market")}>
        ← Back to market
      </button>
      <h2>{count ? t("Review your hold") : "Your cart"}</h2>
      {!!active.length && <p>Check the items, then confirm to hold stock.</p>}
      {lines.length > active.length && (
        <button onClick={() => switchTo(!simulated)}>
          View {simulated ? (demo ? "demo" : "live") : "sample"} cart (
          {lines.length - active.length} products)
        </button>
      )}
      {!active.length && (
        <p>Your cart is empty. Add produce from the market to get started.</p>
      )}
      {groups.length > 0 && (
        <p className="notice">
          {groups.length === 1
            ? "One vendor · one pickup code"
            : groups.length +
              " stops · separate timers and codes. Check each walking estimate before confirming."}
        </p>
      )}
      {groups.map((group) => {
        const first = group[0],
          plan = windowFor(first);
        return (
          <section className="vendorGroup" key={first.vendor}>
            <h3>
              {first.stall} · {first.area}
            </h3>
            <p>
              {simulated || demo ? "Sample start · " : ""}
              {plan.eta
                ? "≈ " + plan.metres + " m · " + plan.eta + " min walk estimate"
                : "Location unavailable"}{" "}
              · <b>{plan.minutes} min hold</b>
            </p>
            {plan.eta && plan.eta >= plan.minutes && (
              <p>
                Your walk may exceed this hold. Move closer before confirming.
              </p>
            )}
            {group.map((l) => (
              <article key={l.id}>
                <h3>
                  {l.name} · ₹{l.price * l.qty}
                </h3>

                <p>
                  ₹{l.price}/{l.unit} × {l.qty}
                </p>
                <details className="alternates">
                  <summary>Other sellers</summary>
                  {inventory
                    .filter(
                      (p) =>
                        p.vendor !== l.vendor &&
                        p.name.toLowerCase() === l.name.toLowerCase() &&
                        p.unit === l.unit &&
                        p.stock >= l.qty &&
                        !active.some((a) => a.id === p.id),
                    )
                    .map((p) => (
                      <button
                        key={p.id}
                        className="return"
                        onClick={() => {
                          if (
                            !window.confirm(
                              "Replace " +
                                l.name +
                                " from " +
                                l.stall +
                                " with " +
                                p.stall +
                                " for ₹" +
                                p.price * l.qty +
                                "? This may change your pickup stops.",
                            )
                          )
                            return;
                          update((old) =>
                            old.map((row) =>
                              row.id === l.id ? { ...p, qty: l.qty } : row,
                            ),
                          );
                        }}
                      >
                        Swap for {p.stall} · ₹{p.price * l.qty}
                      </button>
                    ))}
                </details>
                <div className="row">
                  {controls(l.id)}
                  <button className="return" onClick={() => edit(l.id, 0)}>
                    Remove
                  </button>
                </div>
              </article>
            ))}
            <b>
              Vendor total ₹{group.reduce((n, l) => n + l.qty * l.price, 0)}
            </b>
          </section>
        );
      })}
      {active.length > 0 && !simulated && !demo && (
        <>
          <button onClick={locate}>Estimate walk with my location</button>{" "}
          <small>
            {hint} Optional. Only rounded coordinates go to ThelaLive.
          </small>
        </>
      )}
      {!!active.length && !simulated && (
        <section className="fulfil">
          <label>
            Collection
            <select
              value={visit ? "visit" : "pickup"}
              onChange={(e) => request(e.target.value === "visit")}
            >
              <option value="pickup">{t("I will pick up")}</option>
              <option disabled={groups.length !== 1} value="visit">
                {t("Request vendor to visit me")}
              </option>
            </select>
          </label>
          {visit && (
            <>
              <p>
                One nearby vendor per visit. Estimate travel from your current
                meeting point first. A visit is not guaranteed. The timer
                includes negotiation.
              </p>
              {groups.length === 1 && travel?.eta && travel.eta < 30 ? (
                <>
                  <p>
                    Suggested fee ₹{fee} · ₹{rates?.base} base + ₹
                    {rates?.per_km}/km + ₹{rates?.per_min}/min. Estimated total
                    ₹{fee + total}. Confirm the final fee in Requests.
                  </p>
                  <label>
                    Safe meeting point near this location
                    <input
                      maxLength={250}
                      value={meeting}
                      onChange={(e) => setMeeting(e.target.value)}
                      placeholder="e.g. Blue park gate"
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => allow(e.target.checked)}
                    />
                    Share this description with the vendor only after I confirm
                    the fee
                  </label>
                </>
              ) : (
                <p>
                  Use one vendor with a current location and a walk under 30
                  minutes.
                </p>
              )}
            </>
          )}
        </section>
      )}
      {!!active.length && (
        <>
          <h2>Subtotal ₹{total}</h2>
          <p>
            {simulated || demo
              ? "Practice only. No real reservation or payment."
              : "Pay each vendor at pickup. No online payment."}{" "}
            One code per vendor. Holds start at 10 minutes and allow estimated
            walking time plus 3 minutes, up to 30 minutes.
          </p>
          {invalid ? (
            <p role="alert">
              Stock or price changed. Remove unavailable items and add them
              again.
            </p>
          ) : limit ? (
            <p role="alert">
              Up to three active products. You have {held} holds. Remove an item
              or finish a pickup.
            </p>
          ) : !simulated && !demo && !data?.me.email_verified ? (
            <button onClick={() => go("Profile")}>
              Verify email in Profile to reserve
            </button>
          ) : (
            <button
              className="confirmHold"
              disabled={
                pending ||
                (visit &&
                  (!consent ||
                    !meeting.trim() ||
                    groups.length !== 1 ||
                    !travel?.eta ||
                    travel.eta >= 30))
              }
              onClick={() => reserve(Date.now())}
            >
              {pending
                ? "Reserving…"
                : visit
                  ? "Hold stock and request visit"
                  : simulated || demo
                    ? t("Confirm demo hold")
                    : t("Confirm hold")}{" "}
              · ₹{total}
            </button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
  const receipts = [...new Set(orders.map((o) => o.code))].map((code) => {
    const group = orders.filter((o) => o.code === code),
      o = group[0],
      left = Math.max(0, Math.ceil((o.expires - now) / 1000));
    const plan = pickupWindow({ lat: 12.921, lng: 77.5 }, o.point);
    return (
      <article className="practice" key={code}>
        <b>
          Sample pickup · {o.stall} · {o.area}
        </b>
        <p>
          {group.map((l) => l.name + " × " + l.qty).join(", ")} · ₹
          {group.reduce((n, l) => n + l.price * l.qty, 0)} · No real order
        </p>
        {o.picked ? (
          "Simulated pickup complete"
        ) : !left ? (
          "Expired · stock released"
        ) : (
          <>
            <p>
              Sample start · ≈ {plan.metres} m · {plan.eta} min walk · Expires{" "}
              {new Date(o.expires).toLocaleTimeString()}
            </p>
            <p>
              Pickup code <code>{o.code}</code> · {Math.floor(left / 60)}:
              {String(left % 60).padStart(2, "0")} left
            </p>
            <button
              onClick={() => {
                const at = Date.now();
                save((old) =>
                  old.map((r) =>
                    r.code === code && r.expires > at
                      ? { ...r, picked: true }
                      : r,
                  ),
                );
              }}
            >
              Simulate collection
            </button>
            <button
              className="return"
              onClick={() => save((old) => old.filter((r) => r.code !== code))}
            >
              Cancel sample
            </button>
          </>
        )}
      </article>
    );
  });
  const sampleStops = [
    ...new Map(
      orders
        .filter((o) => !o.picked && o.expires > now)
        .map((o) => [o.vendor, sample.find((p) => p.id === o.id)!]),
    ).values(),
  ];
  const realStops = (data?.vendors || [])
    .filter((v) =>
      data?.holds.some(
        (h) => h.vendor === v.id && ["held", "accepted"].includes(h.state),
      ),
    )
    .map((v) => ({
      key: v.id,
      id: 0,
      stall: v.name,
      name: v.name,
      lat: v.lat == null ? null : demo ? v.lat : +v.lat.toFixed(3),
      lng: v.lng == null ? null : demo ? v.lng : +v.lng.toFixed(3),
      area: v.area,
      category: v.category,
      state: "Pickup",
      stock: 0,
      price: 0,
      discount: 0,
      unit: "",
    }));
  const destination = realStops.find((s) => s.key === selected) ?? realStops[0];
  const visitStatus = data?.offers.find(
    (o) =>
      o.pickup &&
      o.vendor === destination?.key &&
      data.holds.some(
        (h) => h.id === o.pickup && ["held", "accepted"].includes(h.state),
      ),
  )?.state;
  const maps = (
    <>
      {[realStops, sampleStops].map(
        (stops, i) =>
          stops.length > 0 && (
            <section key={i} className="orderMap">
              <h3>
                {i || demo ? "Simulated pickup map" : "Vendor pickup map"}
              </h3>
              {demo ? (
                <Radar
                  vendors={stops}
                  journey={
                    !visitStatus
                      ? "walk"
                      : visitStatus === "arrived"
                        ? "arrived"
                        : visitStatus === "accepted"
                          ? "visit"
                          : "pending"
                  }
                  origin={start}
                  selected={
                    stops.some((s) => s.key === selected)
                      ? selected
                      : stops[0]?.key || ""
                  }
                  choose={choose}
                  demo
                  expanded
                />
              ) : (
                <StreetMap
                  vendors={stops}
                  choose={choose}
                  selected={
                    stops.some((v) => v.stall === selected) ? selected : ""
                  }
                  moving={false}
                  demo={!!i || demo}
                />
              )}
            </section>
          ),
      )}
    </>
  );
  function walk(id: string) {
    const v = data?.vendors.find((v) => v.id === id);
    const plan = pickupWindow(
      demo ? sampleStart : origin,
      v ? sharedPoint(v, data!.now) : undefined,
    );
    return (
      <p>
        {v?.name} · {v?.area} ·{" "}
        {plan.eta
          ? (demo ? "Sample start · " : "") +
            "≈ " +
            plan.metres +
            " m · " +
            plan.eta +
            " min walk estimate"
          : "Location unavailable · no walking estimate"}
      </p>
    );
  }
  return {
    simulated,
    maps,
    walk,
    switchTo,
    practice,
    controls,
    edit,
    panel,
    receipts,
    codes,
    count,
    pending,
    bar: (
      <button className="cartBar" onClick={() => go("Cart")}>
        <span>
          {count} {count === 1 ? "item" : "items"} · ₹{total}
        </span>
        <b>{t("View Cart")} →</b>
      </button>
    ),
  };
}
