import { discover, matchRequests } from "./requests";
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
const sessionKey = "thela.simulation.v7";
const previous = sessionStorage.getItem(sessionKey);
const start = previous ? Number(previous) : Date.now(),
  base = Date.parse("2026-12-25T19:45:00+05:30");
const now = () => base + (Date.now() - start);
const db = new PGlite("idb://thela-sim-7-" + start);
const codeKey = sessionKey + ".codes";
const ids = {
  customer: "11111111-1111-4111-8111-111111111111",
  vendor: "22222222-2222-4222-8222-222222222222",
  admin: "33333333-3333-4333-8333-333333333333",
};
async function init() {
  if (
    previous &&
    (
      await db.query(
        "select 1 where to_regclass('public.demo_queue') is not null",
      )
    ).rows.length
  )
    return;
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
  await db.exec(await load("./lists.sql"));
  await db.exec(await load("./seed.sql"));
  await db.exec(await load("./neighbours.sql"));
  await db.exec(
    "update vendors set participates=true; update users set email_verified=true",
  );
  await db.exec(
    "create table demo_queue(need int primary key references needs(id) on delete cascade,area text not null,sent boolean default false)",
  );
  for (const [label, path] of [
    ["College to Home", tracks["Rose Street Greens"]],
    ["College to Metro", tracks["Malli Greens"]],
  ] as const)
    await db.query(
      "insert into saved_walks(owner,label,points) values($1,$2,$3)",
      [ids.customer, label, JSON.stringify(path)],
    );
  sessionStorage.setItem(sessionKey, String(start));
}
const demoCodes: Record<number, string> = JSON.parse(
  sessionStorage.getItem(codeKey) || "{}",
);
function Demo() {
  const [seller, setSeller] = useState(ids.vendor);
  const [role, setRole] = useState<Role>("customer");
  const repo = useMemo<Repository>(() => {
    const who = async () =>
      (
        await db.query<Actor>(
          "select id,name,role,address,email_verified from users where id=$1",
          [role === "vendor" ? seller : ids[role]],
        )
      ).rows[0];
    return {
      read: async () => {
        const me = await who();
        return db.transaction(async (tx) => {
          const t = now();
          await expire(tx, t);
          const positions = Object.keys(tracks).map((name) => {
            const [lng, lat] = position(
              name,
              [
                "Rose Street Greens",
                "Fatima Fruits",
                "Selvi Vegetables",
                "Malli Greens",
                "Namma Roots",
                "Akka Fruit Cart",
                "Sunrise Farm",
                "Lime Tree",
                "Omkara Fresh",
              ].includes(name)
                ? (t - base) / 1000
                : -1,
            );
            return { name, lat, lng };
          });
          await tx.query(
            "update vendors v set lng=p.lng,lat=p.lat,ping=$1 from users u join json_to_recordset($2::json) as p(name text,lat float8,lng float8) on p.name=u.name where v.id=u.id and v.online",
            [t, JSON.stringify(positions)],
          );
          await matchRequests(
            tx,
            { id: ids.customer, role: "customer", name: "Asha", address: "" },
            t,
          );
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
          if (a === "discover") return discover(tx, me, f, now());
          return command(tx, me, a, f, now());
        });
        if (a === "checkout" && role === "customer")
          for (const line of JSON.parse(message))
            demoCodes[line.id] = line.code;
        if (role === "customer")
          sessionStorage.setItem(codeKey, JSON.stringify(demoCodes));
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
                  "Malli Greens",
                  "Namma Roots",
                  "Akka Fruit Cart",
                  "Sunrise Farm",
                  "Lime Tree",
                  "Omkara Fresh",
                ].map((s, i) => (
                  <option
                    key={s}
                    value={
                      "50000000-0000-4000-8000-" +
                      String(i + 1).padStart(12, "0")
                    }
                  >
                    {s}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            onClick={() => {
              sessionStorage.removeItem(sessionKey);
              sessionStorage.removeItem(codeKey);
              window.location.reload();
            }}
          >
            Reset demo
          </button>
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
