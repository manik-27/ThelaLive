import { database } from "../src/server/database";
async function main() {
  const email = process.argv[2]?.toLowerCase();
  if (!email) throw Error("Supply an existing account email");
  const db = await database();
  try {
    await db.transaction(async (tx) => {
      const r = await tx.query<{ id: string }>(
        "update users set role='admin' where email=$1 and role='customer' returning id",
        [email],
      );
      if (!r.rows.length) throw Error("Existing customer required");
      await tx.query("delete from recovery_codes where owner=$1", [
        r.rows[0].id,
      ]);
      await tx.query("delete from sessions where owner=$1", [r.rows[0].id]);
      await tx.query(
        "insert into audit(actor,detail,stamp) values($1,'Local administrator provisioned',$2)",
        [r.rows[0].id, Date.now()],
      );
    });
  } finally {
    await db.close();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
