"use client";
import { useEffect, useRef, useState } from "react";
import type { Repository, Snapshot, Fields } from "../market/model";
import { impact, sunset, dayIST } from "../market/rules";
import { languages, translate } from "./i18n";
import Form, { type Field } from "./Form";
import { useLocale } from "./locale";
import Push from "./Push";
import { field, number, select, upload } from "./fields";

import Market from "./Market";
import Walking from "./Walking";
import { Insights, Pickup } from "./Insights";
import Inventory from "./Inventory";
type Props = {
  repo: Repository;
  demo?: boolean;
  intent?: string;
  security?: (email: string, verified: boolean) => React.ReactNode;
  tools?: React.ReactNode;
  exit?: () => void;
};
export default function Workspace({
  repo,
  demo,
  intent,
  tools,
  exit,
  security,
}: Props) {
  const [data, setData] = useState<Snapshot>(),
    [tab, setTab] = useState(""),
    [msg, setMsg] = useState(""),
    [issue, setIssue] = useState(""),
    [busy, setBusy] = useState(false),
    [locale, language] = useLocale(),
    [pos, locate] = useState<{ lat: number; lng: number }>();
  useEffect(() => {
    document.documentElement.lang = ["en", "hi", "kn", "ta"][locale];
  }, [locale]);

  const watch = useRef<number | undefined>(undefined),
    inFlight = useRef(false);
  const t = (key: string) => translate(key, locale);
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const s = await repo.read();
        if (active) {
          setData(s);
          setIssue("");
        }
      } catch (e) {
        if (active) {
          setIssue((e as Error).message);
          setData(undefined);
        }
      }
    }
    refresh();
    const timer = setInterval(refresh, 10000);
    return () => {
      active = false;
      clearInterval(timer);
      if (watch.current !== undefined)
        navigator.geolocation.clearWatch(watch.current);
    };
  }, [repo]);
  async function act(action: string, fields: Fields = {}) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const message = await repo.act(action, fields);
      setMsg(message);
      setData(await repo.read());
      setIssue("");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }
  const frm = (
    action: string,
    label: string,
    fields: Field[] = [],
    extra: Fields = {},
  ) => (
    <Form
      t={t}
      fields={fields}
      label={label}
      submit={(v) => act(action, { ...v, ...extra })}
    />
  );
  const btn = (action: string, label: string, f: Fields = {}) => (
    <button onClick={() => act(action, f)}>{t(label)}</button>
  );
  const location = (share = false) => {
    if (!navigator.geolocation) {
      setMsg("Location unavailable");
      return;
    }
    const got = (p: GeolocationPosition) => {
      const point = { lat: p.coords.latitude, lng: p.coords.longitude };
      locate(point);
      if (share) void act("online", point);
    };
    const fail = (e: GeolocationPositionError) => setMsg(e.message);
    if (share) {
      if (watch.current !== undefined)
        navigator.geolocation.clearWatch(watch.current);
      watch.current = navigator.geolocation.watchPosition(got, fail, {
        maximumAge: 30000,
      });
    } else navigator.geolocation.getCurrentPosition(got, fail);
  };
  const tabs =
    data?.me.role === "admin"
      ? ["Desk", "Analytics", "Cases", "Pickups", "Requests", "Profile"]
      : data?.me.role === "vendor"
        ? [
            "Inventory",
            "Analytics",
            "Pickups",
            "Requests",
            "Cases",
            "Profile",
            "Notifications",
          ]
        : [
            "Market",
            "Walking",
            "Pickups",
            "Requests",
            "Cases",
            "Profile",
            "Notifications",
          ];
  const current = tabs.includes(tab) ? tab : tabs[0],
    me = data?.me,
    own = data?.vendors.find((v) => v.id === me?.id);
  const pickups = data?.holds.filter((h) => h.state === "completed") || [],
    est = impact(pickups.length);
  const price = (p: Snapshot["products"][number]) =>
    data &&
    sunset(data.now) &&
    dayIST(data.now) === p.deal_day &&
    p.discount <= (data.vendors.find((v) => v.id === p.vendor)?.cap ?? 0)
      ? Math.round((p.price * (100 - p.discount)) / 100)
      : p.price;
  return (
    <>
      <header>
        <strong>ThelaLive</strong>
        <small>{demo ? "DEMO · FICTIONAL MARKET" : "LIVE MARKET"}</small>
        {tools}
        <label className="switch">
          Language
          <select value={locale} onChange={(e) => language(+e.target.value)}>
            {languages.map((l, i) => (
              <option key={l} value={i}>
                {l}
              </option>
            ))}
          </select>
        </label>
        {exit && <button onClick={exit}>Sign out</button>}
      </header>
      <main>
        {issue && (
          <p className="notice" role="alert">
            {issue} · Retrying in 10 seconds.
          </p>
        )}
        {!data && !issue && <p role="status">Opening market…</p>}
        {data && me && (
          <>
            <p className="market-label">
              {me.role} / {me.name}
            </p>
            <h1>{t(current)}</h1>
            <nav
              aria-label="Workspace"
              className={me.role === "customer" ? "customerNav" : undefined}
            >
              {tabs.map((s) => (
                <button
                  key={s}
                  className={s === current ? "active" : ""}
                  onClick={() => {
                    window.scrollTo(0, 0);
                    setTab(s);
                    setMsg("");
                  }}
                >
                  {t(s)}
                  {s === "Pickups" &&
                    data.holds.some((h) =>
                      ["accepted", "held"].includes(h.state),
                    ) && <span aria-hidden="true" className="dot" />}
                </button>
              ))}
            </nav>
            {msg && (
              <p className="notice" role="status">
                {msg}
              </p>
            )}
            <fieldset disabled={busy}>
              {current === "Market" && (
                <Market
                  demo={demo}
                  intent={intent}
                  data={data}
                  frm={frm}
                  pos={pos}
                  location={location}
                  t={t}
                  price={price}
                />
              )}
              {current === "Walking" && (
                <Walking
                  data={data}
                  frm={frm}
                  btn={btn}
                  pos={pos}
                  location={location}
                  t={t}
                  price={price}
                />
              )}
              {current === "Analytics" && <Insights data={data} />}
              {current === "Inventory" && (
                <Inventory
                  data={data}
                  frm={frm}
                  locale={locale}
                  t={t}
                  online={() =>
                    demo
                      ? act("online", { lat: 12.922, lng: 77.499 })
                      : location(true)
                  }
                  offline={() => {
                    if (watch.current !== undefined)
                      navigator.geolocation.clearWatch(watch.current);
                    act("offline");
                  }}
                />
              )}
              {current === "Pickups" && (
                <>
                  {!data.holds.length && <p>No reservations yet.</p>}
                  {data.holds.map((h) => (
                    <article key={h.id}>
                      <h3>
                        #{h.id} · {h.name} × {h.qty}
                      </h3>
                      <p>
                        {h.state} · Items ₹{h.qty * h.price} · Direct payment
                      </p>
                      {["held", "accepted"].includes(h.state) && (
                        <>
                          <p>
                            Expires{" "}
                            {new Date(Number(h.expires)).toLocaleTimeString()}
                          </p>
                          <Pickup data={data} h={h} demo={demo} />
                          <div className="controls">
                            {me.role === "customer"
                              ? btn("cancel", "Cancel", { id: h.id })
                              : me.role === "vendor" && (
                                  <>
                                    {h.state === "held" &&
                                      btn("accept", "Accept", { id: h.id })}
                                    {btn("reject", "Reject", { id: h.id })}
                                    {h.state === "accepted" &&
                                      frm(
                                        "complete",
                                        "Complete",
                                        [field("code", "Pickup code")],
                                        { id: h.id },
                                      )}
                                  </>
                                )}
                          </div>
                        </>
                      )}
                      {me.role === "customer" && (
                        <details>
                          <summary>Pickup feedback</summary>
                          {h.state === "completed" &&
                            frm(
                              "rate",
                              "Rate vendor",
                              [
                                select("stars", "Stars", [
                                  "5",
                                  "4",
                                  "3",
                                  "2",
                                  "1",
                                ]),
                              ],
                              { id: h.id },
                            )}
                          {frm(
                            "complaint",
                            "Submit complaint",
                            [
                              field("detail", "What happened?"),
                              upload("evidence", "Evidence photo"),
                            ],
                            { id: h.id },
                          )}
                        </details>
                      )}
                    </article>
                  ))}
                  {me.role === "customer" && (
                    <p>
                      Estimated impact from {pickups.length} pickups ·{" "}
                      {est.grams} g plastic and {est.kgCO2.toFixed(3)} kg CO₂
                      avoided. Assumes 35 g and 60% × 4 km × 0.045 kg/km per
                      pickup.
                    </p>
                  )}
                </>
              )}
              {current === "Requests" && (
                <>
                  {!data.offers.length && <p>No proximity requests yet.</p>}
                  {data.offers.map((o) => (
                    <article key={o.id}>
                      <h3>{o.meeting}</h3>
                      <p>
                        {o.state} · Incentive ₹{o.amount} separately ·{" "}
                        {o.distance} m / {o.minutes} min
                      </p>
                      {((me.role === "vendor" && o.state === "requested") ||
                        (me.role === "customer" &&
                          o.state === "countered")) && (
                        <>
                          <div className="controls">
                            {btn("offer", "Accept", {
                              id: o.id,
                              state: "accepted",
                            })}
                            {btn("offer", "Reject", {
                              id: o.id,
                              state: "rejected",
                            })}
                          </div>
                          {me.role === "vendor" &&
                            frm(
                              "offer",
                              "Counteroffer",
                              [number("amount", "Amount ₹", o.amount)],
                              { id: o.id, state: "countered" },
                            )}
                        </>
                      )}
                    </article>
                  ))}
                </>
              )}
              {current === "Cases" && (
                <>
                  {own &&
                    ["suspended", "rejected"].includes(own.status) &&
                    frm("appeal", "Submit appeal", [field("detail", "Reason")])}
                  {!data.cases.length && <p>No cases to review.</p>}
                  {data.cases.map((c) => (
                    <article key={c.id}>
                      <h3>
                        #{c.id} · {c.kind}
                      </h3>
                      <p>{c.detail}</p>
                      {c.evidence && (
                        <img
                          className="picture"
                          src={c.evidence}
                          alt="Submitted evidence"
                        />
                      )}
                      <p>{c.response}</p>
                      <p>{c.decision || "Awaiting review"}</p>
                      {!c.decision &&
                        me.role === "admin" &&
                        frm(
                          "resolve",
                          "Resolve case",
                          [field("detail", "Decision and reason")],
                          { id: c.id },
                        )}
                      {!c.decision &&
                        me.role === "vendor" &&
                        frm(
                          "respond",
                          "Send response",
                          [field("detail", "Your response")],
                          { id: c.id },
                        )}
                    </article>
                  ))}
                </>
              )}
              {current === "Desk" && (
                <>
                  <p>
                    {data.people.length} accounts · {data.holds.length}{" "}
                    reservations ·{" "}
                    {data.cases.filter((c) => !c.decision).length} open cases
                  </p>
                  <h2>Vendor verification</h2>
                  {data.vendors.map((v) => (
                    <article key={v.id}>
                      <h3>{v.name}</h3>
                      <p>
                        {v.status} · {v.area} · {v.kind} · {v.category}
                      </p>
                      {frm(
                        "moderate",
                        "Review",
                        [
                          select("status", "Decision", [
                            "approved",
                            "rejected",
                            "suspended",
                          ]),
                          field("reason", "Reason"),
                        ],
                        { vendor: v.id },
                      )}
                    </article>
                  ))}
                  <details>
                    <summary>Manage accounts</summary>
                    {data.people
                      .filter((u) => u.role !== "admin")
                      .map((u) => (
                        <article key={u.id}>
                          <b>
                            {u.name} · {u.role}
                          </b>
                          {frm(
                            "warn",
                            "Send warning",
                            [field("reason", "Reason")],
                            { user: u.id },
                          )}
                          {btn(
                            "account",
                            u.disabled ? "Enable account" : "Disable account",
                            { user: u.id, disabled: !u.disabled },
                          )}
                        </article>
                      ))}
                  </details>
                  <details>
                    <summary>Incentive rates</summary>
                    {frm("settings", "Save", [
                      number("base", "Base ₹", data.settings.base),
                      number("km", "₹ per km", data.settings.per_km),
                      number("min", "₹ per min", data.settings.per_min),
                    ])}
                  </details>
                  <h2>Administrative log</h2>
                  {data.audit.map((a, i) => (
                    <p key={i}>{a.detail}</p>
                  ))}
                </>
              )}
              {current === "Notifications" && (
                <>
                  {!demo && <Push />}
                  {data.notes.length ? (
                    data.notes.map((n) => (
                      <article key={n.id}>{n.message}</article>
                    ))
                  ) : (
                    <p>No notifications yet.</p>
                  )}
                </>
              )}
              {current === "Profile" && (
                <>
                  {me.email && security?.(me.email, Boolean(me.email_verified))}
                  {frm("profile", "Save", [
                    field("name", "Name", me.name),
                    {
                      ...field("address", "Address", me.address),
                      optional: true,
                    },
                  ])}
                  <h2>Saved addresses</h2>
                  {frm("address", "Save", [
                    field("label", "Label"),
                    field("address", "Address"),
                  ])}
                  {data.addresses.map((a) => (
                    <article key={a.id}>
                      <b>{a.label}</b>
                      <p>{a.address}</p>
                      {btn("forget", "Remove", { id: a.id })}
                    </article>
                  ))}
                </>
              )}
            </fieldset>
          </>
        )}
        <footer>ThelaLive · Street vendors and neighbourhood shops</footer>
      </main>
    </>
  );
}
