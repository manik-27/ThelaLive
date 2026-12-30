import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { actor, derive, limit, newPassphrase } from "./auth";
import type { Database, Transaction } from "../market/sql";
import type { Fields } from "../market/model";
import { digest, requireThat, Rejected } from "../market/service";

const password = z.string().min(12).max(128);
const email = z.email().max(254).toLowerCase();
export async function encode(value: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await derive(value, salt)).toString("hex");
}
export async function revoke(tx: Transaction, id: string, detail: string) {
  await tx.query("delete from email_links where owner=$1", [id]);
  await tx.query("delete from sessions where owner=$1", [id]);
  await tx.query("delete from recovery_codes where owner=$1", [id]);
  await tx.query("insert into audit(actor,detail,stamp) values($1,$2,$3)", [
    id,
    detail,
    Date.now(),
  ]);
}
export async function secureAccount(
  db: Database,
  token: string,
  action: string,
  f: Fields,
) {
  const me = await db.transaction((tx) => actor(tx, token));
  requireThat(me, "Sign-in required");
  await limit(db, "security:" + me.id, 8, 600000);
  const current = password.parse(f.current);
  const newEmail =
    action === "credentials" && f.email ? email.parse(f.email) : undefined;
  const next =
    action === "credentials" && f.next ? newPassphrase(f.next) : undefined;
  requireThat(
    action === "codes" || newEmail || next,
    "Enter a new email or password",
  );
  requireThat(next !== current, "Choose a different password");
  try {
    return await db.transaction(async (tx) => {
      const row = (
        await tx.query<{ password: string; email: string }>(
          "select password,email from users where id=$1 and not disabled for update",
          [me.id],
        )
      ).rows[0];
      requireThat(
        row && (await actor(tx, token))?.id === me.id,
        "Sign in again",
      );
      const [salt, hash] = row.password.split(":");
      requireThat(
        timingSafeEqual(await derive(current, salt), Buffer.from(hash, "hex")),
        "Current password incorrect",
      );
      requireThat(
        action === "codes" || next || newEmail !== row.email,
        "Enter a different email",
      );
      if (action === "credentials") {
        await tx.query("update users set email=$2,password=$3 where id=$1", [
          me.id,
          newEmail ?? row.email,
          next ? await encode(next) : row.password,
        ]);
      }
      await revoke(
        tx,
        me.id,
        action === "codes"
          ? "Account recovery codes replaced"
          : "Account credentials updated and recovery codes replaced",
      );
      const codes = Array.from({ length: 4 }, () =>
        randomBytes(20).toString("hex").match(/.{8}/g)!.join("-"),
      );
      const expires = Date.now() + 365 * 86400000;
      for (const code of codes)
        await tx.query("insert into recovery_codes values($1,$2,$3)", [
          me.id,
          await digest(code),
          expires,
        ]);
      return { codes, expires };
    });
  } catch (err) {
    if ((err as { code?: string }).code === "23505")
      throw new Rejected("Email unavailable");
    throw err;
  }
}
export async function recover(db: Database, f: Fields) {
  const login = email.parse(f.email),
    next = newPassphrase(f.next);
  const code = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-f0-9]{8}(-[a-f0-9]{8}){4}$/)
    .parse(f.code);
  await limit(db, "recovery-global", 100, 600000);
  await limit(db, "recover:" + (await digest(login)), 10, 600000);
  const fingerprint = await digest(code);
  await db.transaction(async (tx) => {
    const row = (
      await tx.query<{ id: string }>(
        "select id from users where email=$1 and not disabled for update",
        [login],
      )
    ).rows[0];
    const valid = await tx.query(
      "select owner from recovery_codes where fingerprint=$1 and owner=$2 and expires>$3",
      [fingerprint, row?.id ?? null, Date.now()],
    );
    requireThat(
      row && valid.rows.length,
      "Invalid or expired recovery details",
    );
    await tx.query("update users set password=$2 where id=$1", [
      row.id,
      await encode(next),
    ]);
    await revoke(tx, row.id, "Account password recovered");
  });
}
