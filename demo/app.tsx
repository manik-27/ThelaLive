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
  await db.transaction(async (tx) => {
    const buyer = (
      await tx.query<Actor>(
        "select id,name,address,role from users where id=$1",
        [ids.customer],
      )
    ).rows[0];
    await command(tx, buyer, "hold", { id: 2, qty: 1 }, now());
  });
}
const demoCodes: Record<number, string> = {};
function Demo() {
  const [role, setRole] = useState<Role>("customer");
  const repo = useMemo<Repository>(() => {
    const who = async () =>
      (
        await db.query<Actor>(
          "select id,name,role,address from users where id=$1",
          [ids[role]],
        )
      ).rows[0];
    return {
      read: async () => {
        const me = await who();
        return db.transaction(async (tx) => {
          const t = now();
          await expire(tx, t);
          await tx.query(
            "update vendors set lat=$1,ping=$2 where kind='cart' and online",
            [12.922 + 0.00015 * Math.sin((Date.now() - start) / 20000), t],
          );
          const result = await snapshot(tx, me, t);
          if (me.role === "vendor") {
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
                area: "Metro Road",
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
  }, [role]);
  return (
    <Workspace
      key={role}
      demoCodes={role === "customer" ? demoCodes : undefined}
      repo={repo}
      demo
      tools={
        <>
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
