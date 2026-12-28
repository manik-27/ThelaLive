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
        Notifications while online. Expires at midnight in India.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fields = Object.fromEntries(
            new FormData(e.currentTarget),
          ) as Record<string, string>;
          function save(lat: number, lng: number) {
            set("");
            void act("need", { ...fields, lat, lng, consent: true });
          }
          if (demo) return save(12.922, 77.499);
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
            : "Save my current location privately for this alert today"}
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
          <button>Update quantity</button>
          <button type="button" onClick={() => act("dropNeed", { id: n.id })}>
            Remove alert
          </button>
        </form>
      ))}
    </details>
  );
}
