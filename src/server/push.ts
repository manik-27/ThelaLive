import * as push from "web-push";
import { z } from "zod";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { digest, requireThat } from "../market/service";
export function allowedEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      ((url.hostname === "fcm.googleapis.com" &&
        /^\/(fcm\/send|wp)\//.test(url.pathname)) ||
        (url.hostname === "updates.push.services.mozilla.com" &&
          url.pathname.startsWith("/wpush/")) ||
        (url.hostname === "web.push.apple.com" && url.pathname.length > 1))
    );
  } catch {
    return false;
  }
}
export async function keypair(tx: Transaction) {
  let pair = (
    await tx.query<{ public_key: string; private_key: string }>(
      "select * from push_keys where id=1",
    )
  ).rows[0];
  if (!pair) {
    const k = push.generateVAPIDKeys();
    await tx.query("insert into push_keys values(1,$1,$2)", [
      k.publicKey,
      k.privateKey,
    ]);
    pair = { public_key: k.publicKey, private_key: k.privateKey };
  }
  return pair;
}
export async function subscribe(tx: Transaction, token: string, raw: unknown) {
  const data = z
    .object({
      endpoint: z.string().max(2048),
      keys: z.object({
        p256dh: z.string().regex(/^[\w-]{87}$/),
        auth: z.string().regex(/^[\w-]{22}$/),
      }),
    })
    .parse(raw);
  requireThat(allowedEndpoint(data.endpoint), "Unsupported push service");
  const session = await digest(token);
  await tx.query("delete from subscriptions where session=$1", [session]);
  await tx.query(
    "insert into subscriptions select $1,$2,$3,coalesce(max(id),0) from notes on conflict(endpoint) do nothing",
    [data.endpoint, session, JSON.stringify(data.keys)],
  );
}
let sending = false;
export async function deliver(db: PGlite, send = push.sendNotification) {
  if (sending || !process.env.THELA_PUSH_CONTACT) return;
  sending = true;
  try {
    const deliveries = (
      await db.query<{
        endpoint: string;
        keys: { p256dh: string; auth: string };
        cursor: number;
        latest: number;
        public_key: string;
        private_key: string;
      }>(
        `select b.endpoint,b.keys,b.cursor,max(n.id) latest,k.public_key,k.private_key from subscriptions b join sessions s on s.token=b.session join users u on u.id=s.owner join notes n on n.owner=s.owner and n.id>b.cursor cross join push_keys k where not u.disabled and s.expires>$1 group by b.endpoint,k.id limit 10`,
        [Date.now()],
      )
    ).rows;
    await Promise.all(
      deliveries.map(async (d) => {
        try {
          await send(
            { endpoint: d.endpoint, keys: d.keys },
            JSON.stringify({
              title: "ThelaLive",
              body: "You have a new market update.",
            }),
            {
              TTL: 600,
              timeout: 3000,
              vapidDetails: {
                subject: process.env.THELA_PUSH_CONTACT!,
                publicKey: d.public_key,
                privateKey: d.private_key,
              },
            },
          );
          await db.query(
            "update subscriptions set cursor=$2 where endpoint=$1 and cursor=$3",
            [d.endpoint, d.latest, d.cursor],
          );
        } catch (e) {
          if ([404, 410].includes((e as { statusCode: number }).statusCode))
            await db.query("delete from subscriptions where endpoint=$1", [
              d.endpoint,
            ]);
        }
      }),
    );
  } finally {
    sending = false;
  }
}
