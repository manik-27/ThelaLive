import { z } from "zod";
import type { Transaction } from "@electric-sql/pglite";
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
import { sunset, dayIST, incentive } from "./rules";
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
  const q = async <T>(sql: string, args: unknown[] = []) =>
    (await tx.query<T>(sql, args)).rows;
  const sellers = await q<Vendor>(
    `select v.*,u.name,(select avg(stars)::float8 from reviews r join holds h on h.id=r.hold_id join products p on p.id=h.product where p.vendor=v.id) rating from vendors v join users u on u.id=v.id where (v.status='approved' and v.online and not u.disabled) or v.id=$1 or $2 order by u.name`,
    [me.id, all],
  );
  const products = await q<Product>(
    `select p.*,to_char(p.fresh_until,'YYYY-MM-DD') as fresh_until,case when p.vendor=$1 and count(distinct i.owner)>=3 then count(distinct i.owner)::int end demand from products p join vendors v on v.id=p.vendor join users u on u.id=v.id left join items i on lower(i.name)=lower(p.name) where (v.online and v.status='approved' and not u.disabled) or p.vendor=$1 or $2 group by p.id order by p.name`,
    [me.id, all],
  );
  return {
    me,
    now,
    addresses: await q(
      "select id,label,address from addresses where owner=$1 order by id",
      [me.id],
    ),
    vendors: sellers,
    products,
    holds: await q<Hold>(
      "select h.id,h.buyer,h.product,h.qty,h.price,h.state,h.expires,h.finished,p.vendor,p.name from holds h join products p on p.id=h.product where h.buyer=$1 or p.vendor=$1 or $2 order by h.id desc",
      [me.id, all],
    ),
    items: await q("select id,name from items where owner=$1 order by id", [
      me.id,
    ]),
    notes: await q(
      "select id,message from notes where owner=$1 order by id desc limit 50",
      [me.id],
    ),
    cases: await q<Case>(
      "select id,vendor,kind,detail,case when buyer=$1 or $2 then evidence else '' end evidence,response,decision from cases where buyer=$1 or vendor=$1 or $2 order by id desc",
      [me.id, all],
    ),
    offers: await q<Offer>(
      "select id,vendor,meeting,distance,minutes,amount,state from offers where buyer=$1 or vendor=$1 or $2 order by id desc",
      [me.id, all],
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
        "update products set stock=stock+$3,initial=initial+greatest($3,0),price=$4 where id=$1 and vendor=$2 and stock+$3>=0",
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
    case "deal":
      role("vendor");
      await changed(
        "update products p set discount=$3,deal_day=$4 from vendors v where p.id=$1 and p.vendor=$2 and p.vendor=v.id and v.cap >= $3 and v.status='approved'",
        [id(), me.id, num("discount", 50, 30), dayIST(t)],
      );
      break;
    case "hold": {
      role("customer");
      const qty = num("qty", 100, 1);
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
          `update products p set stock=stock-$2 from vendors v join users u on u.id=v.id where p.id=$1 and stock>=$2 and p.vendor=v.id and v.online and not u.disabled and v.status='approved' and p.fresh_until >= $3::date returning p.price,p.vendor,p.discount,p.deal_day,v.cap`,
          [id(), qty, dayIST(t)],
        )
      ).rows[0];
      requireThat(p, "Stock or vendor unavailable");
      const code = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
      const price =
        sunset(t) &&
        p.deal_day === dayIST(t) &&
        Number(p.discount) <= Number(p.cap)
          ? Math.round((Number(p.price) * (100 - Number(p.discount))) / 100)
          : p.price;
      const h = (
        await q(
          "insert into holds(buyer,product,qty,price,state,expires,digest) values($1,$2,$3,$4,'held',$5,$6) returning id",
          [me.id, id(), qty, price, t + 900000, await digest(code)],
        )
      ).rows[0];
      await event(tx, Number(h.id), "held", t);
      await note(tx, String(p.vendor), "New hold #" + h.id);
      return "Pickup code " + code + " · save it before leaving.";
    }
    case "accept":
    case "cancel":
    case "reject":
    case "complete": {
      const h = (
        await q(
          "select h.*,p.vendor from holds h join products p on h.product=p.id where h.id=$1 for update",
          [id()],
        )
      ).rows[0];
      requireThat(
        h && (action === "cancel" ? h.buyer === me.id : h.vendor === me.id),
        "Permission denied",
      );
      if (action === "complete" && h.state === "completed")
        return "Pickup already completed";
      requireThat(
        ["held", "accepted"].includes(String(h.state)),
        "Hold is closed",
      );
      const state = {
        accept: "accepted",
        cancel: "cancelled",
        reject: "rejected",
        complete: "completed",
      }[action];
      if (action === "complete") {
        requireThat(
          h.state === "accepted" && (await digest(str("code"))) === h.digest,
          "Check acceptance and pickup code",
        );
      }
      if (action === "reject" || action === "cancel")
        await q("update products set stock=stock+$2 where id=$1", [
          h.product,
          h.qty,
        ]);
      await q("update holds set state=$2,finished=$3 where id=$1", [
        id(),
        state,
        action === "complete" ? t : null,
      ]);
      await event(tx, id(), state, t);
      await note(
        tx,
        String(action === "cancel" ? h.vendor : h.buyer),
        "Hold #" + id() + " " + state,
      );
      break;
    }
    case "list":
      role("customer");
      await q(
        "insert into items(owner,name) values($1,$2) on conflict do nothing",
        [me.id, str("name", 80)],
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
    case "rate":
      role("customer");
      await changed(
        "insert into reviews select id,$3 from holds where id=$1 and buyer=$2 and state='completed' on conflict do nothing",
        [id(), me.id, num("stars", 5, 1)],
      );
      break;
    case "complaint":
      role("customer");
      await changed(
        "insert into cases(buyer,vendor,kind,detail,evidence) select $2,p.vendor,'complaint',$3,$4 from holds h join products p on p.id=h.product where h.id=$1 and h.buyer=$2",
        [id(), me.id, str("detail", 1500), image("evidence")],
      );
      break;
    case "appeal":
      role("vendor");
      await changed(
        "insert into cases(vendor,kind,detail) select id,'appeal',$2 from vendors where id=$1 and status in ('rejected','suspended')",
        [me.id, str("detail", 1500)],
      );
      break;
    case "respond":
      role("vendor");
      await changed(
        "update cases set response=$3 where id=$1 and vendor=$2 and decision=''",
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
  return "Saved";
}
