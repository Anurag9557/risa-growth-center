import { Pool, PoolClient } from "pg";

const g = globalThis as unknown as { _pool?: Pool };
export function pool(): Pool {
  if (!g._pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    const local = /localhost|127\.0\.0\.1/.test(url);
    g._pool = new Pool({ connectionString: url, max: 5, ssl: local ? false : { rejectUnauthorized: false } });
  }
  return g._pool;
}

export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await pool().query(sql, params);
  return r.rows as T[];
}

export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    const out = await fn(c);
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}

export async function logChange(entity: string, entityId: string | null, action: string, detail: unknown, c?: PoolClient) {
  const sql = "insert into change_log (entity, entity_id, action, detail) values ($1,$2,$3,$4)";
  const params = [entity, entityId, action, JSON.stringify(detail ?? {})];
  if (c) await c.query(sql, params); else await q(sql, params);
}
