import { useState } from "react";
import type { Fields } from "../market/model";

export type Kit = { codes: string[]; expires: number };
export function RecoveryKit({ kit, done }: { kit: Kit; done: () => void }) {
  return (
    <main>
      <section className="panel">
        <h1>Save your recovery codes</h1>
        <p>
          All sessions have been signed out. Store these codes privately in a
          password manager. They appear once and expire on{" "}
          {new Date(kit.expires).toLocaleDateString()}.
        </p>
        <p>
          One successful recovery invalidates the entire set. Older sets have
          been revoked.
        </p>
        {kit.codes.map((code) => (
          <p key={code}>
            <code style={{ overflowWrap: "anywhere" }}>{code}</code>
          </p>
        ))}
        <button onClick={done}>I saved my codes · Sign in</button>
      </section>
    </main>
  );
}
export function Security({
  email,
  submit,
}: {
  email?: string;
  submit: (action: string, fields: Fields) => Promise<void>;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const reset = email === undefined;
  return (
    <section className="panel">
      <h2>{reset ? "Recover account" : "Account security"}</h2>
      {reset ? (
        <p>
          Use your sign-in email and one saved code. Recovery signs out all
          devices and invalidates all codes. Generate a fresh set after signing
          in.
        </p>
      ) : (
        <>
          <p>
            Signed in as <b>{email}</b>. Leave either new field blank to keep
            its current value. Verify a changed address here after signing back
            in. You can also recover with saved codes.
          </p>
          <p>
            Both actions sign out all devices and replace your recovery codes.
            Save the new set before leaving.
          </p>
        </>
      )}
      <form
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0,1fr)",
          maxWidth: "34rem",
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const fields = Object.fromEntries(
            new FormData(e.currentTarget),
          ) as Record<string, string>;
          const action = reset
            ? "recover"
            : (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ||
              "credentials";
          setError("");
          if (
            action === "codes" &&
            (fields.email || fields.next || fields.confirm)
          ) {
            setError("Clear the new credentials before generating codes only.");
            return;
          }
          if (fields.next !== fields.confirm) {
            setError("New passwords must match.");
            return;
          }
          if (!reset && fields.email !== fields.repeat) {
            setError("Email entries must match.");
            return;
          }
          setBusy(true);
          try {
            await submit(action, {
              email: fields.email || "",
              current: fields.current || "",
              next: fields.next,
              code: fields.code || "",
            });
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {reset ? (
          <>
            <label>
              Sign-in email
              <input
                type="email"
                name="email"
                autoComplete="username"
                required
              />
            </label>
            <label>
              Recovery code
              <input type="password" name="code" autoComplete="off" required />
            </label>
          </>
        ) : (
          <>
            <label>
              Current password
              <input
                required
                name="current"
                type="password"
                autoComplete="current-password"
              />
            </label>
            <label>
              New email
              <input name="email" type="email" autoComplete="off" />
            </label>
            <label>
              Confirm new email
              <input name="repeat" type="email" autoComplete="off" />
            </label>
          </>
        )}
        <label>
          New password (12–128 characters)
          <input
            name="next"
            type="password"
            minLength={12}
            maxLength={128}
            required={reset}
            autoComplete="new-password"
          />
        </label>
        <label>
          Confirm new password
          <input
            name="confirm"
            type="password"
            minLength={12}
            maxLength={128}
            required={reset}
            autoComplete="new-password"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} value="credentials">
          {reset ? "Reset password" : "Update credentials"}
        </button>
        {!reset && (
          <button disabled={busy} value="codes">
            Generate recovery codes only
          </button>
        )}
      </form>
    </section>
  );
}
