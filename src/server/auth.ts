import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Database, Transaction } from "../market/sql";
import { z } from "zod";
import { digest, requireThat } from "../market/service";
import type { Actor, Fields } from "../market/model";
export const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (e, key) => (e ? reject(e) : resolve(key)),
    ),
  );
export async function limit(
  db: Database,
  key: string,
  max: number,
  window: number,
) {
  const t = Date.now();
  const hits = await db.transaction(async (tx) => {
    await tx.query("delete from limits where until_ms<=$1", [t]);
    return (
      await tx.query<{ hits: number }>(
        "insert into limits values($1,1,$2) on conflict(key) do update set hits=limits.hits+1 returning hits",
        [key, t + window],
      )
    ).rows[0].hits;
  });
  requireThat(hits <= max, "Too many attempts. Try again later.");
}
// Apply only when setting a new secret. Existing credentials must keep working.
export function newPassphrase(value: unknown) {
  requireThat(
    typeof value === "string" &&
      [...value.trim()].length >= 12 &&
      value.length <= 128,
    "Use 12–128 characters. Try a few words.",
  );
  const compact = value.toLowerCase().replace(/\s+/gu, "");
  requireThat(
    !/^(.{1,6})\1+$/u.test(compact) &&
      !/^(password|qwerty|letmein|thelalive|administrator|1234567890|abcdefghij)[0-9!@#._-]*$/u.test(
        compact,
      ) &&
      ![
        "abcdefghijklmnopqrstuvwxyz",
        "12345678901234567890",
        "qwertyuiopasdfghjkl",
      ].some((s) => s.includes(compact)),
    "Choose a less predictable passphrase.",
  );
  return value;
}
export async function authenticate(db: Database, action: string, f: Fields) {
  const email = z.email().max(254).parse(f.email).toLowerCase(),
    password =
      action === "register"
        ? newPassphrase(f.password)
        : z.string().min(12).max(128).parse(f.password);
  await limit(db, "auth-global", 100, 600000);
  await limit(db, "auth:" + (await digest(email)), 12, 600000);
  const stored = (
    await db.query<{
      id: string;
      password: string;
      role: string;
      disabled: boolean;
    }>("select id,password,role,disabled from users where email=$1", [email])
  ).rows[0];
  const salt =
    action === "login" && stored
      ? stored.password.split(":")[0]
      : randomBytes(16).toString("hex");
  const key = await derive(password, salt);
  return db.transaction(async (tx) => {
    let id;
    if (action === "register") {
      const role = z.enum(["customer", "vendor"]).parse(f.role);
      const name = z.string().trim().min(1).max(100).parse(f.name);
      id = crypto.randomUUID();
      const res = await tx.query(
        "insert into users(id,name,email,password,role) values($1,$2,$3,$4,$5) on conflict do nothing",
        [id, name, email, salt + ":" + key.toString("hex"), role],
      );
      requireThat(res.affectedRows, "Account unavailable");
    } else {
      requireThat(
        stored &&
          !stored.disabled &&
          (!f.role || f.role === stored.role) &&
          timingSafeEqual(
            key,
            Buffer.from(stored.password.split(":")[1], "hex"),
          ),
        "Sign-in failed",
      );
      const current = await tx.query(
        "select id from users where id=$1 and email=$2 and password=$3 and not disabled for update",
        [stored.id, email, stored.password],
      );
      requireThat(current.rows.length, "Sign-in failed");
      id = stored.id;
    }
    const token = randomBytes(32).toString("hex");
    await tx.query("delete from sessions where expires<=$1", [Date.now()]);
    await tx.query("insert into sessions values($1,$2,$3)", [
      await digest(token),
      id,
      Date.now() + 8 * 3600000,
    ]);
    return token;
  });
}
export async function actor(tx: Transaction, token: string) {
  const u = (
    await tx.query<Actor>(
      "select u.id,u.name,u.role,u.address,u.email,u.email_verified from users u join sessions s on s.owner=u.id where s.token=$1 and s.expires>$2 and not u.disabled",
      [await digest(token), Date.now()],
    )
  ).rows[0];
  return u;
}
