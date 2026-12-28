import { dayMs, type Sale } from "../src/market/plan";
// Deliberately synthetic. Never imported by the hosted app or inserted into Postgres.
export function examples(now: number): Sale[] {
  return [1, 2].flatMap((product) =>
    Array.from({ length: 35 }, (_, i) => ({
      product,
      area: "Pattanagere",
      stamp: now - (35 - i) * dayMs - (i % 2 ? 0 : 10 * 3600000),
      qty: (product === 1 ? 8 : 4) + (i % 7) + (i % 3) - 1,
    })),
  );
}
