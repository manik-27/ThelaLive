import type { Product } from "./model";
import type { Signal } from "./plan";
const normalize = (s: string) =>
  s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
export function measure(input: string): [string, number] {
  const u = normalize(input);
  const pack = u.match(/^(\d+(?:\.\d+)?)\s*(kg|g|gm|grams?)$/);
  if (pack && Number(pack[1]) > 0)
    return ["kg", Number(pack[1]) * (pack[2] === "kg" ? 1000 : 1)];
  if (/^(kg|kgs|kilograms?|kilos?|किलो|ಕೆಜಿ|ಕಿಲೋ|கிலோ)$/.test(u))
    return ["kg", 1000];
  if (/^(g|grams?|gm|gms|ग्राम|ಗ್ರಾಂ|கிராம்)$/.test(u)) return ["kg", 1];
  if (/^(pieces?|pcs?|each)$/.test(u)) return ["piece", 1];
  if (/^(bunch|bunches|गुच्छा|ಕಟ್ಟು|கட்டு)$/.test(u)) return ["bunch", 1];
  return [u, 1];
}
export function equivalent(
  a: { name: string; unit: string },
  b: { name: string; unit: string },
  qty: number,
) {
  const [kind, size] = measure(a.unit),
    [other, pack] = measure(b.unit);
  if (normalize(a.name) !== normalize(b.name) || kind !== other) return 0;
  const n = (qty * size) / pack;
  return Number.isInteger(qty) &&
    qty > 0 &&
    qty <= 100000 &&
    Number.isInteger(n) &&
    n <= 100
    ? n
    : 0;
}
export function rankStops(
  signals: (Signal & { period: string })[],
  goods: Product[],
  today: string,
) {
  return signals
    .flatMap((s) => {
      const stock = goods
        .filter(
          (p) =>
            normalize(p.name) === s.name &&
            normalize(p.unit) === s.unit &&
            p.fresh_until >= today,
        )
        .reduce((n, p) => n + p.stock, 0);
      return stock
        ? [{ ...s, stock, coverage: Math.min(stock / s.qty, 1) }]
        : [];
    })
    .sort((a, b) => b.coverage - a.coverage || a.area.localeCompare(b.area));
}
export function draft(input: string) {
  const words = [
    "zero शून्य ಸೊನ್ನೆ பூஜ்ஜியம்",
    "one एक ಒಂದು ஒன்று",
    "two दो ಎರಡು இரண்டு",
    "three तीन ಮೂರು மூன்று",
    "four चार ನಾಲ್ಕು நான்கு",
    "five पांच पाँच ಐದು ஐந்து",
    "six छह ಆರು ஆறு",
    "seven सात ಏಳು ஏழு",
    "eight आठ ಎಂಟು எட்டு",
    "nine नौ ಒಂಬತ್ತು ஒன்பது",
    "ten दस ಹತ್ತು பத்து",
  ];
  const text = normalize(input)
    .replace(/[०-९೦-೯௦-௯]/g, (s) => String((s.charCodeAt(0) % 16) - 6))
    .replace(/[,₹]/g, " ")
    .split(/\s+/)
    .map((w) => {
      const i = words.findIndex((line) => line.split(" ").includes(w));
      return i < 0 ? w : String(i);
    })
    .join(" ");
  const m = text.match(
    /^(.+?)\s+(\d+)\s*([^\s\d]+)\s+(?:(?:at|price|rupees|रुपये|ಬೆಲೆ|ರೂಪಾಯಿ|விலை|ரூபாய்)\s+)?(\d+)(?:\s+(?:rupees|रुपये|ರೂಪಾಯಿ|ரூபாய்))?$/u,
  );
  if (!m) return { name: input };
  const [kind, factor] = measure(m[3]);
  return {
    name: m[1],
    qty: +m[2],
    unit: kind === "kg" && factor === 1 ? "g" : kind,
    price: +m[4],
  };
}
