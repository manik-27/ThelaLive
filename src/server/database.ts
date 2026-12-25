import { PGlite } from "@electric-sql/pglite";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
const globalDB = globalThis as typeof globalThis & {
  thelaDatabase?: Promise<PGlite>;
};
async function open() {
  const root = process.env.THELA_DATA_DIR || path.resolve(".thelalive");
  await mkdir(root, { recursive: true, mode: 0o700 });
  const db = new PGlite(root);
  await db.transaction(async (tx) => {
    await tx.exec(
      "create table if not exists migrations(version int primary key)",
    );
    if (
      !(await tx.query("select version from migrations where version=1")).rows
        .length
    ) {
      await tx.exec(await readFile(path.resolve("db/001-market.sql"), "utf8"));
      await tx.exec("insert into migrations values(1)");
    }
    if (
      !(await tx.query("select version from migrations where version=2")).rows
        .length
    ) {
      await tx.exec(
        await readFile(path.resolve("db/002-preferences.sql"), "utf8"),
      );
      await tx.exec("insert into migrations values(2)");
    }
  });
  return db;
}
export function database() {
  return (globalDB.thelaDatabase ??= open().catch((e) => {
    delete globalDB.thelaDatabase;
    throw e;
  }));
}
