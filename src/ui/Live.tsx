"use client";
import { useEffect, useState } from "react";
import { useLocale } from "./locale";
import { Security, RecoveryKit, type Kit } from "./Security";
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
  const t = (s: string) => translate(s, locale);
  useEffect(() => {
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
  if (kit) return <RecoveryKit kit={kit} done={() => setKit(undefined)} />;
  if (reset)
    return (
      <main>
        <Security submit={secure} />
        <button onClick={() => setReset(false)}>Back to sign in</button>
      </main>
    );
  if (signed)
    return (
      <Workspace
        repo={repo}
        security={(email) => <Security email={email} submit={secure} />}

        exit={async () => {
          try {
            await api("logout");
            login(false);
          } catch {
            status("Sign out failed. Retry.");
          }
        }}
      />
    );
  return (
    <>
      <header>
        <strong>ThelaLive</strong>
        <label className="switch">
          Language
          <select value={locale} onChange={(e) => lang(+e.target.value)}>
            {languages.map((l, i) => (
              <option value={i} key={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </header>
      <main>
        <p className="market-label">Neighbourhood market</p>
        <h1>Meet your local vendors</h1>
        <p>Find fresh produce, hold it for 15 minutes and pay at pickup.</p>
        <div className="grid">
          <section className="panel">
            <h2>{t(register ? "Create account" : "Sign in")}</h2>
            <Form
              key={String(register)}
              t={t}
              label={register ? "Create account" : "Sign in"}
              fields={[
                ...(register
                  ? [
                      { key: "name", label: "Name" },
                      {
                        key: "role",
                        label: "Account type",
                        options: ["customer", "vendor"],
                      },
                    ]
                  : []),
                { key: "email", label: "Email", type: "email" },
                { key: "password", label: "Password", type: "password" },
              ]}
              submit={async (f) => {
                try {
                  await api(register ? "register" : "login", f);
                  login(true);
                } catch (e) {
                  status((e as Error).message);
                }
              }}
            />
            <small>Use at least 12 characters for your password.</small>
            <p role="status">{message}</p>
            <button
              onClick={() => {
                mode(!register);
                status("");
              }}
            >
              {t(register ? "Sign in" : "Create account")}
            </button>
            {!register && (
              <p>
                <button
                  style={{ marginTop: "1rem" }}
                  onClick={() => setReset(true)}
                >
                  Recover administrator account
                </button>
              </p>
            )}
          </section>
          <section className="panel">
            <p className="market-label">Independent portfolio demo</p>
            <h2>Explore Pattanagere market</h2>
            <p>
              Try the customer, vendor and market desk workflows with fictional
              stock and a simulated evening market.
            </p>
            <a
              className="link"
              href={
                process.env.NEXT_PUBLIC_VERCEL_ENV
                  ? "https://manik-27.github.io/ThelaLive/"
                  : "/demo/index.html"
              }
            >
              Open demo
            </a>
          </section>
        </div>
      </main>
    </>
  );
}
