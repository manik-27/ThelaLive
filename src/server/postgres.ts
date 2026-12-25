import { Pool, type PoolClient } from "pg";
import type { Database, Transaction } from "../market/sql";

function queries(client: Pool | PoolClient) {
  return {
    async query<T>(sql: string, params: unknown[] = []) {
      const result = await client.query(sql, params);
      return { rows: result.rows as T[], affectedRows: result.rowCount ?? 0 };
    },
  };
}
export function postgres(url: string): Database {
  const endpoint = new URL(url);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname);
  if (!local) endpoint.searchParams.set("sslmode", "verify-full");
  const pool = new Pool({
    connectionString: endpoint.href,
    max: 4,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
    allowExitOnIdle: true,
  });
  pool.on("error", () => console.warn("Idle PostgreSQL connection dropped"));
  return {
    ...queries(pool),
    close: () => pool.end(),
    async transaction<T>(work: (tx: Transaction) => Promise<T>) {
      const client = await pool.connect();
      let discard = false;
      try {
        await client.query("BEGIN");
        const result = await work({
          ...queries(client),
          exec: (sql) => client.query(sql),
        });
        await client.query("COMMIT");
        return result;
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {
          discard = true;
        }
        throw error;
      } finally {
        client.release(discard);
      }
    },
  };
}
