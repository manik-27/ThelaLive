import {
  configured,
  consumeLink,
  issueLink,
  emailLimit,
  unavailable,
} from "@/server/mail";
import { after, NextRequest, NextResponse } from "next/server";
import { catalog } from "@/market/catalog";
import { database } from "@/server/database";
import { authenticate, actor, limit } from "@/server/auth";
import { snapshot, command, digest, expire, Rejected } from "@/market/service";
import { keypair, subscribe, deliver } from "@/server/push";
import { secureAccount, recover } from "@/server/security";
import { photo } from "@/server/photo";
import type { Fields } from "@/market/model";
import { z } from "zod";
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function handle(req: NextRequest, post: boolean) {
  try {
    if (
      post &&
      (req.headers.get("origin") !==
        (process.env.THELA_ORIGIN ||
          req.nextUrl.protocol + "//" + req.headers.get("host")) ||
        !req.headers.get("content-type")?.startsWith("application/json"))
    )
      return reply({ error: "Origin rejected" }, 403);
    let action = "read";
    let fields: Fields = {};
    if (post) {
      const reader = req.body?.getReader();
      if (!reader) return reply({ error: "Empty request" }, 400);
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.length;
        if (size > 200000) {
          await reader.cancel();
          return reply({ error: "Request too large" }, 413);
        }
        chunks.push(part.value);
      }
      const body = z
        .object({
          action: z.string().max(32),
          fields: z
            .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
            .default({}),
        })
        .parse(JSON.parse(Buffer.concat(chunks).toString()));
      action = body.action;
      fields = body.fields;
    }
    const db = await database(),
      token = req.cookies.get("thela_session")?.value || "";
    if (post && action === "emailLink") {
      await consumeLink(db, fields);
      const res = reply({
        message:
          fields.purpose === "verify"
            ? "Email verified."
            : "Password reset. Sign in and generate fresh recovery codes.",
      });
      if (fields.purpose === "reset") res.cookies.delete("thela_session");
      return res;
    }
    if (post && action === "requestReset") {
      const email = z.email().max(254).parse(fields.email).toLowerCase();
      if (!configured()) return reply({ error: unavailable }, 503);
      await emailLimit(db, email, "reset");
      after(async () => {
        try {
          await issueLink(db, email, "reset");
        } catch {
          console.warn("Email reset delivery failed");
        }
      });
      return reply({
        message:
          "If this email is verified, check your inbox and spam folder for a 15-minute reset link.",
      });
    }
    if (post && action === "requestVerification") {
      const me = await db.transaction((tx) => actor(tx, token));
      if (!me?.email) return reply({ error: "Sign in required" }, 401);
      if (me.email_verified)
        return reply({ message: "Email already verified." });
      if (!configured()) return reply({ error: unavailable }, 503);
      await emailLimit(db, me.email, "verify");
      if (!(await issueLink(db, me.email, "verify", me.id)))
        return reply({ error: "Refresh your profile and try again." }, 409);
      return reply({
        message:
          "Check your inbox for a verification link. It expires in 15 minutes.",
      });
    }
    if (post && ["credentials", "codes", "recover"].includes(action)) {
      const data =
        action === "recover"
          ? await recover(db, fields)
          : await secureAccount(db, token, action, fields);
      const res = reply(data ?? { message: "Password reset" });
      res.cookies.delete("thela_session");
      return res;
    }
    if (post && ["register", "login"].includes(action)) {
      const session = await authenticate(db, action, fields);
      if (action === "register" && configured()) {
        after(async () => {
          try {
            const me = await db.transaction((tx) => actor(tx, session));
            if (me?.email && !me.email.endsWith(".invalid")) {
              await emailLimit(db, me.email, "verify");
              await issueLink(db, me.email, "verify", me.id);
            }
          } catch {
            console.warn("Registration verification delivery failed");
          }
        });
      }
      const res = reply({ message: "Signed in" });
      res.cookies.set("thela_session", session, {
        httpOnly: true,
        sameSite: "strict",
        secure: (process.env.THELA_ORIGIN || req.nextUrl.origin).startsWith(
          "https://",
        ),
        path: "/",
        maxAge: 28800,
      });
      return res;
    }
    if (post && action === "logout") {
      await db.query("delete from sessions where token=$1", [
        await digest(token),
      ]);
      const res = reply({ message: "Signed out" });
      res.cookies.delete("thela_session");
      return res;
    }
    if (!token) return reply({ error: "Sign in required" }, 401);
    if (post) await limit(db, "write:" + (await digest(token)), 100, 60000);
    if (post && action === "complete") {
      const vendor = await db.transaction((tx) => actor(tx, token));
      if (vendor?.role !== "vendor")
        return reply({ error: "Vendor sign-in required" }, 403);
      await limit(db, "pickup-check:" + vendor.id, 10, 60000);
    }
    const result = await db.transaction(async (tx) => {
      const me = await actor(tx, token);
      if (!me) return reply({ error: "Sign in required" }, 401);
      if (!post && req.nextUrl.searchParams.get("view") === "catalog") {
        if (me.role !== "customer")
          return reply({ error: "Customer sign-in required" }, 403);
        const now = Date.now();
        await expire(tx, now);
        return reply({ listings: await catalog(tx, now) });
      }
      if (
        ["hold", "checkout", "request"].includes(action) &&
        !me.email_verified
      )
        return reply(
          {
            error:
              "Verify your email in Profile before reserving or requesting a visit.",
          },
          403,
        );
      if (action === "pushKey") {
        if (!process.env.THELA_PUSH_CONTACT)
          return reply(
            {
              error:
                "Browser push is unconfigured. In-app updates are available.",
            },
            409,
          );
        return reply({ key: (await keypair(tx)).public_key });
      }
      if (action === "push") {
        if (!process.env.THELA_PUSH_CONTACT)
          return reply({ error: "Push unavailable" }, 409);
        await subscribe(tx, token, JSON.parse(String(fields.subscription)));
        return reply({ message: "Subscribed" });
      }
      if (action === "unpush") {
        await tx.query("delete from subscriptions where session=$1", [
          await digest(token),
        ]);
        return reply({ message: "Removed" });
      }
      if (
        ["product", "lot"].includes(action) &&
        me.role === "vendor" &&
        fields.picture
      )
        fields.picture = await photo(fields.picture);
      if (
        ((action === "report" && me.role === "vendor") ||
          (action === "complaint" && me.role === "customer")) &&
        fields.evidence
      )
        fields.evidence = await photo(fields.evidence);
      const t = Date.now();
      await expire(tx, t);
      return reply(
        post
          ? { message: await command(tx, me, action, fields, t) }
          : await snapshot(tx, me, t),
      );
    });
    if (result.ok) await deliver(db).catch(() => undefined);
    return result;
  } catch (e) {
    if (e instanceof Rejected) return reply({ error: e.message }, 403);
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return reply({ error: "Check the form values" }, 400);
    return reply({ error: "Marketplace unavailable. Try again." }, 503);
  }
}
export const GET = (req: NextRequest) => handle(req, false);
export const POST = (req: NextRequest) => handle(req, true);
