import { markdown } from "./plan";
import { distance as routeLength } from "./rules";
import { matchLists } from "./lists";
import { activeNeed, checkNeeds } from "./needs";
import { z } from "zod";
import type { Transaction } from "./sql";
import type {
  Actor,
  Role,
  Fields,
  Snapshot,
  Vendor,
  Product,
  Hold,
  Offer,
  Case,
} from "./model";
import { pickupWindow, sharedPoint, sunset, dayIST, incentive } from "./rules";
export class Rejected extends Error {}
export function requireThat(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Rejected(message);
}
export const digest = async (token: string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
export async function expire(tx: Transaction, t: number) {
  await tx.query(
    "update vendors set online=false,lat=null,lng=null,ping=null where kind='cart' and online and ping<$1",
    [t - 30 * 60000],
  );
  await tx.query("delete from plans where ends<=$1", [t]);
  await tx.query("delete from needs where day<$1", [dayIST(t)]);
  await tx.query(
    "update offers set state='expired',meeting='' from holds h where offers.pickup=h.id and h.expires<=$1 and h.state in ('held','accepted')",
    [t],
  );
  const { rows } = await tx.query<{ id: number; product: number; qty: number }>(
    "update holds set state='expired' where state in ('held','accepted') and expires<=$1 returning id,product,qty",
    [t],
  );
  for (const h of rows) {
    await tx.query("update products set stock=stock+$2 where id=$1", [
      h.product,
      h.qty,
    ]);
    await event(tx, h.id, "expired", t);
  }
}
const event = (tx: Transaction, id: number, state: string, t: number) =>
  tx.query("insert into events(hold_id,state,stamp) values($1,$2,$3)", [
    id,
    state,
    t,
  ]);
const note = (tx: Transaction, owner: string, message: string) =>
  tx.query("insert into notes(owner,message) values($1,$2)", [owner, message]);
export async function snapshot(
  tx: Transaction,
  me: Actor,
  now: number,
): Promise<Snapshot> {
  const all = me.role === "admin";
  const interest = await matchLists(tx, me, now);
  const q = async <T>(sql: string, args: unknown[] = []) =>
    (await tx.query<T>(sql, args)).rows;
  const sellers = await q<Vendor>(
    `select v.*,u.name,(select avg(stars)::float8 from reviews r join holds h on h.id=r.hold_id join products p on p.id=h.product where p.vendor=v.id) rating from vendors v join users u on u.id=v.id where (v.status='approved' and v.online and not u.disabled) or v.id=$1 or $2 order by u.name`,
    [me.id, all],
  );
  const products = await q<Product>(
    `select p.*,to_char(p.fresh_until,'YYYY-MM-DD') as fresh_until,null::int as demand from products p join vendors v on v.id=p.vendor join users u on u.id=v.id where (v.online and v.status='approved' and not u.disabled) or p.vendor=$1 or $2 order by p.name`,
    [me.id, all],
  );
  return {
    me: {
      id: me.id,
      name: me.name,
      role: me.role,
      address: me.address,
      email: me.email,
      email_verified: me.email_verified,
    },
    now,
    sales:
      me.role === "vendor"
        ? await q(
            `select h.product,h.sale_area area,h.finished::float8 stamp,h.qty from holds h join products p on p.id=h.product where p.vendor=$1 and h.state='completed' and h.sale_area is not null and h.finished>=$2`,
            [me.id, now - 43 * 86400000],
          )
        : [],
    changes: await q(
      `select c.id,c.pickup,c.replacement,c.qty,c.price,c.state,p.name,p.unit from corrections c join holds h on h.id=c.pickup join products p on p.id=c.replacement where c.state='pending' and h.state='accepted' and (h.buyer=$1 or p.vendor=$1)`,
      [me.id],
    ),
    stops:
      me.role === "vendor"
        ? await q(
            `select n.name,n.unit,n.period,n.plan_area area,sum(n.qty)::int qty from needs n join users u on n.owner=u.id and not u.disabled and u.email_verified join vendors v on v.id=$2 and v.status='approved' where ${activeNeed} and exists(select 1 from vendors a where a.status='approved' and lower(a.area)=n.plan_area) group by n.name,n.unit,n.period,n.plan_area having count(distinct n.owner)>=5`,
            [dayIST(now), me.id],
          )
        : [],
    signals:
      me.role === "vendor"
        ? await q(
            `select n.name,n.unit,n.plan_area area,sum(n.qty)::int qty from needs n join users u on n.owner=u.id and not u.disabled and u.email_verified join vendors v on v.id=$1 and v.status='approved' and lower(v.area)=n.plan_area where ${activeNeed.replaceAll("$1", "$2")} group by n.name,n.unit,n.plan_area having count(distinct n.owner)>=5`,
            [me.id, dayIST(now)],
          )
        : [],
    needs: await q(
      "select id,name,qty,unit,label,weekdays,day,period,enabled from needs where owner=$1 and day>=$2",
      [me.id, dayIST(now)],
    ),
    addresses: await q(
      "select id,label,address from addresses where owner=$1 order by id",
      [me.id],
    ),
    vendors: sellers,
    products,
    holds: await q<Hold>(
      "select min(h.id) over(partition by h.digest,h.buyer,p.vendor) as batch,h.id,h.buyer,h.product,h.qty,h.price,h.state,h.expires,h.finished,p.vendor,p.name from holds h join products p on p.id=h.product where h.buyer=$1 or p.vendor=$1 or $2 order by h.id desc",
      [me.id, all],
    ),
    walks: await q(
      "select id,label,points from saved_walks where owner=$1 order by id",
      [me.id],
    ),
    interest,
    plan: (
      await q<NonNullable<Snapshot["plan"]>>(
        "select area,radius,starts::float8,ends::float8 from plans where owner=$1 and ends>$2",
        [me.id, now],
      )
    )[0],
    favourites: await q(
      "select p.id,p.name,u.name stall from favourites f join products p on p.id=f.product join vendors v on v.id=p.vendor join users u on u.id=v.id where f.owner=$1 and not u.disabled and v.status='approved'",
      [me.id],
    ),
    items: await q(
      "select id,name,qty,unit from items where owner=$1 order by id",
      [me.id],
    ),
    notes: await q(
      "select id,message,seen,stall from notes where owner=$1 order by id desc limit 50",
      [me.id],
    ),
    feedback: await q(
      `select r.hold_id pickup,r.stars,r.behaviour,r.matched,r.quality,r.comments,p.vendor from reviews r join holds h on h.id=r.hold_id join products p on p.id=h.product where h.buyer=$1 or p.vendor=$1 or $2 order by r.hold_id desc`,
      [me.id, all],
    ),
    cases: await q<Case>(
      "select id,pickup,case when $2 then case when kind='customer report' then buyer else vendor end end subject,vendor,kind,detail,case when $2 or (kind='customer report' and vendor=$1) or (kind!='customer report' and buyer=$1) then evidence else '' end evidence,response,decision from cases where buyer=$1 or vendor=$1 or $2 order by id desc",
      [me.id, all],
    ),
    offers: await q<Offer>(
      `select o.id,o.vendor,o.pickup,case when o.pickup is null or o.buyer=$1 or (o.vendor=$1 and o.state in ('accepted','arrived') and h.expires>$3) then o.meeting else 'Private meeting point' end meeting,o.distance,o.minutes,o.amount,o.state,
(select sum(g.qty*g.price)::int from holds g where g.digest=h.digest and g.buyer=h.buyer) subtotal from offers o left join holds h on o.pickup=h.id where o.buyer=$1 or o.vendor=$1 or $2 order by o.id desc`,
      [me.id, all, now],
    ),
    audit: all
      ? await q("select detail from audit order by id desc limit 100")
      : [],
    people: all
      ? await q("select id,name,role,disabled from users order by name")
      : [],
    settings: (await q<Snapshot["settings"]>("select * from settings"))[0],
    route: (
      await q<NonNullable<Snapshot["route"]>>(
        "select lat,lng,end_lat,end_lng from routes where owner=$1",
        [me.id],
      )
    )[0],
  };
}
export async function command(
  tx: Transaction,
  me: Actor,
  action: string,
  f: Fields,
  t: number,
) {
  const role = (r: Role) => requireThat(me.role === r, "Permission denied");
  const str = (k: string, max = 250) =>
    z.string().trim().min(1).max(max).parse(f[k]);
  const num = (k: string, max = 100000, min = 0) =>
    z.coerce.number().int().min(min).max(max).parse(f[k]);
  const coord = (k: string, max: number) =>
    z.coerce.number().min(-max).max(max).parse(f[k]);
  const uuid = (k: string) => z.uuid().parse(f[k]);
  const id = () => num("id", 2147483647, 1);
  const q = <T = Record<string, unknown>>(sql: string, args: unknown[] = []) =>
    tx.query<T>(sql, args);
  const changed = async (sql: string, args: unknown[]) =>
    requireThat(
      (await q(sql, args)).affectedRows,
      "Unavailable or already changed",
    );
  const audit = (message: string) =>
    q("insert into audit(actor,detail,stamp) values($1,$2,$3)", [
      me.id,
      message,
      t,
    ]);
  const image = (key: string) => {
    const s = f[key] || "";
    requireThat(
      typeof s === "string" &&
        s.length <= 180000 &&
        (!s ||
          /^data:image\/(png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/)[A-Za-z0-9+/=]+$/.test(
            s,
          )),
      "Use a small JPEG or PNG",
    );
    return s;
  };
  // Caller owns one transaction across every line, including inventory and notes.
  const groups = new Map<string, { code: string; expires: number }>();
  async function reserve(
    product: number,
    qty: number,
    expected?: { price: number; name: string; unit: string; minutes?: number },
  ) {
    await q("select id from users where id=$1 for update", [me.id]);
    requireThat(
      Number(
        (
          await q(
            "select count(*) n from holds where buyer=$1 and state in ('held','accepted')",
            [me.id],
          )
        ).rows[0].n,
      ) < 3,
      "Three active holds maximum",
    );
    const p = (
      await q(
        `update products p set stock=stock-$2 from vendors v join users u on u.id=v.id where p.id=$1 and stock>=$2 and p.vendor=v.id and v.online and not u.disabled and v.status='approved' and p.fresh_until >= $3::date returning p.name,p.unit,p.price,p.vendor,p.discount,p.deal_day,v.cap,v.lat,v.lng,v.ping,v.kind`,
        [product, qty, dayIST(t)],
      )
    ).rows[0];
    requireThat(p, "Stock or vendor unavailable");
    const start =
      f.lat == null || f.lng == null
        ? undefined
        : { lat: coord("lat", 90), lng: coord("lng", 180) };
    const plan = pickupWindow(start, sharedPoint(p as unknown as Vendor, t)),
      minutes = plan.minutes;
    requireThat(
      expected?.minutes == null || minutes === expected.minutes,
      "Vendor location changed. Review pickup times again.",
    );
    const key = String(p.vendor);
    const group = groups.get(key) ?? {
      code: crypto.randomUUID().replaceAll("-", "").slice(0, 12),
      expires: t + minutes * 60000,
    };
    groups.set(key, group);
    const { code, expires } = group;
    const price =
      sunset(t) &&
      p.deal_day === dayIST(t) &&
      Number(p.discount) <= Number(p.cap)
        ? Math.round((Number(p.price) * (100 - Number(p.discount))) / 100)
        : p.price;
    if (expected)
      requireThat(
        price === expected.price &&
          expected.name === p.name &&
          expected.unit === p.unit,
        "Listing changed. Review the latest price and unit before reserving.",
      );
    const h = (
      await q(
        "insert into holds(buyer,product,qty,price,state,expires,digest) values($1,$2,$3,$4,'held',$5,$6) returning id",
        [me.id, product, qty, price, expires, await digest(code)],
      )
    ).rows[0];
    await event(tx, Number(h.id), "held", t);
    await note(tx, String(p.vendor), "New hold #" + h.id);
    return { id: Number(h.id), product, code, expires, vendor: key, plan };
  }
  switch (action) {
    case "address":
      await q("insert into addresses(owner,label,address) values($1,$2,$3)", [
        me.id,
        str("label", 60),
        str("address", 300),
      ]);
      break;
    case "forget":
      await changed("delete from addresses where id=$1 and owner=$2", [
        id(),
        me.id,
      ]);
      break;
    case "profile":
      await q("update users set name=$2,address=$3 where id=$1", [
        me.id,
        str("name"),
        String(f.address || "").slice(0, 300),
      ]);
      break;
    case "verify":
      role("vendor");
      await q(
        `insert into vendors(id,category,kind,area) values($1,$2,$3,$4) on conflict(id) do update set category=excluded.category,kind=excluded.kind,area=excluded.area,status='pending',online=false where vendors.status in ('pending','rejected')`,
        [
          me.id,
          str("category"),
          z.enum(["cart", "shop"]).parse(f.kind),
          str("area"),
        ],
      );
      break;
    case "moderate": {
      role("admin");
      const status = z
          .enum(["approved", "rejected", "suspended"])
          .parse(f.status),
        v = uuid("vendor");
      await changed(
        "update vendors set status=$2,online=false,lat=null,lng=null where id=$1",
        [v, status],
      );
      await audit(v + " " + status + " · " + str("reason"));
      await note(tx, v, status + " · " + str("reason"));
      break;
    }
    case "account": {
      role("admin");
      const u = uuid("user");
      await changed(
        "update users set disabled=$2 where id=$1 and role<>'admin'",
        [u, z.boolean().parse(f.disabled)],
      );
      await q("delete from sessions where owner=$1", [u]);
      await q("update vendors set online=false,lat=null,lng=null where id=$1", [
        u,
      ]);
      await audit("Account " + u + " disabled=" + f.disabled);
      break;
    }
    case "warn":
      role("admin");
      await note(tx, uuid("user"), str("reason"));
      await audit("Warning " + uuid("user") + " · " + str("reason"));
      break;
    case "settings":
      role("admin");
      await q("update settings set base=$1,per_km=$2,per_min=$3 where id=1", [
        num("base"),
        num("km"),
        num("min"),
      ]);
      await audit("Updated incentive rates");
      break;
    case "online":
      role("vendor");
      await changed(
        "update vendors set online=true,lat=$2,lng=$3,ping=$4 where id=$1 and status='approved'",
        [me.id, coord("lat", 90), coord("lng", 180), t],
      );
      break;
    case "offline":
      role("vendor");
      await q(
        "update vendors set online=false,lat=null,lng=null,ping=null where id=$1",
        [me.id],
      );
      break;
    case "lot": {
      role("vendor");
      const stamp = Date.parse(str("lotTime") + "+05:30");
      const picture = image("picture");
      requireThat(
        picture &&
          Number.isFinite(stamp) &&
          stamp <= t &&
          stamp >= t - 7 * 86400000,
        "Provide a lot photo and time from the past week (IST)",
      );
      await changed(
        "update products set picture=$3,lot_time=$4 where id=$1 and vendor=$2 and exists(select 1 from vendors where id=$2 and status='approved')",
        [id(), me.id, picture, new Date(stamp).toISOString()],
      );
      break;
    }
    case "product": {
      role("vendor");
      const qty = num("stock");
      const date = z.iso.date().parse(f.date);
      requireThat(date >= dayIST(t), "Choose today or later");
      await changed(
        `insert into products(vendor,name,unit,price,stock,initial,fresh_until,listed,picture) select id,$2,$3,$4,$5,$5,$6,$7,$8 from vendors where id=$1 and status='approved'`,
        [
          me.id,
          str("name"),
          str("unit", 30),
          num("price", 100000, 1),
          qty,
          date,
          t,
          image("picture"),
        ],
      );
      break;
    }
    case "restock":
      role("vendor");
      await changed(
        "update products set discount=case when price<>$4 then 0 else discount end,stock=stock+$3,initial=initial+greatest($3,0),price=$4 where id=$1 and vendor=$2 and stock+$3>=0",
        [
          id(),
          me.id,
          num("quantity", 100000, -100000),
          num("price", 100000, 1),
        ],
      );
      break;
    case "cap":
      role("vendor");
      await changed("update vendors set cap=$2 where id=$1", [
        me.id,
        num("cap", 50),
      ]);
      break;
    case "deal": {
      role("vendor");
      const p = (
        await q<{ price: number; stock: number; cap: number }>(
          "select p.price,p.stock,v.cap from products p join vendors v on v.id=p.vendor where p.id=$1 and v.id=$2 and p.fresh_until>=$3::date and v.status='approved' for update",
          [id(), me.id, dayIST(t)],
        )
      ).rows[0];
      const discount = num("discount", 50, 30);
      const guard =
        p &&
        markdown(
          p.price,
          num("cost", 100000, 1),
          num("margin", 99),
          p.cap,
          p.stock,
          0,
        );
      requireThat(
        guard &&
          discount <= guard.max &&
          f.safe === true &&
          p.price === f.price,
        "Check freshness, price, margin and discount cap",
      );
      await changed("update products set discount=$2,deal_day=$3 where id=$1", [
        id(),
        discount,
        dayIST(t),
      ]);
      break;
    }
    case "hold": {
      role("customer");
      const { code } = await reserve(id(), num("qty", 100, 1));
      return "Pickup code " + code + " · save it before leaving.";
    }
    case "checkout": {
      role("customer");
      let payload: unknown;
      try {
        payload = JSON.parse(str("lines", 4096));
      } catch {
        throw new Rejected("Invalid cart");
      }
      const lines = z
        .array(
          z.object({
            id: z.number().int().positive().max(2147483647),
            qty: z.number().int().min(1).max(100),
            price: z.number().int().positive(),
            minutes: z.number().int().min(10).max(30).optional(),
            name: z.string(),
            unit: z.string(),
          }),
        )
        .min(1)
        .max(3)
        .parse(payload);
      requireThat(
        new Set(lines.map((l) => l.id)).size === lines.length,
        "Duplicate item",
      );
      const receipts = [];
      for (const line of lines.sort((a, b) => a.id - b.id))
        receipts.push(await reserve(line.id, line.qty, line));
      if (f.visit === true) {
        const first = receipts[0],
          d = first.plan.metres,
          m = first.plan.eta;
        requireThat(
          groups.size === 1 &&
            d != null &&
            m != null &&
            m < 30 &&
            f.consent === true,
          "Choose one nearby vendor and share a meeting point.",
        );
        const rates = (await q("select * from settings")).rows[0];
        const fee = incentive(
          Number(rates.base),
          Number(rates.per_km),
          Number(rates.per_min),
          d,
          m,
        );
        requireThat(f.fee === fee, "Visit quote changed. Refresh your cart.");
        await q(
          "insert into offers(buyer,vendor,meeting,distance,minutes,amount,pickup) values($1,$2,$3,$4,$5,$6,$7)",
          [me.id, first.vendor, str("meeting"), d, m, fee, first.id],
        );
        await note(
          tx,
          first.vendor,
          "Visit request · review the fee in Requests",
        );
      }
      return JSON.stringify(
        receipts.map(({ id, code, expires }) => ({ id, code, expires })),
      );
    }
    case "correct":
    case "decideCorrection": {
      const propose = action === "correct";
      const h = (
        await q<Hold>(
          "select h.*,p.vendor from holds h join products p on p.id=h.product join vendors v on v.id=p.vendor where h.id=$1 and v.status='approved' and h.state='accepted' and h.expires>$2 for update of h",
          [id(), t],
        )
      ).rows[0];
      requireThat(h, "Accepted, unexpired pickup required");
      const buyer = me.role === "customer" && h.buyer === me.id,
        seller = me.role === "vendor" && h.vendor === me.id;
      if (propose) {
        requireThat(buyer, "Customer only");
        await changed(
          `insert into corrections(pickup,replacement,qty,price,stamp) select $1,id,$4,$5,$6 from products where id=$2 and vendor=$3 and fresh_until>=$7::date on conflict do nothing`,
          [
            id(),
            num("product", 2147483647, 1),
            h.vendor,
            num("qty", 100, 1),
            num("price", 100000, 1),
            t,
            dayIST(t),
          ],
        );
        await note(tx, h.vendor, "Review requested change in Pickups #" + id());
      } else {
        const approve = f.approve === true;
        requireThat(
          seller || (buyer && !approve),
          "Vendor confirmation required",
        );
        const c = (
          await q<{ replacement: number; qty: number; price: number }>(
            "update corrections set state=$3 where id=$1 and pickup=$2 and state='pending' returning replacement,qty,price",
            [
              num("change", 2147483647, 1),
              id(),
              approve ? "approved" : "declined",
            ],
          )
        ).rows[0];
        requireThat(c, "Proposal closed");
        if (approve) {
          await q(
            "select id from products where id in ($1,$2) order by id for update",
            [h.product, c.replacement],
          );
          await q("update products set stock=stock+$2 where id=$1", [
            h.product,
            h.qty,
          ]);
          await changed(
            "update products set stock=stock-$2 where id=$1 and vendor=$3 and stock>=$2 and fresh_until>=$4::date",
            [c.replacement, c.qty, h.vendor, dayIST(t)],
          );
          await changed(
            "update holds set product=$2,qty=$3,price=$4 where id=$1",
            [id(), c.replacement, c.qty, c.price],
          );
          await audit(
            "Pickup #" +
              id() +
              " agreed change " +
              h.product +
              " x" +
              h.qty +
              " @" +
              h.price +
              " to " +
              c.replacement +
              " x" +
              c.qty +
              " @" +
              c.price,
          );
        }
        await note(
          tx,
          seller ? h.buyer : h.vendor,
          "Pickup #" + id() + (approve ? " corrected" : " change dismissed"),
        );
      }
      await event(
        tx,
        id(),
        propose
          ? "change requested"
          : f.approve === true
            ? "change approved"
            : "change declined",
        t,
      );
      break;
    }
    case "accept":
    case "cancel":
    case "reject":
    case "complete": {
      role(action === "cancel" ? "customer" : "vendor");
      if (action === "accept" || action === "complete")
        requireThat(
          (
            await q(
              "select id from vendors where id=$1 and status='approved' for share",
              [me.id],
            )
          ).rows.length,
          "Approved vendor required",
        );
      const group = (
        await q<Hold & { digest: string }>(
          `select h.*,p.vendor from holds h join products p on h.product=p.id
        join holds target on target.id=$1 and target.buyer=h.buyer and target.digest=h.digest
        join products original on original.id=target.product and original.vendor=p.vendor
        order by h.id for update of h`,
          [id()],
        )
      ).rows;
      const h = group[0];
      requireThat(
        h && (action === "cancel" ? h.buyer === me.id : h.vendor === me.id),
        "Permission denied",
      );
      requireThat(
        group.every(
          (row) =>
            ["held", "accepted"].includes(row.state) && Number(row.expires) > t,
        ),
        "Hold is closed or expired",
      );
      if (action === "complete")
        requireThat(
          !(
            await q(
              "select 1 from corrections c join holds h on h.id=c.pickup where h.digest=$1 and h.buyer=$2 and c.state='pending'",
              [h.digest, h.buyer],
            )
          ).rows.length,
          "Resolve changes before handoff",
        );
      const visit = (
        await q("select * from offers where pickup=$1 for update", [h.id])
      ).rows[0];
      if (visit && (action === "accept" || action === "complete"))
        requireThat(
          action === "complete" && visit.state === "arrived",
          "Review the visit in Requests before handoff.",
        );
      if (action === "accept")
        requireThat(h.state === "held", "Already accepted");
      if (action === "complete")
        requireThat(
          group.every((row) => row.state === "accepted") &&
            (await digest(str("code"))) === h.digest,
          "Check acceptance and pickup code",
        );
      const state = {
        accept: "accepted",
        cancel: "cancelled",
        reject: "rejected",
        complete: "completed",
      }[action];
      for (const row of group) {
        if (action === "cancel" || action === "reject")
          await q("update products set stock=stock+$2 where id=$1", [
            row.product,
            row.qty,
          ]);
        await q(
          "update holds set state=$2,finished=$3,sale_area=case when $2='completed' then (select area from vendors where id=$4) end where id=$1",
          [row.id, state, action === "complete" ? t : null, me.id],
        );
        await event(tx, row.id, state, t);
      }
      if (visit)
        await q("update offers set state=$2,meeting='' where pickup=$1", [
          h.id,
          state,
        ]);
      await note(
        tx,
        action === "cancel" ? h.vendor : h.buyer,
        "Pickup #" + h.id + " " + state,
      );
      break;
    }
    case "toggleNeed":
      role("customer");
      await changed("update needs set enabled=$3 where id=$1 and owner=$2", [
        id(),
        me.id,
        z.boolean().parse(f.enabled),
      ]);
      await checkNeeds(tx, t, undefined, me.id);
      break;
    case "need": {
      role("customer");
      requireThat(f.consent === true, "Opt in to location alerts first.");
      const qty = num("qty", 100, 1);
      const days = z
        .string()
        .regex(/^[0-6]{0,7}$/)
        .parse(f.days ?? "");
      const end = days ? z.iso.date().parse(f.end) : dayIST(t);
      requireThat(
        end >= dayIST(t) && end <= dayIST(t + 90 * 86400000),
        "Choose an end date within 90 days",
      );
      const period = z
        .enum(["Any time", "Morning", "Afternoon", "Evening"])
        .parse(f.period ?? "Any time");
      if (f.id)
        await changed(
          "update needs set qty=$3,weekdays=$4,day=$5,period=$6 where owner=$1 and id=$2",
          [me.id, id(), qty, days, end, period],
        );
      else
        await q(
          "insert into needs(owner,name,unit,qty,lat,lng,label,day,plan_area,weekdays,period) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict(owner,name,unit) do update set enabled=true,weekdays=excluded.weekdays,period=excluded.period,plan_area=excluded.plan_area,qty=excluded.qty,lat=excluded.lat,lng=excluded.lng,label=excluded.label,day=excluded.day",
          [
            me.id,
            str("name", 60).toLowerCase(),
            str("unit", 20).toLowerCase(),
            qty,
            coord("lat", 90),
            coord("lng", 180),
            str("label", 50),
            end,
            f.planArea ? str("planArea", 80).toLowerCase() : null,
            days,
            period,
          ],
        );
      await checkNeeds(tx, t, undefined, me.id);
      break;
    }
    case "dropNeed":
      role("customer");
      await changed("delete from needs where id=$1 and owner=$2", [
        id(),
        me.id,
      ]);
      break;
    case "saveWalk": {
      role("customer");
      const points = z
        .array(
          z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
        )
        .min(2)
        .max(100)
        .parse(JSON.parse(str("points", 8000)));
      const metres = points
        .slice(1)
        .map(([lng, lat], i) =>
          routeLength({ lng, lat }, { lng: points[i][0], lat: points[i][1] }),
        );
      requireThat(
        metres.every((m) => m > 0.1) &&
          metres.reduce((a, b) => a + b, 0) <= 20000,
        "Use distinct points within a 20 km walk.",
      );
      const args = [me.id, str("label", 60), JSON.stringify(points)];
      if (f.id)
        await changed(
          "update saved_walks set label=$2,points=$3 where owner=$1 and id=$4",
          [...args, id()],
        );
      else
        await changed(
          "insert into saved_walks(owner,label,points) values($1,$2,$3) on conflict do nothing",
          args,
        );
      break;
    }
    case "deleteWalk":
      role("customer");
      await changed("delete from saved_walks where owner=$1 and id=$2", [
        me.id,
        id(),
      ]);
      break;
    case "readNotes":
      await q("update notes set seen=true where owner=$1 and id<=$2", [
        me.id,
        id(),
      ]);
      break;
    case "favourite":
      role("customer");
      if (f.remove === true)
        await q("delete from favourites where owner=$1 and product=$2", [
          me.id,
          id(),
        ]);
      else
        await changed(
          "insert into favourites select $1,p.id from products p join vendors v on v.id=p.vendor where p.id=$2 and v.online and v.status='approved' on conflict do nothing",
          [me.id, id()],
        );
      break;
    case "participate":
      role("vendor");
      await changed(
        "update vendors set participates=$2 where id=$1 and status='approved'",
        [me.id, z.boolean().parse(f.enabled)],
      );
      break;
    case "unpublish":
      role("customer");
      await q("delete from plans where owner=$1", [me.id]);
      break;
    case "publishList": {
      role("customer");
      requireThat(
        me.email_verified && f.consent === true,
        "Verify your email and opt in first.",
      );
      const starts = num("starts", Number.MAX_SAFE_INTEGER),
        ends = num("ends", Number.MAX_SAFE_INTEGER),
        area = str("area", 80);
      requireThat(
        ends > t &&
          ends > starts &&
          dayIST(starts) === dayIST(ends) &&
          starts <= t + 30 * 86400000,
        "Choose a valid time window within 30 days.",
      );
      requireThat(
        (
          await q(
            "select 1 from vendors where area=$1 and online and status='approved'",
            [area],
          )
        ).rows.length,
        "Choose a listed market locality.",
      );
      await q("select id from users where id=$1 for update", [me.id]);
      requireThat(
        (await q("select 1 from items where owner=$1", [me.id])).rows.length,
        "Add an item first.",
      );
      const args = [
        me.id,
        area,
        Math.round(coord("lat", 90) * 1000) / 1000,
        Math.round(coord("lng", 180) * 1000) / 1000,
        num("radius", 1000, 50),
        starts,
        ends,
      ];
      await q(
        "delete from plans where owner=$1 and (area,lat,lng,radius,starts,ends) is distinct from ($2::text,$3::float8,$4::float8,$5::int,$6::bigint,$7::bigint)",
        args,
      );
      await q(
        "insert into plans(owner,area,lat,lng,radius,starts,ends) values($1,$2,$3,$4,$5,$6,$7) on conflict(owner) do nothing",
        args,
      );
      await matchLists(tx, me, t);
      break;
    }
    case "importList": {
      role("customer");
      const lines = z
        .array(
          z.object({
            name: z.string().trim().min(1).max(60),
            qty: z.number().int().min(1).max(100),
            unit: z.string().trim().min(1).max(20),
          }),
        )
        .min(1)
        .max(30)
        .parse(JSON.parse(str("lines", 6000)));
      for (const l of lines)
        await q(
          "insert into items(owner,name,qty,unit) values($1,$2,$3,$4) on conflict(owner,name) do update set qty=excluded.qty,unit=excluded.unit",
          [me.id, l.name, l.qty, l.unit],
        );
      break;
    }
    case "editItem":
      role("customer");
      await changed(
        "update items set name=$3,qty=$4,unit=$5 where owner=$1 and id=$2",
        [me.id, id(), str("name", 60), num("qty", 100, 1), str("unit", 20)],
      );
      break;
    case "list":
      role("customer");
      await q(
        "insert into items(owner,name,qty,unit) values($1,$2,$3,$4) on conflict do nothing",
        [
          me.id,
          str("name", 80),
          f.qty ? num("qty", 100, 1) : 1,
          f.unit ? str("unit", 20) : "kg",
        ],
      );
      break;
    case "remove":
      await changed("delete from items where id=$1 and owner=$2", [
        id(),
        me.id,
      ]);
      break;
    case "route":
      role("customer");
      await q(
        "insert into routes values($1,$2,$3,$4,$5) on conflict(owner) do update set lat=excluded.lat,lng=excluded.lng,end_lat=excluded.end_lat,end_lng=excluded.end_lng",
        [
          me.id,
          coord("lat", 90),
          coord("lng", 180),
          coord("end_lat", 90),
          coord("end_lng", 180),
        ],
      );
      break;
    case "request": {
      role("customer");
      const v = uuid("vendor"),
        d = num("metres"),
        m = num("minutes", 1440);
      const s = (await q("select * from settings")).rows[0];
      await changed(
        "insert into offers(buyer,vendor,meeting,distance,minutes,amount) select $1,id,$3,$4,$5,$6 from vendors where id=$2 and status='approved' and online",
        [
          me.id,
          v,
          str("meeting"),
          d,
          m,
          incentive(Number(s.base), Number(s.per_km), Number(s.per_min), d, m),
        ],
      );
      await note(tx, v, "New proximity request");
      break;
    }
    case "offer": {
      const link = (await q("select pickup from offers where id=$1", [id()]))
        .rows[0];
      if (link?.pickup) {
        const h = (
          await q(
            "select * from holds where id=$1 and expires>$2 and state in ('held','accepted') for update",
            [link.pickup, t],
          )
        ).rows[0];
        const offer = (
          await q(
            "select o.* from offers o join vendors v on v.id=o.vendor where o.id=$1 and v.status='approved' for update of o",
            [id()],
          )
        ).rows[0];
        requireThat(h && offer, "Visit unavailable");
        const vendor = me.role === "vendor" && offer.vendor === me.id,
          buyer = me.role === "customer" && offer.buyer === me.id;
        const arrival =
          vendor && offer.state === "accepted" && f.state === "arrived";
        requireThat(
          arrival ||
            (vendor && offer.state === "requested") ||
            (buyer && offer.state === "countered"),
          "Offer unavailable",
        );
        if (f.state === "rejected")
          return command(
            tx,
            me,
            vendor ? "reject" : "cancel",
            { id: h.id as number },
            t,
          );
        requireThat(
          arrival ||
            f.state === "accepted" ||
            (vendor && f.state === "countered"),
          "Invalid response",
        );
        const state = arrival ? "arrived" : buyer ? "accepted" : "countered";
        const amount =
          f.state === "countered" ? num("amount", 10000) : offer.amount;
        if (buyer) {
          requireThat(f.fee === amount, "Confirm the displayed fee");
          await q(
            "update holds set state='accepted' where buyer=$1 and digest=$2",
            [me.id, h.digest],
          );
        }
        await q("update offers set state=$2,amount=$3 where id=$1", [
          id(),
          state,
          amount,
        ]);
        await note(
          tx,
          String(vendor ? offer.buyer : offer.vendor),
          "Visit #" + id() + " · " + state + " · ₹" + amount,
        );
        break;
      }
      const o = (await q("select * from offers where id=$1 for update", [id()]))
        .rows[0];
      requireThat(
        o &&
          ((o.vendor === me.id && o.state === "requested") ||
            (o.buyer === me.id && o.state === "countered")),
        "Offer unavailable",
      );
      const state = z
        .enum(["accepted", "rejected", "countered"])
        .parse(f.state);
      requireThat(
        state !== "countered" || me.id === o.vendor,
        "Permission denied",
      );
      await q("update offers set amount=$2,state=$3 where id=$1", [
        id(),
        state === "countered" ? num("amount") : o.amount,
        state,
      ]);
      await note(
        tx,
        String(me.id === o.vendor ? o.buyer : o.vendor),
        "Offer #" + id() + " " + state,
      );
      break;
    }
    case "rate": {
      role("customer");
      const answer = (key: string) =>
        z.enum(["Yes", "No", "Unsure"]).parse(f[key] ?? "Unsure");
      await changed(
        `insert into reviews(hold_id,stars,behaviour,matched,quality,comments)
      select min(g.id),$3,$4,$5,$6,$7 from holds h join holds g on g.digest=h.digest and g.buyer=h.buyer
      where h.id=$1 and h.buyer=$2 and h.state='completed' having count(*)>0 on conflict do nothing`,
        [
          id(),
          me.id,
          num("stars", 5, 1),
          answer("behaviour"),
          answer("matched"),
          answer("quality"),
          z
            .string()
            .max(500)
            .parse(f.comments ?? ""),
        ],
      );
      break;
    }
    case "report":
    case "complaint": {
      const seller = action === "report";
      role(seller ? "vendor" : "customer");
      const reason = seller
        ? z
            .enum(["Rudeness", "Price refusal", "No-show", "Suspected fraud"])
            .parse(f.reason) + " · "
        : "";
      await changed(
        `insert into cases(pickup,buyer,vendor,kind,detail,evidence)
      select (select min(g.id) from holds g where g.buyer=h.buyer and g.digest=h.digest),h.buyer,p.vendor,$3,$4,$5 from holds h join products p on p.id=h.product
      where h.id=$1 and ${seller ? "p.vendor" : "h.buyer"}=$2 on conflict do nothing`,
        [
          id(),
          me.id,
          seller ? "customer report" : "complaint",
          reason + str("detail", 1400),
          image("evidence"),
        ],
      );
      break;
    }
    case "appeal":
      role("vendor");
      await changed(
        "insert into cases(vendor,kind,detail) select id,'appeal',$2 from vendors where id=$1 and status in ('rejected','suspended')",
        [me.id, str("detail", 1500)],
      );
      break;
    case "respond":
      await changed(
        "update cases set response=$3 where id=$1 and ((kind='customer report' and buyer=$2) or (kind!='customer report' and vendor=$2)) and decision='' and response=''",
        [id(), me.id, str("detail", 1500)],
      );
      break;
    case "resolve":
      role("admin");
      await changed(
        "update cases set decision=$2 where id=$1 and decision=''",
        [id(), str("detail")],
      );
      await audit("Reviewed case #" + id() + " · " + str("detail"));
      break;
    default:
      throw new Rejected("Unknown action");
  }
  if (["list", "editItem", "remove", "importList"].includes(action))
    await q("delete from plans where owner=$1", [me.id]);
  if (["online", "product", "restock", "participate"].includes(action))
    await matchLists(tx, me, t);
  if (["online", "product", "restock"].includes(action))
    await checkNeeds(tx, t, me.id);
  return "Saved";
}
