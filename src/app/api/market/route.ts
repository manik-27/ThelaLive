import { NextRequest, NextResponse } from "next/server";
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
    const result = await db.transaction(async (tx) => {
      const me = await actor(tx, token);
      if (!me) return reply({ error: "Sign in required" }, 401);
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
      if (action === "product" && me.role === "vendor" && fields.picture)
        fields.picture = await photo(fields.picture);
      if (action === "complaint" && me.role === "customer" && fields.evidence)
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
