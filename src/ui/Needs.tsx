import { alertPoint } from "../../demo/movement";
import { dayIST } from "../market/rules";
function schedule(form: HTMLFormElement) {
  const f = new FormData(form);
  return {
    days: f.getAll("days").join(""),
    end: String(f.get("end")),
    period: String(f.get("period")),
  };
}
function Weekly({ now, n }: { now: number; n?: Snapshot["needs"][number] }) {
  return (
    <fieldset>
      <legend>Repeat weekly · optional</legend>
      <p>
        Choose days to retain your private point until the end date. Leave all
        unchecked for today only. No automatic orders.
      </p>
      <div className="chips">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, i) => (
          <label key={d}>
            <input
              type="checkbox"
              name="days"
              value={i}
              defaultChecked={n?.weekdays.includes(String(i))}
            />
            {d}
          </label>
        ))}
      </div>
      <label>
        Repeat through (IST)
        <input
          type="date"
          name="end"
          min={dayIST(now)}
          max={dayIST(now + 90 * 86400000)}
          defaultValue={n?.weekdays ? n.day : dayIST(now + 28 * 86400000)}
          required
        />
      </label>
      <label>
        Preferred planning time (alerts run all day)
        <select name="period" defaultValue={n?.period}>
          {["Any time", "Morning", "Afternoon", "Evening"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
    </fieldset>
  );
}
import { useState } from "react";
import type { Snapshot, Fields } from "../market/model";
export default function Needs({
  data,
  act,
  demo,
}: {
  data: Snapshot;
  act: (action: string, f: Fields) => Promise<void>;
  demo?: boolean;
}) {
  const [hint, set] = useState("");
  return (
    <details>
      <summary>Needs alerts · within 100 m</summary>
      <p>
        Match a vendor’s exact item name, unit and minimum stock today. Check
        Notifications while online. Daily alerts expire at midnight IST unless
        you choose repeat days.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fields = Object.fromEntries(
            new FormData(e.currentTarget),
          ) as Record<string, string>;
          const repeat = schedule(e.currentTarget);
          function save(lat: number, lng: number) {
            set("");
            void act("need", { ...fields, ...repeat, lat, lng, consent: true });
          }
          if (demo) return save(alertPoint[1], alertPoint[0]);
          set("Checking location…");
          if (!navigator.geolocation) return set("Location unavailable");
          navigator.geolocation.getCurrentPosition(
            ({ coords }) =>
              coords.accuracy > 100
                ? set("Location too imprecise")
                : save(
                    +coords.latitude.toFixed(5),
                    +coords.longitude.toFixed(5),
                  ),
            () => set("Location unavailable. Nothing saved."),
            { timeout: 8000 },
          );
        }}
      >
        <label>
          Produce needed
          <input name="name" placeholder="Onions" required maxLength={60} />
        </label>
        <label>
          Minimum quantity
          <input
            type="number"
            name="qty"
            min="1"
            max="100"
            defaultValue={2}
            required
          />
        </label>
        <label>
          Unit
          <input name="unit" defaultValue="kg" required />
        </label>
        <label>
          Private point label
          <input
            name="label"
            defaultValue={demo ? "Sample point" : "Home"}
            required
          />
        </label>
        <label>
          <input type="checkbox" required />
          {demo
            ? "Use fictional point"
            : "Save my current location privately for this alert and selected repeat days"}
        </label>
        <label>
          Optional planning area
          <input
            name="planArea"
            maxLength={80}
            placeholder="Leave blank to opt out"
          />
        </label>
        <small>
          Enter an area to include quantity in local planning totals with at
          least five verified customers. Your location stays private.
        </small>
        <Weekly now={data.now} />
        <button>Save alert</button>
      </form>
      <p>{hint}</p>
      {data.needs.map((n) => (
        <form
          key={n.id}
          onSubmit={(e) => {
            e.preventDefault();
            void act("need", {
              id: n.id,
              ...schedule(e.currentTarget),
              consent: true,
              qty: Number(new FormData(e.currentTarget).get("qty")),
            });
          }}
        >
          <label>
            {n.name} · {n.unit} · {n.label}
            <input
              type="number"
              name="qty"
              defaultValue={n.qty}
              min={1}
              max={100}
              required
            />
          </label>
          <Weekly now={data.now} n={n} />
          <p>
            {n.enabled ? "Active" : "Paused"} · through {n.day}
          </p>
          <button>Update quantity and schedule</button>
          <button
            type="button"
            onClick={() => act("toggleNeed", { id: n.id, enabled: !n.enabled })}
          >
            {n.enabled ? "Pause alert" : "Resume alert"}
          </button>
          <button type="button" onClick={() => act("dropNeed", { id: n.id })}>
            Remove alert
          </button>
        </form>
      ))}
    </details>
  );
}
