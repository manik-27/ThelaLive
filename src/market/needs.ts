import { distance, dayIST } from "./rules";
import type { Transaction } from "./sql";
export const activeNeed =
  "n.enabled and n.day >= $1::text and (n.weekdays='' or position(extract(dow from $1::text::date)::int::text in n.weekdays)>0)";
export async function checkNeeds(
  tx: Transaction,
  t: number,
  vendor?: string,
  owner?: string,
) {
  const matches = await tx.query<{
    id: number;
    owner: string;
    name: string;
    unit: string;
    stock: number;
    vendor: string;
    stall: string;
    lat: number;
    lng: number;
    x: number;
    y: number;
    inside: boolean;
    stamp: number;
  }>(
    `select n.id,n.owner,n.name,n.unit,n.lat,n.lng,v.id vendor,v.lat x,v.lng y,u.name stall,(c.inside and c.seen_day=$1::text) inside,c.stamp,
(select max(stock) from products where vendor=v.id and lower(name)=n.name and lower(unit)=n.unit and stock>=n.qty and fresh_until>=$1::text::date) stock
from needs n join vendors v on v.id=coalesce($2,v.id) join users u on u.id=v.id left join crossings c on c.need=n.id and c.vendor=v.id
where ${activeNeed} and n.owner=coalesce($3,n.owner) and v.status='approved' and v.online and not u.disabled and v.ping between $4 and $5 and v.lat is not null and v.lng is not null order by n.id,v.id for update of n`,
    [dayIST(t), vendor ?? null, owner ?? null, t - 120000, t],
  );
  for (const n of matches.rows) {
    const metres = distance(n, { lat: n.x, lng: n.y });
    const inside = metres <= 100 && !!n.stock;
    if (inside === !!n.inside) continue;
    const alert =
      inside &&
      (!n.stamp ||
        dayIST(Number(n.stamp)) !== dayIST(t) ||
        t - Number(n.stamp) >= 1800000);
    await tx.query(
      "insert into crossings values($1,$2,$3,$4,$5) on conflict(need,vendor) do update set seen_day=excluded.seen_day,inside=excluded.inside,stamp=excluded.stamp",
      [n.id, n.vendor, inside, alert ? t : Number(n.stamp || 0), dayIST(t)],
    );
    if (alert)
      await tx.query("insert into notes(owner,message) values($1,$2)", [
        n.owner,
        "Nearby · " +
          n.stall +
          " has " +
          n.stock +
          " " +
          n.unit +
          " " +
          n.name +
          " · approx. " +
          Math.round(metres) +
          " m from your saved point",
      ]);
  }
}
