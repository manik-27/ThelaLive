import type { Database } from "../market/sql";
import { postgres } from "./postgres";
import { PGlite } from "@electric-sql/pglite";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
const globalDB = globalThis as typeof globalThis & {
  thelaDatabase?: Promise<Database>;
};
async function localDatabase() {
  if (process.env.VERCEL) throw Error("Missing hosted database configuration");
  const root = process.env.THELA_DATA_DIR || path.resolve(".thelalive");
  await mkdir(root, { recursive: true, mode: 0o700 });
  return new PGlite(root);
}
async function open() {
  const url =
    process.env.THELA_DATA_DIR && !process.env.VERCEL
      ? undefined
      : process.env.THELA_DATABASE_URL;
  const db: Database = url ? postgres(url) : await localDatabase();
  try {
    await db.transaction(async (tx) => {
      if (url) await tx.query("select pg_advisory_xact_lock(78142017)");
      await tx.exec(
        "create table if not exists migrations(version int primary key)",
      );
      if (
        !(await tx.query("select version from migrations where version=1")).rows
          .length
      ) {
        await tx.exec(
          await readFile(path.resolve("db/001-market.sql"), "utf8"),
        );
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
      if (
        !(await tx.query("select version from migrations where version=3")).rows
          .length
      ) {
        await tx.exec(
          await readFile(path.resolve("db/003-recovery.sql"), "utf8"),
        );
        await tx.exec("insert into migrations values(3)");
      }
      if (
        !(await tx.query("select version from migrations where version=4")).rows
          .length
      ) {
        await tx.exec(await readFile(path.resolve("db/004-email.sql"), "utf8"));
        await tx.exec("insert into migrations values(4)");
      }
      if (
        !(await tx.query("select version from migrations where version=5")).rows
          .length
      ) {
        await tx.exec(await readFile(path.resolve("db/005-needs.sql"), "utf8"));
        await tx.exec("insert into migrations values(5)");
      }
      if (
        !(await tx.query("select version from migrations where version=6")).rows
          .length
      ) {
        await tx.exec(
          await readFile(path.resolve("db/006-market.sql"), "utf8"),
        );
        await tx.exec("insert into migrations values(6)");
      }
      if(!(await tx.query("select version from migrations where version=7")).rows.length){
       await tx.exec(await readFile(path.resolve("db/007-lists.sql"),"utf8"));
       await tx.exec("insert into migrations values(7)");
      }
    });
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}
export function database() {
  return (globalDB.thelaDatabase ??= open().catch((e) => {
    delete globalDB.thelaDatabase;
    throw e;
  }));
}
