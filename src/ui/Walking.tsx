import { Basket } from "./Insights";
import type { Snapshot, Product } from "../market/model";
import { basketMatches, type Point } from "../market/rules";
import { field, type Actions } from "./fields";
export default function Walking({
  data,
  frm,
  btn,
  pos,
  location,
  t,
  price,
}: { data: Snapshot } & Actions & {
    pos?: Point;
    location: () => void;
    t: (s: string) => string;
    price: (p: Product) => number;
  }) {
  return (
    <>
      <h2>{t("Shopping list")}</h2>
      <p>
        Saved for later. No stock held. Choose a vendor in Market to reserve.
      </p>
      {frm("list", "Add item", [field("name", "Name")])}
      {data.items.map((i) => (
        <p key={i.id}>
          {i.name} {btn("remove", "Remove", { id: i.id })}
        </p>
      ))}
      <details>
        <summary>Save walking segment</summary>
        <button onClick={() => location()}>Use current start</button>
        {frm("route", "Save", [
          field("lat", "Start latitude", pos?.lat ?? data.route?.lat),
          field("lng", "Start longitude", pos?.lng ?? data.route?.lng),
          field("end_lat", "End latitude", data.route?.end_lat),
          field("end_lng", "End longitude", data.route?.end_lng),
        ])}
      </details>
      <h2>Basket Agent</h2>
      <Basket data={data} price={price} />
      <p>
        Available shopping-list matches in the next 200 m, within 80 m either
        side. Ranked by zero detour, price and distance.
      </p>
      {!data.route && <p>Save a segment to see matches.</p>}
      {data.route &&
        basketMatches(data, price).map(({ p, v, walk }) => (
          <article key={p.id}>
            <b>
              {p.name} · {v.name}
            </b>
            <p>
              ₹{price(p)}/{p.unit} · {walk.ahead.toFixed(0)} m ahead ·{" "}
              {walk.detour.toFixed(0)} m detour · {Math.ceil(walk.minutes)} min
            </p>
            {btn("hold", "Reserve for 10 minutes", { id: p.id, qty: 1 })}
          </article>
        ))}
      {data.route && !basketMatches(data, price).length && (
        <p>No alternative stock matches your route and list.</p>
      )}
    </>
  );
}
