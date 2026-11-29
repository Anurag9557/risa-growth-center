/**
 * Local seeding: DATABASE_URL=postgres://... npm run db:seed
 * (On a fresh deployment you can instead open /api/setup once.)
 */
import { Client } from "pg";
import { seed } from "../src/lib/seed";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL");
  const c = new Client({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false } });
  await c.connect();
  try {
    await c.query("begin");
    const log = await seed(c);
    await c.query("commit");
    console.log(log.join("\n"));
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    await c.end();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
