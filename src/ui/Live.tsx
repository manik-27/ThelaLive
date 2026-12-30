"use client";
import { useEffect, useState } from "react";
import { useLocale } from "./locale";
import { Security, RecoveryKit, type Kit } from "./Security";
import EmailActions, { type LinkData } from "./EmailActions";
import Install from "./Install";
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
  const [role, selectRole] = useState("customer");
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/market-sw.js").catch(() => {});
      navigator.serviceWorker.register("/demo/demo-sw.js").catch(() => {});
    }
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
    if (window.location.hash === "#sign-in") {
      window.scrollTo(0, 0);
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
            mode(false);
            login(false);
          } catch {
            status("Sign out failed. Retry.");
          }
        }}
      />
    );
  return (
    <div className="entry simpleEntry">
      <header>
        <strong>
          Thela<span>Live</span>
        </strong>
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
      </header>
      <main className="signPanel">
        <section className="access" id="sign-in">
          <div
            className="marketArt"
            style={{ backgroundImage: "url(/thela.webp)" }}
            aria-hidden="true"
          />
          <h2>{t(register ? "Create account" : "Sign in")}</h2>
          {!register && (
            <a className="demoShortcut" href="/demo/index.html">
              {t("Explore Demo")} <span>→</span>
              <small>Simulated market · No account needed</small>
            </a>
          )}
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
                {t(r[0].toUpperCase() + r.slice(1))}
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
              Manage your cart and stock. New vendors need approval before going
              live.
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
          {register && (
            <small>
              12–128 characters. Try a few words. No symbols required.
            </small>
          )}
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
              <button onClick={() => setReset(true)}>
                {t("Recover account")}
              </button>
            )}
          </div>
        </section>
      </main>
      <Install />
    </div>
  );
}
