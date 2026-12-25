export interface Query {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: T[]; affectedRows?: number }>;
}
export interface Transaction extends Query {
  exec(sql: string): Promise<unknown>;
}
export interface Database extends Query {
  transaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
