import type { Transaction } from "./sql";
import { dayIST, distance } from "./rules";
import type { Actor } from "./model";
type Match = {
  id: number;
  owner: string;
  vendor: string;
  area: string;
  lat: number;
  lng: number;
  x: number;
  y: number;
  radius: number;
  starts: number;
  ends: number;
  stall: string;
  items: string;
};
const fmt = (n: number) =>
  new Date(Number(n) + 19800000).toISOString().slice(0, 16).replace("T", " ");
// Vendors see only matching catalog terms and coarse area. Never put the point or buyer in a note.
export async function matchLists(tx: Transaction, me: Actor, t: number) {
  if (me.role === "admin") return;
  const q = await tx.query<Match>(
    `select a.id,a.owner,a.area,a.lat,a.lng,a.radius,a.starts,a.ends,v.lat x,v.lng y,v.id vendor,u.name stall,
 string_agg(distinct p.name||' ('||i.qty||' '||p.unit||', '||p.stock||' available)',', ') items
 from plans a join items i on a.owner=i.owner join users b on b.id=a.owner and not b.disabled and b.email_verified
 join products p on lower(p.name)=lower(i.name) and lower(p.unit)=lower(i.unit) and p.stock>=i.qty
 join vendors v on p.vendor=v.id join users u on u.id=v.id and not u.disabled
 where a.ends>$1 and v.participates and v.online and v.status='approved' and v.lat is not null and v.lng is not null
 and v.ping between $1-120000 and $1 and p.fresh_until>=greatest($2::date,(to_timestamp(a.starts/1000.0) at time zone 'Asia/Kolkata')::date)
 and (a.owner=$3 or v.id=$3)
 group by a.id,v.id,u.name`,
    [t, dayIST(t), me.id],
  );
  const incoming: string[] = [];
  for (const m of q.rows) {
    const metres = distance(m, { lat: m.x, lng: m.y });
    if (metres > m.radius + 500) continue;
    const demand =
      m.area +
      " · " +
      m.items +
      " · " +
      fmt(m.starts) +
      "–" +
      fmt(m.ends).slice(-5) +
      " IST";
    if (me.id === m.vendor) incoming.push(demand);
    for (const kind of ["plan", "nearby"]) {
      if (kind === "nearby" && (t < Number(m.starts) || metres > m.radius))
        continue;
      const msg =
        kind === "plan"
          ? "Route interest · " + demand
          : "Nearby · " +
            m.stall +
            " · " +
            m.items +
            " · ≈ " +
            Math.round(metres) +
            " m · " +
            Math.max(1, Math.ceil(metres / 75)) +
            " min walk";
      await tx.query(
        `with claimed as (insert into plan_events(plan,vendor,kind) select id,$2,$3 from plans where id=$1 on conflict do nothing returning plan)
 insert into notes(owner,message,source_plan,stall) select $4,$5,plan,$6 from claimed`,
        [
          m.id,
          m.vendor,
          kind,
          kind === "plan" ? m.vendor : m.owner,
          msg,
          kind === "nearby" ? m.stall : null,
        ],
      );
    }
  }
  return incoming;
}
