import tracks from "./tracks.json";
import { position } from "./movement";
import "../src/ui/diagram.css";
import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { PGlite } from "@electric-sql/pglite";
import { examples } from "./history";
import Workspace from "../src/ui/Workspace";
import type { Actor, Repository, Role } from "../src/market/model";
import { snapshot, expire, command } from "../src/market/service";
import "../src/ui/market.css";
import "../src/ui/entry.css";
import "maplibre-gl/dist/maplibre-gl.css";
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("./demo-sw.js").catch(() => {});
const start = Date.now(),
  base = Date.parse("2026-12-25T19:45:00+05:30");
const now = () => base + (Date.now() - start);
const db = new PGlite();
const ids = {
  customer: "11111111-1111-4111-8111-111111111111",
  vendor: "22222222-2222-4222-8222-222222222222",
  admin: "33333333-3333-4333-8333-333333333333",
};
async function init() {
  const load = async (s: string) => {
    const r = await fetch(s);
    if (!r.ok) throw Error("Demo asset missing");
    return r.text();
  };
  await db.exec(await load("./schema.sql"));
  await db.exec(await load("./preferences.sql"));
  await db.exec(await load("./recovery.sql"));
  await db.exec(await load("./email.sql"));
  await db.exec(await load("./needs.sql"));
  await db.exec(await load("./upgrade.sql"));
  await db.exec(await load("./seed.sql"));
  await db.exec(await load("./neighbours.sql"));
}
const demoCodes: Record<number, string> = {};
function Demo() {
  const [seller, setSeller] = useState(ids.vendor);
  const [role, setRole] = useState<Role>("customer");
  const repo = useMemo<Repository>(() => {
    const who = async () =>
      (
        await db.query<Actor>(
          "select id,name,role,address from users where id=$1",
          [role === "vendor" ? seller : ids[role]],
        )
      ).rows[0];
    return {
      read: async () => {
        const me = await who();
        return db.transaction(async (tx) => {
          const t = now();
          await expire(tx, t);
          for (const name of Object.keys(tracks)) {
            const [lng, lat] = position(
              name,
              [
                "Rose Street Greens",
                "Fatima Fruits",
                "Selvi Vegetables",
              ].includes(name)
                ? (t - base) / 1000
                : -1,
            );
            await tx.query(
              "update vendors set lng=$1,lat=$2,ping=$3 where id=(select id from users where name=$4) and online",
              [lng, lat, t, name],
            );
          }
          const result = await snapshot(tx, me, t);
          if (me.id === ids.vendor) {
            result.sales.push(...examples(t));
            result.stops.push(
              {
                name: "tomatoes",
                unit: "kg",
                qty: 12,
                period: "Morning",
                area: "Pattanagere",
              },
              {
                name: "coriander",
                unit: "bunch",
                qty: 30,
                period: "Evening",
                area: "Pattanagere Main Road",
              },
            );
          }
          return result;
        });
      },
      act: async (a, f) => {
        const me = await who();
        const message = await db.transaction(async (tx) => {
          await expire(tx, now());
          return command(tx, me, a, f, now());
        });
        if (a === "checkout" && role === "customer")
          for (const line of JSON.parse(message))
            demoCodes[line.id] = line.code;
        return message;
      },
    };
  }, [role, seller]);
  return (
    <Workspace
      key={role + seller}
      demoCodes={role === "customer" ? demoCodes : undefined}
      repo={repo}
      demo
      tools={
        <>
          {location.pathname.startsWith("/demo/") && (
            <a className="liveReturn" href="../#sign-in">
              ← Live sign in
            </a>
          )}
          <label>
            Demo role
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
            >
              {Object.keys(ids).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          {role === "vendor" && (
            <label>
              Demo stall
              <select
                value={seller}
                onChange={(e) => setSeller(e.target.value)}
              >
                <option value={ids.vendor}>Rose Street Greens</option>
                <option value="44444444-4444-4444-8444-444444444444">
                  Metro Road Kirana
                </option>
                {[
                  "Fatima Fruits",
                  "Selvi Vegetables",
                  "Murugan Tender Coconut",
                  "Mohammed Kirana",
                ].map((s, i) => (
                  <option
                    key={s}
                    value={"50000000-0000-4000-8000-00000000000" + (i + 1)}
                  >
                    {s}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button onClick={() => window.location.reload()}>Reset demo</button>
        </>
      }
    />
  );
}
const root = createRoot(document.getElementById("root")!);
init()
  .then(() => root.render(<Demo />))
  .catch(() =>
    root.render(
      <p>
        Demo assets could not load. Refresh from a local HTTP or HTTPS server.
      </p>,
    ),
  );
