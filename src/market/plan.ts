import { dayIST, minutesIST } from "./rules";
export type Sale = {
  product: number;
  area: string;
  stamp: number;
  qty: number;
};
export type Signal = { name: string; unit: string; area: string; qty: number };
export const dayMs = 86400000;
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// Evaluate on completed days only. Zero-sales days count from the first recorded sale.
export function estimate(
  sales: Sale[],
  now: number,
  target: string,
  stock: number,
) {
  const today = dayIST(now),
    start = Date.parse(today + "T00:00:00+05:30");
  const offset = (Date.parse(target) - Date.parse(today)) / dayMs;
  const days = new Map<string, number>();
  let sold = 0,
    morning = 0,
    evening = 0;
  for (const s of sales) {
    const d = dayIST(s.stamp);
    if (d === today) {
      sold += s.qty;
      continue;
    }
    if (s.stamp >= start || s.stamp < start - 42 * dayMs) continue;
    days.set(d, (days.get(d) || 0) + s.qty);
    if (minutesIST(s.stamp) < 720) morning += s.qty;
    else evening += s.qty;
  }
  const series = Array.from(
    { length: 42 },
    (_, i) => days.get(dayIST(start + (i - 42) * dayMs)) ?? 0,
  );
  const values = series.slice(series.findIndex((x) => x > 0));
  const summary = { sold, morning, evening, days: days.size };
  if (
    days.size < 7 ||
    values.length < 21 ||
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset > 6
  )
    return summary;
  // Same weekday across the last three weeks versus the previous week's value.
  const weekday = (i: number) => [7, 14, 21].map((n) => values[i - n]);
  const errors: number[] = [],
    baseline: number[] = [];
  for (let i = 14; i < values.length; i++) {
    const prev = weekday(i).filter(Number.isFinite);
    errors.push(Math.abs(values[i] - avg(prev)));
    baseline.push(Math.abs(values[i] - prev[0]));
  }
  const recent = weekday(values.length + offset),
    mae = avg(errors),
    naive = avg(baseline);
  const centre = mae <= naive ? avg(recent) : recent[0];
  const error = Math.min(mae, naive);
  const low = Math.max(0, Math.floor(centre - error)),
    high = Math.ceil(centre + error);
  const remaining = Math.max(0, Math.round(centre) - (offset === 0 ? sold : 0));
  return {
    ...summary,
    forecast: {
      low,
      high,
      mae,
      naive,
      n: errors.length,
      remaining,
      bring: Math.max(0, remaining - stock),
      method: mae <= naive ? "Weekday average" : "Last week",
      recent,
    },
  };
}
export function markdown(
  price: number,
  cost: number,
  margin: number,
  cap: number,
  stock: number,
  sold: number,
) {
  if (!(price > 0 && cost > 0 && margin >= 0 && margin < 100 && stock > 0))
    return null;
  const floor = Math.ceil(cost / (1 - margin / 100));
  const max = Math.min(cap, 50, Math.floor((100 * (price - floor)) / price));
  return max < 30
    ? null
    : { floor, max, suggested: Math.min(max, stock > sold ? 40 : 30) };
}
