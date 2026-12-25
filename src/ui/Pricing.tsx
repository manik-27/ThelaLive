import { useState } from "react";
import type { Product } from "../market/model";
import { suggestPrice } from "../market/rules";
export default function Pricing({ p, now }: { p: Product; now: number }) {
  const [ref, setRef] = useState(""),
    [source, setSource] = useState(""),
    [season, setSeason] = useState("unknown");
  const quote =
    source.trim() &&
    suggestPrice(
      Number(ref),
      p.stock,
      p.initial,
      p.demand || 0,
      Date.parse(p.fresh_until + "T23:59:59+05:30") - now,
      season === "peak",
    );
  return (
    <details>
      <summary>Price suggestion</summary>
      <p>Enter an observed market price for the same unit and its source.</p>
      <label>
        Reference ₹ / {p.unit}
        <input
          type="number"
          min="1"
          value={ref}
          onChange={(e) => setRef(e.target.value)}
        />
      </label>
      <label>
        Source and observation date
        <input value={source} onChange={(e) => setSource(e.target.value)} />
      </label>
      <label>
        Local season
        <select value={season} onChange={(e) => setSeason(e.target.value)}>
          <option value="unknown">Unknown</option>
          <option value="peak">Peak supply season</option>
        </select>
      </label>
      {quote ? (
        <p>
          Suggested ₹{quote.price} / {p.unit} based on {source}.{" "}
          {quote.reasons.join(". ")}. Apply by editing the price above.
        </p>
      ) : (
        <p>Awaiting a market reference. Your listed price is ₹{p.price}.</p>
      )}
    </details>
  );
}
