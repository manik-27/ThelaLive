import { useState } from "react";
import { dayIST } from "../market/rules";
import type { Snapshot, Fields } from "../market/model";
import { sampleStart } from "../../demo/movement";
import { useLocale } from "./locale";
import { translate } from "./i18n";
type Action = (a: string, f: Fields) => Promise<void>;
const fmt = (n: number) => new Date(n + 19800000).toISOString().slice(11, 16);
export default function ListPlan({
  data,
  act,
  demo,
}: {
  data: Snapshot;
  act: Action;
  demo?: boolean;
}) {
  const [locale] = useLocale(),
    t = (s: string) => translate(s, locale);
  const [error, set] = useState(""),
    plan = data.plan;
  const day = dayIST(data.now);
  const areas = [
    ...new Set(
      data.vendors
        .filter((v) => v.online && v.status === "approved")
        .map((v) => v.area),
    ),
  ];
  return (
    <section className="listPlan">
      <p>
        Save items for later. Publishing never holds stock or requests a visit.
        Edits stop the current window.
      </p>
      {[...data.items, undefined].map((i) => (
        <form
          key={i?.id || 0}
          className="itemEditor"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = Object.fromEntries(new FormData(form)) as Record<
              string,
              string
            >;
            void act(i ? "editItem" : "list", { ...f, id: i?.id || 0 });
            if (!i) form.reset();
          }}
        >
          <label>
            {t("Name")}
            <input
              name="name"
              required
              maxLength={60}
              defaultValue={i?.name}
              placeholder="Onions"
            />
          </label>
          <label>
            {t("Quantity")}
            <input
              name="qty"
              type="number"
              required
              min={1}
              max={100}
              defaultValue={i?.qty || 1}
            />
          </label>
          <label>
            {t("Unit")}
            <input
              name="unit"
              required
              maxLength={20}
              defaultValue={i?.unit || "kg"}
            />
          </label>
          <button>{t(i ? "Save" : "Add item")}</button>
          {i && (
            <button
              className="return"
              type="button"
              onClick={() => act("remove", { id: i.id })}
            >
              {t("Remove")} {i.name}
            </button>
          )}
        </form>
      ))}
      {plan && (
        <p className="notice">
          Published · {plan.area} · {dayIST(plan.starts)} · {fmt(plan.starts)}–
          {fmt(plan.ends)} IST · {plan.radius} m{" "}
          <button onClick={() => act("unpublish", {})}>Cancel window</button>
        </p>
      )}
      <form
        className="schedule"
        key={plan?.starts}
        onSubmit={(e) => {
          e.preventDefault();
          set("");
          const f = new FormData(e.currentTarget);
          const time = (k: string) =>
            Date.parse(f.get("date") + "T" + f.get(k) + ":00+05:30");
          const send = (lat: number, lng: number) =>
            act("publishList", {
              area: String(f.get("area")),
              radius: Number(f.get("radius")),
              starts: time("from"),
              ends: time("to"),
              lat,
              lng,
              consent: f.has("consent"),
            });
          if (demo) return void send(sampleStart.lat, sampleStart.lng);
          if (!navigator.geolocation)
            return set("Location unavailable. List remains private.");
          navigator.geolocation.getCurrentPosition(
            ({ coords }) =>
              coords.accuracy <= 100
                ? void send(coords.latitude, coords.longitude)
                : set("Location too imprecise. Try again."),
            () => set("No location shared. Nothing published."),
            { timeout: 8000 },
          );
        }}
      >
        <h3>{t("Publish list")}</h3>
        <label>
          Locality
          <select
            name="area"
            required
            defaultValue={plan?.area || "Pattanagere"}
          >
            {areas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label>
          Date (IST)
          <input
            type="date"
            name="date"
            required
            min={day}
            max={dayIST(data.now + 30 * 86400000)}
            defaultValue={plan ? dayIST(plan.starts) : day}
          />
        </label>
        <div className="amount">
          <label>
            From
            <input
              required
              type="time"
              name="from"
              defaultValue={fmt(plan?.starts ?? data.now)}
            />
          </label>
          <label>
            Until
            <input
              required
              type="time"
              name="to"
              defaultValue={
                plan
                  ? fmt(plan.ends)
                  : dayIST(data.now + 3600000) === day
                    ? fmt(data.now + 3600000)
                    : "23:59"
              }
            />
          </label>
        </div>
        <label>
          Pickup radius
          <select name="radius" defaultValue={plan?.radius || 150}>
            {[100, 150, 250, 500, 1000].map((r) => (
              <option value={r} key={r}>
                {r} m
              </option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" name="consent" required /> Use{" "}
          {demo
            ? "the simulated customer point"
            : "my approximate current location privately"}{" "}
          and share matching items, quantity, locality and window with nearby
          participating stalls.
        </label>
        <small>
          Open the app for nearby alerts. Stock and visits aren’t guaranteed.
        </small>
        {!areas.length && <p>No participating area online yet.</p>}
        <button disabled={!data.items.length || !areas.length}>
          {plan ? "Update window" : t("Publish list")}
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  );
}
