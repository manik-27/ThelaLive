import type { Query } from "./sql";
import { dayIST, sunset } from "./rules";
export type Listing = {
  id: number;
  name: string;
  unit: string;
  price: number;
  stock: number;
  discount: number;
  stall: string;
  area: string;
  category: string;
  lat: number | null;
  lng: number | null;
  state: string;
  picture?: string;
  key?: string;
  ping?: number;
  fresh?: string;
};
export async function catalog(db: Query, now: number) {
  return (
    await db.query<Listing>(
      `select min(p.id) over(partition by p.vendor)::text as key,v.ping::float8 ping,to_char(p.fresh_until,'YYYY-MM-DD') fresh,p.id,p.name,p.price,p.unit,p.stock,
case when $1 and p.deal_day=$2 and p.discount between 1 and v.cap then p.discount else 0 end discount,
u.name stall,v.area,v.category,round(v.lat::numeric,3)::float8 lat,round(v.lng::numeric,3)::float8 lng,
case when v.kind='shop' then 'Shop' when v.ping<$3 then 'Last known' else 'Cart' end state
from products p join vendors v on v.id=p.vendor join users u on u.id=v.id
where v.online and v.status='approved' and u.role='vendor' and not u.disabled and p.stock>0 and p.fresh_until>=$2::date
and (v.kind='shop' or v.ping>=$4) order by p.id desc limit 200`,
      [sunset(now), dayIST(now), now - 120000, now - 1800000],
    )
  ).rows;
}
