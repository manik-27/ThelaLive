import type { Snapshot } from "../market/model";
import Voice from "./Voice";
import Pricing from "./Pricing";
import { useState } from "react";
import { dayIST, surplus } from "../market/rules";
import { number, field, select, upload, type Actions } from "./fields";
export default function Inventory({
  data,
  frm,
  locale,
  t,
  online,
  offline,
}: { data: Snapshot } & Pick<Actions, "frm"> & {
    locale: number;
    t: (s: string) => string;
    online: () => void;
    offline: () => void;
  }) {
  const [dictated, setDictated] = useState("");
  const me = data.me,
    own = data.vendors.find((v) => v.id === me.id),
    pickups = data.holds.filter((h) => h.state === "completed");
  return (
    <>
      <p>Verification · {own?.status || "Application needed"}</p>
      {(!own || own.status === "rejected" || own.status === "pending") &&
        frm("verify", "Apply for verification", [
          field("area", "Operating area"),
          select("category", "Category", [
            "Vegetables",
            "Fruit",
            "Flowers",
            "Coconuts",
            "Groceries",
            "Other",
          ]),
          select("kind", "Business type", ["cart", "shop"]),
        ])}
      {own?.status === "approved" && (
        <>
          <div className="controls">
            <button onClick={online}>{t("Share location")}</button>
            <button onClick={offline}>{t("Go offline")}</button>
            <span>
              {own.online ? "Online" : "Offline"} · Keep the browser open while
              sharing.
            </span>
          </div>
          <details open>
            <summary>{t("Add product")}</summary>
            <Voice locale={locale} onName={setDictated} />
            <div key={dictated}>
              {frm("product", "Add product", [
                field("name", "Name", dictated),
                field("unit", "Unit", "kg"),
                number("price", "Price"),
                number("stock", "Quantity"),
                field("date", "Fresh until", dayIST(data.now), "date"),
                upload("picture", "Product photo"),
              ])}
            </div>
          </details>
          <details>
            <summary>Sunset discount limit</summary>
            {frm("cap", "Save", [number("cap", "Maximum %", own.cap)])}
          </details>
          {data.products
            .filter((p) => p.vendor === me.id)
            .map((p) => {
              const risk = surplus(
                data.now,
                p.stock,
                p.initial,
                Number(p.listed),
                Date.parse(
                  String(p.fresh_until).slice(0, 10) + "T23:59:59+05:30",
                ),
                own.cap,
                p.demand || 0,
              );
              return (
                <article key={p.id}>
                  <h3>
                    {p.name} · {p.stock} {p.unit} · ₹{p.price}
                  </h3>
                  {frm(
                    "restock",
                    "Update stock",
                    [
                      field("quantity", "Stock adjustment (+/−)", 0, "number"),
                      number("price", "Price", p.price),
                    ],
                    { id: p.id },
                  )}
                  <Pricing p={p} now={data.now} />
                  {risk && (
                    <p>
                      Zero-Waste Agent ·{" "}
                      {risk.warning ? "Surplus warning. " : ""}Shelf-life
                      weighted stock {risk.risk.toFixed(1)} {p.unit}.{" "}
                      {risk.demand && risk.demand + " shoppers list this item."}
                    </p>
                  )}
                  {own.cap >= 30 &&
                    frm(
                      "deal",
                      "Publish",
                      [
                        number(
                          "discount",
                          "Sunset discount %",
                          risk?.discount ?? 30,
                        ),
                      ],
                      { id: p.id },
                    )}
                </article>
              );
            })}
          <h2>Today’s sales</h2>
          <p>
            ₹
            {pickups
              .filter((h) => dayIST(Number(h.finished)) === dayIST(data.now))
              .reduce((s, h) => s + h.price * h.qty, 0)}{" "}
            from completed pickups · direct payment.
          </p>
        </>
      )}
    </>
  );
}
