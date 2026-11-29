import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { isSeeded, seed } from "@/lib/seed";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
/**
 * One-time setup for a fresh database: creates tables and loads the original dataset.
 * Refuses to run once the database is set up (use Settings > Reset to original data instead).
 */
export async function GET() {
  const c = await pool().connect();
  try {
    if (await isSeeded(c)) return NextResponse.json({ ok: true, message: "Already set up. Nothing changed." });
    await c.query("begin");
    const log = await seed(c);
    await c.query("commit");
    return NextResponse.json({ ok: true, message: "Database created and original data loaded.", log });
  } catch (e: any) {
    await c.query("rollback").catch(() => {});
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  } finally {
    c.release();
  }
}
