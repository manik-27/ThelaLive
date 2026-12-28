"use client";
import { useEffect, useState } from "react";
import { useLocale } from "./locale";
import { Security, RecoveryKit, type Kit } from "./Security";
import EmailActions, { type LinkData } from "./EmailActions";
import Install from "./Install";
import Guide from "./Guide";
import Browse from "./Browse";
import type { Listing } from "../market/catalog";
import Workspace from "./Workspace";
import Form from "./Form";
import type { Fields, Repository } from "../market/model";
import { languages, translate } from "./i18n";
async function api(action?: string, fields: Fields = {}) {
  const r = await fetch(
    "/api/market",
    action
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, fields }),
        }
      : { cache: "no-store" },
  );
  const result = await r.json();
  if (!r.ok) throw new Error(result.error);
  return result;
}
const repo: Repository = {
  read: () => api(),
  act: async (a, f) => (await api(a, f)).message,
};
export default function Live() {
  const [signed, login] = useState(false),
    [register, mode] = useState(false),
    [message, status] = useState(""),
    [locale, lang] = useLocale();
  const [home, resetHome] = useState(0);
  const [role, selectRole] = useState("customer"),
    [guest, browse] = useState(false),
    [live, stock] = useState<Listing[]>([]),
    [offline, fail] = useState(false),
    [practice, choosePractice] = useState<boolean>(),
    [intent, remember] = useState("");
  useEffect(() => {
    if (!guest) return;
    let active = true;
    const refresh = () =>
      fetch("/api/market?view=catalog", { cache: "no-store" })
        .then(async (r) => {
          if (!r.ok) throw Error();
          const data = await r.json();
          if (active) {
            stock(data.listings);
            fail(false);
          }
        })
        .catch(() => {
          if (active) {
            fail(true);
            stock([]);
          }
        });
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [guest]);
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/market-sw.js").catch(() => {});
  }, []);
  const [link, setLink] = useState<LinkData>();
  const t = (s: string) => translate(s, locale);
  useEffect(() => {
    const match = /^#(reset|verify)=([0-9a-f]{64})$/.exec(window.location.hash);
    if (match) {
      window.history.replaceState(null, "", "/");
      queueMicrotask(() =>
        setLink({ purpose: match[1] as LinkData["purpose"], secret: match[2] }),
      );
      return;
    }
    api()
      .then(() => login(true))
      .catch((e) => {
        if (e.message !== "Sign in required")
          status(
            "Marketplace unavailable. Retry sign-in or open the independent demo.",
          );
      });
  }, []);
  useEffect(() => {
    document.documentElement.lang = ["en", "hi", "kn", "ta"][locale];
  }, [locale]);
  const [reset, setReset] = useState(false),
    [kit, setKit] = useState<Kit>();
  async function secure(action: string, fields: Fields) {
    const result = await api(action, fields);
    login(false);
    mode(false);
    setReset(false);
    status("");
    if (action === "recover")
      status(
        "Password reset. Sign in and generate new recovery codes under Profile.",
      );
    else setKit(result);
  }
  if (link)
    return (
      <main>
        <EmailActions link={link} api={api} />
      </main>
    );
  if (kit) return <RecoveryKit kit={kit} done={() => setKit(undefined)} />;
  if (reset && role !== "admin")
    return (
      <main>
        <EmailActions api={api} />
        <Security submit={secure} />
        <button onClick={() => setReset(false)}>Back to sign in</button>
      </main>
    );
  if (signed)
    return (
      <Workspace
        repo={repo}
        intent={intent}
        initialPractice={practice}
        security={(email, verified) => (
          <>
            {verified ? (
              <p>Email verified</p>
            ) : (
              <EmailActions profile api={api} />
            )}
            <Security email={email} submit={secure} />
          </>
        )}

        exit={async () => {
          try {
            await api("logout");
            remember("");
            choosePractice(undefined);
            mode(false);
            login(false);
          } catch {
            status("Sign out failed. Retry.");
          }
        }}
      />
    );
  function enter(product = "", sample = false) {
    choosePractice(product ? sample : undefined);
    browse(false);
    selectRole("customer");
    mode(false);
    remember(product);
    window.scrollTo(0, 0);
  }
  return (
    <div className="entry">
      <header>
        <button
          className="brandHome"
          onClick={() => {
            mode(false);
            resetHome((n) => n + 1);
            window.scrollTo(0, 0);
          }}
        >
          <strong>
            Thela<span>Live</span>
          </strong>
        </button>
        <Install />
        {guest ? (
          <button onClick={() => enter()}>Sign in</button>
        ) : (
          <select
            aria-label="Language"
            value={locale}
            onChange={(e) => lang(+e.target.value)}
          >
            {languages.map((l, i) => (
              <option key={l} value={i}>
                {l}
              </option>
            ))}
          </select>
        )}
      </header>
      {guest ? (
        <main>
          <h1>Neighbourhood market</h1>
          <Guide guest />
          <Browse key={home} live={live} unavailable={offline} signIn={enter} />
        </main>
      ) : (
        <main className="welcome">
          <section className="story">
            <p className="kicker">BENGALURU / NEIGHBOURHOOD MARKET</p>
            <h1>
              Fresh finds, <em>just around the corner.</em>
            </h1>
            <p>
              Find nearby carts, reserve produce for 10–30 minutes and pay at
              pickup.
            </p>
            <div
              className="cartArt"
              style={{ backgroundImage: "url(/thela.webp)" }}
              role="img"
              aria-label="Illustration of a vegetable cart on a sunny Bengaluru street"
            />
          </section>
          <section className="access">
            <h2>{t(register ? "Create account" : "Sign in")}</h2>
            <div className="roles">
              {["customer", "vendor", "admin"].map((r) => (
                <button
                  key={r}
                  aria-pressed={role === r}
                  onClick={() => {
                    setReset(false);
                    selectRole(r);
                    status("");
                    if (r === "admin") mode(false);
                  }}
                >
                  {r[0].toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>
            {role === "admin" && (
              <p>
                Authorized administrators only. Contact the platform owner to
                request access.
              </p>
            )}
            {role === "vendor" && (
              <p>
                Manage your cart and stock. New vendors need approval before
                going live.
              </p>
            )}
            {intent && role === "customer" && (
              <p>
                {practice
                  ? "Sign in to practice with "
                  : "Sign in with a verified customer account to find "}
                {intent}.
              </p>
            )}
            <Form
              key={role + register}
              t={t}
              label={register ? "Create account" : "Sign in"}
              fields={[
                ...(register ? [{ key: "name", label: "Name" }] : []),
                { key: "email", label: "Email", type: "email" },
                { key: "password", label: "Password", type: "password" },
              ]}
              submit={async (f) => {
                try {
                  await api(register ? "register" : "login", { ...f, role });
                  login(true);
                  status("");
                } catch (e) {
                  status((e as Error).message);
                }
              }}
            />
            {register && <small>Use at least 12 characters.</small>}
            {message && <p role="status">{message}</p>}
            <div className="links">
              {role !== "admin" && (
                <button
                  onClick={() => {
                    mode(!register);
                    status("");
                  }}
                >
                  {register
                    ? t("Sign in")
                    : locale
                      ? t("Create account")
                      : "Create new account"}
                </button>
              )}
              {!register && role !== "admin" && (
                <button onClick={() => setReset(true)}>Recover account</button>
              )}
            </div>
            <button
              className="guest"
              onClick={() => {
                browse(true);
                window.scrollTo(0, 0);
              }}
            >
              Continue as guest →
            </button>
            <small>Browse the customer market without signing in.</small>
          </section>
          <footer>
            Prefer a guided test?{" "}
            <a href="https://manik-27.github.io/ThelaLive/">
              Try all three roles in the independent demo ↗
            </a>
          </footer>
        </main>
      )}
    </div>
  );
}
