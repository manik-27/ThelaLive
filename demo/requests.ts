import { checkNeeds } from "../src/market/needs";
import { command, requireThat } from "../src/market/service";
import type { Actor, Fields } from "../src/market/model";
import type { Transaction } from "../src/market/sql";
import { distance } from "../src/market/rules";
import { sampleStart, alertPoint } from "./movement";
import tracks from "./tracks.json";
const north = tracks["Fatima Fruits"].at(-1)!;
const areas = new Map([
  ["Pattanagere", sampleStart],
  ["Global Village Road", { lat: alertPoint[1], lng: alertPoint[0] }],
  ["Pattanagere Main Road", { lat: north[1], lng: north[0] }],
]);
// Only the local walkthrough creates this opt-in queue. No live request handler.
export async function discover(
  tx: Transaction,
  me: Actor,
  f: Fields,
  t: number,
) {
  const point = areas.get(String(f.area));
  requireThat(
    me.role === "customer" && point && f.consent === true,
    "Choose a sample area and allow matching.",
  );
  const name = String(f.name).trim().toLowerCase(),
    unit = String(f.unit).trim().toLowerCase();
  await command(
    tx,
    me,
    "need",
    { ...point, consent: true, name, unit, qty: f.qty, label: String(f.area) },
    t,
  );
  await tx.query(
    `insert into demo_queue(need,area) select id,label from needs where owner=$1 and name=$2 and unit=$3 on conflict(need) do update set area=excluded.area where demo_queue.sent=false`,
    [me.id, name, unit],
  );
  return "Alert saved · Check Requests for a nearby match.";
}
export async function matchRequests(tx: Transaction, buyer: Actor, t: number) {
  await checkNeeds(tx, t, undefined, buyer.id);
  const matches = await tx.query<{
    id: number;
    area: string;
    vendor: string;
    name: string;
    qty: number;
    unit: string;
    lat: number;
    lng: number;
    x: number;
    y: number;
  }>(
    `select distinct on(n.id) n.id,q.area,c.vendor,n.name,n.qty,n.unit,n.lat,n.lng,v.lat x,v.lng y from demo_queue q join needs n on n.id=q.need join crossings c on c.need=n.id join vendors v on v.id=c.vendor where not q.sent and n.enabled and n.owner=$1 and c.inside and n.label=q.area and v.online and v.status='approved' and v.ping between $2 and $3 order by n.id,c.vendor`,
    [buyer.id, t - 120000, t],
  );
  for (const m of matches.rows) {
    const metres = Math.round(distance(m, { lat: m.x, lng: m.y }));
    if (metres > 100) continue;
    await command(
      tx,
      buyer,
      "request",
      {
        vendor: m.vendor,
        meeting: m.qty + " " + m.unit + " " + m.name + " · " + m.area,
        metres,
        minutes: Math.max(1, Math.ceil(metres / 75)),
      },
      t,
    );
    await tx.query("update demo_queue set sent=true where need=$1", [m.id]);
  }
}
