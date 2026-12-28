export type Point = { lat: number; lng: number };
export const minutesIST = (t: number) => Math.floor((t / 60000 + 330) % 1440);
export const dayIST = (t: number) =>
  new Date(t + 330 * 60000).toISOString().slice(0, 10);
export const sunset = (t: number) =>
  minutesIST(t) >= 1170 && minutesIST(t) < 1290;
export const impact = (pickups: number) => ({
  grams: pickups * 35,
  kgCO2: pickups * 0.6 * 4 * 0.045,
});
export const incentive = (
  base: number,
  kmRate: number,
  minRate: number,
  metres: number,
  minutes: number,
) => Math.round(base + (kmRate * metres) / 1000 + minRate * minutes);
function offset(a: Point, b: Point) {
  return {
    x: (b.lng - a.lng) * 111320 * Math.cos(((a.lat + b.lat) * Math.PI) / 360),
    y: (b.lat - a.lat) * 111320,
  };
}
export function distance(a: Point, b: Point) {
  const { x, y } = offset(a, b);
  return Math.hypot(x, y);
}
// Local tangent plane for a short, straight user-defined walking segment.
export function corridor(start: Point, end: Point, vendor: Point) {
  const route = offset(start, end),
    pos = offset(start, vendor),
    len = Math.hypot(route.x, route.y);
  if (len < 1) return null;
  const ahead = (pos.x * route.x + pos.y * route.y) / len;
  if (ahead < 0 || ahead > Math.min(200, len)) return null;
  const off = Math.abs(pos.x * route.y - pos.y * route.x) / len;
  if (off > 80) return null;
  const detour = off <= 30 ? 0 : 2 * off;
  return { ahead, detour, minutes: (ahead + detour) / 80 };
}
export function surplus(
  now: number,
  stock: number,
  initial: number,
  listed: number,
  expiry: number,
  cap: number,
  demand: number,
) {
  if (minutesIST(now) < 1050 || stock <= 0) return null;
  const used = Math.max(
    0,
    Math.min(1, (now - listed) / Math.max(1, expiry - listed)),
  );
  return {
    risk: stock * used,
    warning: minutesIST(now) >= 1080 && stock > initial / 2,
    discount: cap < 30 ? null : Math.min(cap, 50, 30 + Math.round(20 * used)),
    demand: demand >= 3 ? demand : null,
  };
}
export function suggestPrice(
  reference: number,
  stock: number,
  initial: number,
  demand: number,
  remainingMs: number,
  peak: boolean,
) {
  if (!Number.isFinite(reference) || reference <= 0 || reference > 100000)
    return null;
  const adjustments: [boolean, number, string][] = [
    [remainingMs <= 86400000, -10, "Freshness window under one day −10%"],
    [stock > initial / 2, -5, "Over half the lot remains −5%"],
    [demand >= 3, 3, "At least three shopping lists +3%"],
    [peak, -5, "Vendor reports peak supply −5%"],
  ];
  const applied = adjustments.filter(([yes]) => yes);
  return {
    price: Math.max(
      1,
      Math.round(
        (reference * (100 + applied.reduce((s, a) => s + a[1], 0))) / 100,
      ),
    ),
    reasons: applied.length
      ? applied.map((a) => a[2])
      : ["Reference price unchanged"],
  };
}
export function basketMatches(
  data: import("./model").Snapshot,
  price: (p: import("./model").Product) => number,
) {
  const r = data.route;
  if (!r) return [];
  const wanted = new Set(data.items.map((i) => i.name.toLowerCase()));
  for (const h of data.holds)
    if (["held", "accepted"].includes(h.state))
      wanted.add(h.name.toLowerCase());
  return data.products
    .flatMap((p) => {
      const v = data.vendors.find((v) => v.id === p.vendor);
      if (
        !p.stock ||
        p.fresh_until < dayIST(data.now) ||
        !v?.online ||
        v.lat == null ||
        v.lng == null ||
        !wanted.has(p.name.toLowerCase())
      )
        return [];
      if (
        data.holds.some(
          (h) => h.product === p.id && ["held", "accepted"].includes(h.state),
        )
      )
        return [];
      const walk = corridor(
        r,
        { lat: r.end_lat, lng: r.end_lng },
        { lat: v.lat, lng: v.lng },
      );
      return walk ? [{ p, v, walk }] : [];
    })
    .sort(
      (a, b) =>
        Number(a.walk.detour > 0) - Number(b.walk.detour > 0) ||
        price(a.p) - price(b.p) ||
        a.walk.ahead - b.walk.ahead,
    );
}

// Coarse straight-line estimate, not a routing service.
export function pickupWindow(start?: Point, stop?: Point) {
  if (!start || !stop) return { minutes: 10 };
  const metres = Math.round(distance(start, stop));
  const eta = Math.max(1, Math.ceil(metres / 70));
  return { metres, eta, minutes: Math.min(30, Math.max(10, eta + 3)) };
}
export function sharedPoint(
  v: {
    lat: number | null;
    lng: number | null;
    ping: number | null;
    kind: string;
  },
  now: number,
) {
  if (
    v.lat == null ||
    v.lng == null ||
    (v.kind === "cart" && (!v.ping || now - Number(v.ping) > 120000))
  )
    return;
  return { lat: v.lat, lng: v.lng };
}
