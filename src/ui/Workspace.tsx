"use client";
import { sampleStart } from "../../demo/movement";
import { useEffect, useRef, useState } from "react";
import type { Repository, Snapshot, Fields } from "../market/model";
import { impact, sunset, dayIST } from "../market/rules";
import { languages, translate } from "./i18n";
import Form, { type Field } from "./Form";
import { useLocale } from "./locale";
import Push from "./Push";
import { field, number, select, upload } from "./fields";

import { ShopNav } from "./ShopNav";
import { useShopping } from "./Cart";
import { Correction } from "./ShoppingTools";
import { Tracking, CodeCard } from "./Tracking";
import { Discovery, DemoProfile } from "./Discovery";
import Needs from "./Needs";
import Guide from "./Guide";
import Market from "./Market";
import { WalkList } from "./WalkList";
import { Routes } from "./Routes";
import ListPlan from "./ListPlan";
import Walking from "./Walking";
import { Insights, Pickup } from "./Insights";
import Inventory from "./Inventory";
type Props = {
  repo: Repository;
  demo?: boolean;
  demoCodes?: Record<number, string>;
  intent?: string;
  initialPractice?: boolean;
  security?: (email: string, verified: boolean) => React.ReactNode;
  tools?: React.ReactNode;
  exit?: () => void;
};
export default function Workspace({
  repo,
  demo,
  demoCodes,
  intent,
  initialPractice,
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

  const account = useRef<string | undefined>(undefined);
  const watch = useRef<number | undefined>(undefined),
    inFlight = useRef(false);
  const t = (key: string) => translate(key, locale);
  useEffect(() => {
    let active = true;
    let refreshing = false;
    async function refresh() {
      if (refreshing || inFlight.current) return;
      refreshing = true;
      try {
        const s = await repo.read();
        if (active) {
          if (account.current && account.current !== s.me.id) {
            window.location.reload();
            return;
          }
          account.current = s.me.id;
          setData(s);
          setIssue("");
        }
      } catch (e) {
        if (active) {
          setIssue((e as Error).message);
          setData(undefined);
        }
      } finally {
        refreshing = false;
      }
    }
    refresh();
    const timer = setInterval(refresh, demo ? 1000 : 10000);
    return () => {
      active = false;
      clearInterval(timer);
      if (watch.current !== undefined)
        navigator.geolocation.clearWatch(watch.current);
    };
  }, [repo, demo]);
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
    if (demo) {
      locate(sampleStart);
      return;
    }
    if (!navigator.geolocation) {
      setMsg("Location unavailable");
      return;
    }
    const got = (p: GeolocationPosition) => {
      if (!share && p.coords.accuracy > 200) {
        setMsg("Location too imprecise for estimates");
        locate(undefined);
        return;
      }
      const point = share
        ? { lat: p.coords.latitude, lng: p.coords.longitude }
        : {
            lat: +p.coords.latitude.toFixed(3),
            lng: +p.coords.longitude.toFixed(3),
          };
      locate(point);
      if (share) void act("online", point);
    };
    const fail = (e: GeolocationPositionError) => {
      locate(undefined);
      setMsg(e.message);
    };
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
            "Cart",
            "Pickups",
            "Walking",
            "Needs",
            "Requests",
            "Cases",
            "Profile",
            "Notifications",
          ];
  const current = tabs.includes(tab) ? tab : tabs[0],
    me = data?.me,
    own = data?.vendors.find((v) => v.id === me?.id);
  const pickups = data?.holds.filter((h) => h.state === "completed") || [],
    est = impact(pickups.filter((h) => h.batch === h.id).length);
  const price = (p: Snapshot["products"][number]) =>
    data &&
    sunset(data.now) &&
    dayIST(data.now) === p.deal_day &&
    p.discount <= (data.vendors.find((v) => v.id === p.vendor)?.cap ?? 0)
      ? Math.round((p.price * (100 - p.discount)) / 100)
      : p.price;
  const [searching, searchMode] = useState(false);
  const [menu, showMenu] = useState(false);
  const lastScroll = useRef(0);
  useEffect(() => {
    function restore(e: PopStateEvent) {
      setTab(e.state?.marketTab || "");
      searchMode(Boolean(e.state?.marketSearch));
      showMenu(false);
      setMsg("");
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function go(next: string, search = searching) {
    if (me?.role === "customer" && (current !== next || search !== searching)) {
      history.replaceState(
        { ...history.state, marketTab: current, marketSearch: searching },
        "",
      );
      history.pushState(
        {
          ...history.state,
          marketTab: next,
          marketSearch: search,
          stallKey: "",
        },
        "",
      );
    }
    if (!search) findStall(undefined);
    searchMode(search);
    if (next === "Cart" && current === "Market")
      lastScroll.current = window.scrollY;
    if (next === "Market" && current === "Cart")
      requestAnimationFrame(() => window.scrollTo(0, lastScroll.current));
    showMenu(false);
    setTab(next);
    setMsg("");
    window.scrollTo(0, 0);
  }
  const [match, findStall] = useState<string>();
  const [home, resetHome] = useState(0);
  const shop = useShopping(
    data,
    repo,
    !!demo,
    price,
    go,
    setData,
    t,
    initialPractice,
    demoCodes,
  );
  return (
    <>
      <header className="workhead">
        <button
          className="brandHome"
          onClick={() => {
            searchMode(false);
            lastScroll.current = 0;
            go(tabs[0], false);
            resetHome((n) => n + 1);
          }}
        >
          <strong>ThelaLive</strong>
        </button>
        <small>
          {demo
            ? "DEMO"
            : current === "Pickups" && shop.receipts.length > 0
              ? data?.holds.length
                ? "LIVE & SAMPLE PICKUPS"
                : "SAMPLE PICKUPS"
              : me?.role === "customer" &&
                  shop.simulated &&
                  ["Cart", "Market"].includes(current)
                ? "SAMPLE MARKET"
                : "LIVE MARKET"}
        </small>
        {me?.role === "customer" && (
          <button
            className="avatar"
            aria-label={t("Profile")}
            onClick={() => go("Profile")}
          >
            <svg
              width="23"
              height="23"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
              fill="none"
              aria-hidden
            >
              <circle cx="12" cy="7" r="4" />
              <path d="M4 21a8 7 0 0 1 16 0" />
            </svg>
          </button>
        )}
        <button
          className="more"
          aria-expanded={menu}
          onClick={() => showMenu(!menu)}
        >
          Menu ☰
        </button>
        <div className="worktools" data-open={menu}>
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
        </div>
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
            <h1>
              {current === "Market" && searching
                ? t("Search")
                : t(current === "Walking" ? "Shopping list" : current)}
            </h1>
            {demo && me.role === "customer" && current === "Market" && (
              <button className="needNow" onClick={() => go("Requests")}>
                Need an item? <b>Create request →</b>
              </button>
            )}
            {demo &&
              me.role === "vendor" &&
              current === "Inventory" &&
              data.offers.some((o) => o.state === "requested") && (
                <button onClick={() => go("Requests")}>
                  Nearby requests →
                </button>
              )}
            {me.role === "customer" && (
              <ShopNav
                count={shop.count}
                active={
                  current === "Market"
                    ? searching
                      ? "Search"
                      : "Home"
                    : current === "Walking"
                      ? "Shopping list"
                      : current
                }
                t={t}
                open={(next) => {
                  if (next === "Home") {
                    lastScroll.current = 0;
                    resetHome((n) => n + 1);
                  }
                  go(
                    next === "Shopping list"
                      ? "Walking"
                      : ["Search", "Home"].includes(next)
                        ? "Market"
                        : next,
                    next === "Search",
                  );
                }}
              />
            )}
            <nav aria-label="Workspace" className="tasks" data-open={menu}>
              {tabs
                .filter(
                  (s) =>
                    me.role !== "customer" ||
                    !["Market", "Walking", "Profile", "Cart"].includes(s),
                )
                .map((s) => (
                  <button
                    key={s}
                    aria-current={s === current ? "page" : undefined}
                    className={s === current ? "active" : ""}
                    onClick={() => {
                      go(s);
                    }}
                  >
                    {s === "Walking" && locale === 0 ? "Shopping list" : t(s)}
                    {s === "Pickups" &&
                      data.holds.some((h) =>
                        ["accepted", "held"].includes(h.state),
                      ) && <span aria-hidden="true" className="dot" />}
                  </button>
                ))}
            </nav>
            {me.role === "customer" &&
              ["Market", "Walking"].includes(current) &&
              shop.count > 0 &&
              shop.bar}
            {me.role === "customer" &&
              current === "Market" &&
              data.holds.some((h) =>
                ["accepted", "held"].includes(h.state),
              ) && (
                <button className="return" onClick={() => go("Pickups")}>
                  View held items →
                </button>
              )}
            {current !== tabs[0] && !["Cart", "Pickups"].includes(current) && (
              <button className="return" onClick={() => go(tabs[0])}>
                ← Back home
              </button>
            )}
            {me.role === "customer" && current === "Market" && !searching && (
              <Guide />
            )}
            {me.role === "customer" &&
              !data.notes[0]?.seen &&
              data.notes[0]?.message.startsWith("Nearby") &&
              (!data.notes[0].stall || data.plan) &&
              !["Notifications", "Pickups", "Cart"].includes(current) && (
                <p className="notice" role="status">
                  {data.notes[0].message}
                  {data.notes[0].stall && (
                    <button
                      className="return"
                      onClick={() => {
                        findStall(data.notes[0].stall);
                        resetHome((n) => n + 1);
                        go("Market", true);
                      }}
                    >
                      View stock →
                    </button>
                  )}
                </p>
              )}
            {msg && (
              <p className="notice" role="status">
                {msg}
              </p>
            )}
            <fieldset disabled={busy}>
              {current === "Needs" && (
                <Needs data={data} act={act} demo={demo} />
              )}
              {current === "Cart" && shop.panel}
              {me.role === "customer" &&
                ["Cart", "Market"].includes(current) && (
                  <div hidden={current === "Cart"}>
                    <Market
                      favourite={(id, remove) =>
                        act("favourite", { id, remove })
                      }
                      key={home + "-" + String(searching)}
                      searching={searching}
                      save={(name, unit) => act("list", { name, unit })}
                      shop={shop}
                      demo={demo}
                      intent={
                        searching && match
                          ? match
                          : !home && !initialPractice
                            ? intent
                            : undefined
                      }
                      data={data}
                      frm={frm}
                      pos={pos}
                      location={location}
                      t={t}
                      price={price}
                    />
                  </div>
                )}
              {current === "Walking" && (
                <>
                  <WalkList
                    data={data}
                    demo={demo}
                    shop={shop}
                    act={act}
                    price={price}
                    openProfile={() => go("Profile")}
                  >
                    <ListPlan data={data} demo={demo} act={act} />
                    <Walking
                      data={data}
                      frm={frm}
                      btn={btn}
                      pos={pos}
                      location={location}
                      t={t}
                      price={price}
                    />
                  </WalkList>
                </>
              )}
              {current === "Analytics" && <Insights data={data} />}
              {current === "Inventory" && own?.status === "approved" && (
                <section className="routeInterest">
                  <button
                    className="return"
                    onClick={() =>
                      act("participate", { enabled: !own.participates })
                    }
                  >
                    {own.participates
                      ? "Stop list alerts"
                      : "Join local list alerts"}
                  </button>
                  {own.participates && (
                    <>
                      <h3>Local shopping lists</h3>
                      <small>
                        Optional route ideas · No booking or visit fee
                      </small>
                      {data.interest?.length ? (
                        data.interest.map((s, i) => <p key={i}>{s}</p>)
                      ) : (
                        <p>No matches right now.</p>
                      )}
                    </>
                  )}
                </section>
              )}
              {current === "Inventory" && (
                <Inventory
                  apply={act}
                  demo={demo}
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
                  {me.role === "customer" && (
                    <button className="return" onClick={() => go("Market")}>
                      ← Back to market
                    </button>
                  )}
                  {me.role === "customer" && shop.maps}
                  {shop.receipts}
                  {!data.holds.length && !shop.receipts.length && (
                    <p>No reservations yet.</p>
                  )}
                  {data.holds
                    .filter((h) => h.batch === h.id)
                    .map((h) => {
                      const visit = data.offers.find((o) => o.pickup === h.id),
                        lines = data.holds.filter((l) => l.batch === h.id);
                      return (
                        <article
                          key={h.id}
                          className={
                            me.role === "customer" &&
                            ["held", "accepted"].includes(h.state)
                              ? "trackOrder"
                              : undefined
                          }
                        >
                          {me.role === "customer" &&
                          ["held", "accepted"].includes(h.state) ? (
                            <>
                              <Tracking
                                data={data}
                                demo={demo}
                                lines={lines}
                                h={h}
                                code={shop.codes[h.id]}
                                openVisit={() => go("Requests")}
                              />
                              {h.state === "accepted" &&
                                lines.map((line) => (
                                  <Correction
                                    key={line.id}
                                    data={data}
                                    h={line}
                                    act={act}
                                  />
                                ))}
                              {btn("cancel", "Cancel", { id: h.id })}
                            </>
                          ) : (
                            <>
                              <h3>
                                #{h.id} ·{" "}
                                {lines
                                  .map((l) => l.name + " × " + l.qty)
                                  .join(", ")}
                              </h3>
                              <p>
                                {h.state} · Items ₹
                                {lines.reduce((n, l) => n + l.qty * l.price, 0)}{" "}
                                · Direct payment
                              </p>
                              {visit && (
                                <p>
                                  Visit · {visit.state} · ₹{visit.amount} fee{" "}
                                  <button onClick={() => go("Requests")}>
                                    Visit details
                                  </button>
                                </p>
                              )}
                              {["held", "accepted"].includes(h.state) && (
                                <>
                                  <p>
                                    Expires{" "}
                                    {new Date(
                                      Number(h.expires),
                                    ).toLocaleTimeString()}
                                  </p>
                                  {me.role === "customer" &&
                                    shop.walk(h.vendor)}
                                  {h.state === "accepted" &&
                                    me.role !== "admin" &&
                                    lines.map((line) => (
                                      <Correction
                                        key={line.id}
                                        data={data}
                                        h={line}
                                        act={act}
                                      />
                                    ))}
                                  <Pickup data={data} h={h} demo={demo}>
                                    {me.role === "customer" &&
                                      shop.codes[h.id] && (
                                        <div className="notice">
                                          <b>
                                            {demo
                                              ? "Simulated pickup"
                                              : "Reserved · Pay at pickup"}
                                          </b>{" "}
                                          ·{" "}
                                          {
                                            data.vendors.find(
                                              (v) => v.id === h.vendor,
                                            )?.name
                                          }
                                          <p>
                                            Pickup code{" "}
                                            <code>{shop.codes[h.id]}</code>
                                          </p>
                                          <small>
                                            {visit && visit.state !== "arrived"
                                              ? "Wait for arrival before sharing. "
                                              : ""}
                                            Save this code before refreshing or
                                            leaving.
                                          </small>
                                        </div>
                                      )}
                                  </Pickup>
                                  <div className="controls">
                                    {me.role === "customer"
                                      ? btn("cancel", "Cancel", { id: h.id })
                                      : me.role === "vendor" && (
                                          <>
                                            {!visit &&
                                              h.state === "held" &&
                                              btn("accept", "Accept", {
                                                id: h.id,
                                              })}
                                            {btn("reject", "Reject", {
                                              id: h.id,
                                            })}
                                            {!lines.some((l) =>
                                              data.changes.some(
                                                (c) => c.pickup === l.id,
                                              ),
                                            ) &&
                                              (!visit ||
                                                visit.state === "arrived") &&
                                              h.state === "accepted" &&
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
                            </>
                          )}
                          {me.role === "customer" && (
                            <details>
                              <summary>Pickup feedback</summary>
                              {h.state === "completed" &&
                                !data.feedback.some(
                                  (r) => r.pickup === h.id,
                                ) && (
                                  <p>
                                    Optional · Skip by closing this panel.
                                    Please leave out personal details.
                                  </p>
                                )}
                              {h.state === "completed" &&
                                !data.feedback.some((r) => r.pickup === h.id) &&
                                frm(
                                  "rate",
                                  "Rate vendor",
                                  [
                                    ...["behaviour", "matched", "quality"].map(
                                      (key, i) =>
                                        select(
                                          key,
                                          [
                                            "Respectful behaviour?",
                                            "Items, quantity and price as promised?",
                                            "Quality as expected?",
                                          ][i],
                                          ["Unsure", "Yes", "No"],
                                        ),
                                    ),
                                    {
                                      ...field(
                                        "comments",
                                        "Comments (optional, 500 characters)",
                                      ),
                                      optional: true,
                                    },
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
                              {!data.cases.some(
                                (c) =>
                                  c.pickup === h.id && c.kind === "complaint",
                              ) &&
                                frm(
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
                          {me.role === "vendor" &&
                            !data.cases.some(
                              (c) =>
                                c.pickup === h.id &&
                                c.kind === "customer report",
                            ) && (
                              <details>
                                <summary>Report a pickup issue</summary>
                                <p>
                                  State facts only. Omit personal details.
                                  Evidence is for review.
                                </p>
                                {frm(
                                  "report",
                                  "Submit report",
                                  [
                                    select("reason", "Reason", [
                                      "Rudeness",
                                      "Price refusal",
                                      "No-show",
                                      "Suspected fraud",
                                    ]),
                                    field("detail", "Factual explanation"),
                                    upload("evidence", "Redacted evidence"),
                                  ],
                                  { id: h.id },
                                )}
                              </details>
                            )}
                        </article>
                      );
                    })}

                  {me.role === "customer" && (
                    <section className="impactCard">
                      <h2>Estimated impact</h2>
                      <p>
                        <b>Rule-based estimate · </b>From{" "}
                        {pickups.filter((h) => h.batch === h.id).length} pickups
                        · {est.grams} g plastic and {est.kgCO2.toFixed(3)} kg
                        CO₂ avoided. Assumes 35 g and 60% × 4 km × 0.045 kg/km
                        per pickup. These are illustrative assumptions, not
                        measured savings.
                      </p>
                    </section>
                  )}
                </>
              )}
              {current === "Requests" && (
                <>
                  {demo && me.role === "customer" && (
                    <Discovery data={data} act={act} />
                  )}
                  <h2>{demo ? "Simulated visits" : "Visits"}</h2>
                  <p>
                    Visits are optional. Agree on a fee here before meeting. Pay
                    directly at handoff.
                  </p>
                  {!data.offers.length && <p>No proximity requests yet.</p>}
                  {me.role === "customer" &&
                    data.offers.some(
                      (o) =>
                        o.pickup &&
                        [
                          "requested",
                          "accepted",
                          "arrived",
                          "countered",
                        ].includes(o.state),
                    ) &&
                    shop.maps}
                  {data.offers.map((o) => (
                    <article key={o.id}>
                      <h3>{o.meeting}</h3>
                      {demo && !o.pickup && (
                        <p>
                          {data.vendors.find((v) => v.id === o.vendor)?.name} ·{" "}
                          {o.state === "requested"
                            ? "Visit requested"
                            : o.state === "accepted"
                              ? "Visit agreed"
                              : o.state === "countered"
                                ? "Fee proposed"
                                : "Visit declined"}{" "}
                          · No stock held
                        </p>
                      )}
                      {o.pickup && (
                        <>
                          <p>
                            Pickup #{o.pickup} · Items ₹{o.subtotal} + fee ₹
                            {o.amount} = ₹{Number(o.subtotal) + o.amount} ·
                            estimated travel
                          </p>
                          <p>
                            {o.state === "requested"
                              ? "Awaiting vendor quote"
                              : o.state === "countered"
                                ? "Waiting for customer confirmation"
                                : o.state === "accepted"
                                  ? "Visit agreed · waiting for arrival"
                                  : o.state === "arrived"
                                    ? "At meeting point. Verify handoff in Pickups."
                                    : o.state}
                          </p>
                          {me.role === "vendor" &&
                            o.state === "accepted" &&
                            btn("offer", "I have arrived", {
                              id: o.id,
                              state: "arrived",
                            })}
                          {data.holds
                            .filter(
                              (h) =>
                                h.id === o.pickup &&
                                ["accepted", "held"].includes(h.state),
                            )
                            .map((h) => (
                              <Pickup key={h.id} data={data} h={h} demo={demo}>
                                {me.role === "customer" && shop.codes[h.id] && (
                                  <CodeCard
                                    code={shop.codes[h.id]}
                                    visit={o.state !== "arrived"}
                                  />
                                )}
                              </Pickup>
                            ))}
                          <button onClick={() => go("Pickups")}>
                            View pickup
                          </button>
                        </>
                      )}
                      <p>
                        {o.state} · Incentive ₹{o.amount} separately ·{" "}
                        {o.distance} m / {o.minutes} min
                      </p>
                      {((me.role === "vendor" && o.state === "requested") ||
                        (me.role === "customer" &&
                          o.state === "countered")) && (
                        <>
                          <div className="controls">
                            {btn(
                              "offer",
                              o.pickup
                                ? me.role === "customer"
                                  ? "Confirm fee ₹" + o.amount
                                  : "Accept suggested fee"
                                : "Accept",
                              {
                                fee: o.amount,
                                id: o.id,
                                state: "accepted",
                              },
                            )}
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
                  {data.feedback.map((r) => (
                    <article key={r.pickup}>
                      Pickup #{r.pickup} · {r.stars}/5 · Respectful:{" "}
                      {r.behaviour} · As promised: {r.matched} · Quality:{" "}
                      {r.quality}
                      <p>{r.comments}</p>
                    </article>
                  ))}
                  {me.role === "vendor" && (
                    <button onClick={() => go("Pickups")}>
                      Report an issue from Pickups
                    </button>
                  )}
                  {!data.cases.length && <p>No cases to review.</p>}
                  {data.cases.map((c) => (
                    <article key={c.id}>
                      <h3>
                        #{c.id} · {c.kind}
                      </h3>
                      <p>
                        {c.pickup ? "Pickup #" + c.pickup + " · " : ""}
                        {c.detail}
                      </p>
                      {me.role === "admin" && c.subject && (
                        <details>
                          <summary>
                            Review subject ·{" "}
                            {data.people.find((p) => p.id === c.subject)?.name}
                          </summary>
                          {frm(
                            "warn",
                            "Send reviewed warning",
                            [field("reason", "Warning reason")],
                            { user: c.subject },
                          )}
                        </details>
                      )}
                      {c.evidence && (
                        // eslint-disable-next-line @next/next/no-img-element -- private inline evidence must stay local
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
                        !c.response &&
                        me.role ===
                          (c.kind === "customer report"
                            ? "customer"
                            : "vendor") &&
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
                  {data.notes.some((n) => !n.seen) && (
                    <button
                      onClick={() => act("readNotes", { id: data.notes[0].id })}
                    >
                      {t("Mark all read")}
                    </button>
                  )}
                  {data.notes.length ? (
                    data.notes.map((n) => (
                      <article key={n.id}>
                        {!n.seen && <b>{t("New")} · </b>}
                        {n.message}
                        {me.role === "customer" &&
                          n.message.startsWith("Nearby") && (
                            <button onClick={() => go("Market", true)}>
                              {t("Search")} →
                            </button>
                          )}
                      </article>
                    ))
                  ) : (
                    <p>No notifications yet.</p>
                  )}
                </>
              )}
              {current === "Profile" && me.role === "customer" && (
                <>
                  <DemoProfile data={data} go={go} act={act} demo={demo} />
                  <Routes data={data} act={act} demo={demo} />
                </>
              )}
              {current === "Profile" && demo && me.role === "customer" && (
                <section>
                  <h3>{t("Address")} · Demo</h3>
                  {frm("address", "Save", [
                    field("label", "Label", "Home"),
                    select("address", "Sample locality", [
                      "Pattanagere",
                      "Global Village Road",
                      "Omkara Road",
                    ]),
                  ])}
                  {data.addresses.map((a) => (
                    <p key={a.id}>
                      {a.label} · {a.address}{" "}
                      {btn("forget", "Remove", { id: a.id })}
                    </p>
                  ))}
                </section>
              )}
              {current === "Profile" && !(demo && me.role === "customer") && (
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
