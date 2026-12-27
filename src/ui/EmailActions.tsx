import { useState } from "react";
import type { Fields } from "../market/model";
export type LinkData = { purpose: "verify" | "reset"; secret: string };
type Props = {
  api: (a: string, f: Fields) => Promise<{ message: string }>;
  link?: LinkData;
  profile?: boolean;
};
export default function EmailActions({ api, link, profile }: Props) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState(false);
  const reset = link?.purpose === "reset";
  return (
    <section className="panel">
      <h2>
        {profile
          ? "Email unverified"
          : !link
            ? "Forgot password?"
            : reset
              ? "Reset password"
              : "Verify email"}
      </h2>
      {!done && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const fields = Object.fromEntries(
              new FormData(e.currentTarget),
            ) as Record<string, string>;
            if (reset && fields.password !== fields.repeat) {
              setMessage("Passwords must match.");
              return;
            }
            setBusy(true);
            try {
              const result = await api(
                link
                  ? "emailLink"
                  : profile
                    ? "requestVerification"
                    : "requestReset",
                link ? { ...link, password: fields.password } : fields,
              );
              setMessage(result.message);
              setDone(true);
            } catch (error) {
              setMessage((error as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {link ? (
            <>
              <label>
                {reset ? "New password" : "Current password"}
                <input
                  name="password"
                  type="password"
                  autoComplete={reset ? "new-password" : "current-password"}
                  minLength={12}
                  maxLength={128}
                  required
                />
              </label>
              {reset && (
                <label>
                  Confirm new password
                  <input
                    type="password"
                    name="repeat"
                    autoComplete="new-password"
                    required
                  />
                </label>
              )}
            </>
          ) : (
            !profile && (
              <label>
                Verified email
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  required
                />
              </label>
            )
          )}
          <button disabled={busy}>
            {link
              ? reset
                ? "Reset password"
                : "Confirm email"
              : profile
                ? "Send verification link"
                : "Email reset link"}
          </button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
      {link && <button onClick={() => window.location.reload()}>Return to ThelaLive</button>}
    </section>
  );
}
