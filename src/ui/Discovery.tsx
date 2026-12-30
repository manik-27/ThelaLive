import type { Snapshot, Fields } from "../market/model";
export function Discovery({
  data,
  act,
}: {
  data: Snapshot;
  act: (action: string, f: Fields) => Promise<void>;
}) {
  return (
    <section className="discovery">
      <h2>Need an item?</h2>
      <p>
        Try Tomatoes near Global Village Road. We’ll ask the first matching
        simulated stall within 100 m about a visit.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void act("discover", {
            name: String(f.get("name")),
            area: String(f.get("area")),
            qty: Number(f.get("qty")),
            unit: String(f.get("unit")),
            consent: f.has("consent"),
          });
        }}
      >
        <label>
          Item
          <input
            required
            name="name"
            maxLength={60}
            list="ideas"
            placeholder="Tomatoes"
          />
        </label>
        <datalist id="ideas">
          {[...new Set(data.products.map((p) => p.name))].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </datalist>
        <div className="amount">
          <label>
            Quantity
            <input
              type="number"
              min="1"
              max="100"
              name="qty"
              defaultValue="1"
              required
            />
          </label>
          <label>
            Unit
            <select name="unit">
              {["kg", "bunch", "piece", "4 pcs"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Sample locality
          <select name="area">
            <option>Global Village Road</option>
            <option>Pattanagere</option>
            <option>Pattanagere Main Road</option>
          </select>
        </label>
        <label>
          <input type="checkbox" name="consent" required /> Allow simulated
          alerts today and share only the item, quantity and area with a
          matching vendor.
        </label>
        <button>Create request</button>
      </form>
      {data.needs
        .filter((n) => n.enabled)
        .map((n) => (
          <p key={n.id}>
            Watching {n.qty} {n.unit} {n.name} · {n.label}{" "}
            <button
              className="return"
              onClick={() => act("dropNeed", { id: n.id })}
            >
              Stop alert
            </button>
          </p>
        ))}
    </section>
  );
}
import { languages, translate } from "./i18n";
import { useLocale } from "./locale";
import { useState, useEffect } from "react";
export function DemoProfile({
  data,
  go,
  demo,
  act,
}: {
  data: Snapshot;
  go: (s: string) => void;
  demo?: boolean;
  act: (action: string, f: Fields) => Promise<void>;
}) {
  const [locale, set] = useLocale(),
    t = (s: string) => translate(s, locale);
  const [now, tick] = useState(data.now);
  useEffect(() => {
    const offset = Date.now() - data.now;
    const timer = setInterval(() => tick(Date.now() - offset), 1000);
    return () => clearInterval(timer);
  }, [data.me.id, data.now]);
  const active = data.holds.filter(
    (h) =>
      h.id === h.batch &&
      ["held", "accepted"].includes(h.state) &&
      +h.expires > Math.max(now, data.now),
  );
  return (
    <section className="demoProfile">
      <h2>{data.me.name}</h2>
      <p>{demo ? "Demo customer · This tab only" : "Customer"}</p>
      <label>
        Language / भाषा / ಭಾಷೆ
        <select value={locale} onChange={(e) => set(+e.target.value)}>
          {languages.map((l, i) => (
            <option value={i} key={l}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <h3>
        {t("Active holds")} · {active.length}
      </h3>
      {!active.length && <p>{t("No active holds")}</p>}
      {active.map((h) => (
        <article key={h.id}>
          <b>{data.vendors.find((v) => v.id === h.vendor)?.name}</b>
          <p>
            {data.holds
              .filter((l) => l.batch === h.id)
              .map((l) => l.name + " × " + l.qty)
              .join(", ")}
          </p>
          {Math.ceil((+h.expires - Math.max(now, data.now)) / 60000)} min left
          <button onClick={() => go("Pickups")}>{t("Pickup code")} →</button>
          <button onClick={() => act("cancel", { id: h.id })}>
            {t("Cancel")}
          </button>
        </article>
      ))}
      {[
        [
          "Pickups",
          "Your Orders",
          data.holds.filter((h) => h.batch === h.id).length,
        ],
        ["Requests", "Visit requests", data.offers.length],
        ["Needs", "Nearby alerts", data.needs.filter((n) => n.enabled).length],
        [
          "Notifications",
          "Notifications",
          data.notes.filter((n) => !n.seen).length + " unread",
        ],
      ].map(([k, title, v]) => (
        <button key={k} onClick={() => go(String(k))}>
          {t(String(title))}
          <span>{v} →</span>
        </button>
      ))}
      <details>
        <summary>
          {t("Your Wishlist")} · {data.favourites?.length}
        </summary>
        {!data.favourites?.length && <p>Save an item with ♡ in the market.</p>}
        {data.favourites?.map((p) => (
          <article key={p.id}>
            {p.name} · {p.stall}
            <button
              onClick={() => act("favourite", { id: p.id, remove: true })}
            >
              {t("Remove")}
            </button>
          </article>
        ))}
      </details>
    </section>
  );
}
