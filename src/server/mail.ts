import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { digest, requireThat, Rejected } from "../market/service";
import type { Database } from "../market/sql";
import type { Fields } from "../market/model";
import { derive, limit, newPassphrase } from "./auth";
import { encode, revoke } from "./security";

type Purpose = "verify" | "reset";
export const unavailable =
  "Email delivery is unavailable. Use a saved recovery code or try again later.";
export function configured() {
  return Boolean(
    process.env.BREVO_API_KEY?.trim() &&
    z.email().safeParse(process.env.THELA_MAIL_FROM).success,
  );
}
export async function deliverLink(
  email: string,
  purpose: Purpose,
  secret: string,
) {
  requireThat(configured(), unavailable);
  const title =
    purpose === "verify"
      ? "Verify your ThelaLive email"
      : "Reset your ThelaLive password";
  const url = "https://thelalive.vercel.app/#" + purpose + "=" + secret;
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(9000),
    headers: {
      "api-key": process.env.BREVO_API_KEY!,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { name: "ThelaLive", email: process.env.THELA_MAIL_FROM },
      to: [{ email }],
      subject: title,
      textContent: [
        title,
        "",
        url,
        "",
        "Open this link within 15 minutes. Only enter credentials on https://thelalive.vercel.app/. If you did not request this, ignore this email.",
      ].join("\n"),
    }),
  });
  requireThat(response.status === 201, unavailable);
}
export async function issueLink(
  db: Database,
  email: string,
  purpose: Purpose,
  owner?: string,
  send = deliverLink,
) {
  const secret = randomBytes(32).toString("hex"),
    hash = await digest(secret);
  const eligible = await db.transaction(async (tx) => {
    const user = (
      await tx.query<{ id: string; email_verified: boolean }>(
        "select id,email_verified from users where email=$1 and not disabled for update",
        [email],
      )
    ).rows[0];
    if (
      !user ||
      (purpose === "verify"
        ? user.id !== owner || user.email_verified
        : !user.email_verified)
    )
      return false;
    await tx.query("delete from email_links where expires<=$1", [Date.now()]);
    await tx.query("insert into email_links values($1,$2,$3,$4,$5)", [
      hash,
      user.id,
      email,
      purpose,
      Date.now() + 900000,
    ]);
    return true;
  });
  if (!eligible) return false;
  try {
    await limit(db, "mail-send", 240, 86400000);
    await send(email, purpose, secret);
    return true;
  } catch {
    await db.query("delete from email_links where fingerprint=$1", [hash]);
    throw new Rejected(unavailable);
  }
}
export async function emailLimit(
  db: Database,
  email: string,
  purpose: Purpose,
) {
  await limit(db, "mail:" + purpose + ":" + (await digest(email)), 3, 900000);
}
export async function consumeLink(db: Database, fields: Fields) {
  const purpose = z.enum(["verify", "reset"]).parse(fields.purpose);
  const hash = await digest(
    z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .parse(fields.secret),
  );
  const password =
    purpose === "reset"
      ? newPassphrase(fields.password)
      : z.string().min(12).max(128).parse(fields.password);
  const invalid = "Link invalid or expired. Request a new link.";
  await limit(db, "mail-use:" + hash, 6, 900000);
  await db.transaction(async (tx) => {
    const user = (
      await tx.query<{ id: string; password: string }>(
        `select u.id,u.password from users u join email_links l on l.owner=u.id and l.email=u.email
 where l.fingerprint=$1 and l.purpose=$2 and not u.disabled and u.email_verified=$3 for update of u`,
        [hash, purpose, purpose === "reset"],
      )
    ).rows[0];
    requireThat(user, invalid);
    const valid = await tx.query(
      "delete from email_links where fingerprint=$1 and expires>$2 returning owner",
      [hash, Date.now()],
    );
    requireThat(valid.rows.length, invalid);
    if (purpose === "verify") {
      const [salt, stored] = user.password.split(":");
      requireThat(
        timingSafeEqual(
          await derive(password, salt),
          Buffer.from(stored, "hex"),
        ),
        "Current password incorrect",
      );
      await tx.query("update users set email_verified=true where id=$1", [
        user.id,
      ]);
      await tx.query("delete from email_links where owner=$1", [user.id]);
      await tx.query("insert into audit(actor,detail,stamp) values($1,$2,$3)", [
        user.id,
        "Email verified",
        Date.now(),
      ]);
    } else {
      await tx.query("update users set password=$2 where id=$1", [
        user.id,
        await encode(password),
      ]);
      await revoke(tx, user.id, "Password reset by email");
    }
  });
}
