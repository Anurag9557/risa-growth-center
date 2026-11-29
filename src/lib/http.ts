import { NextResponse } from "next/server";
import { ZodError } from "zod";
export async function handle(fn: () => Promise<unknown>) {
  try {
    return NextResponse.json(await fn());
  } catch (e: any) {
    const status = e instanceof ZodError ? 400 : /not found|Unknown|Nothing to update/.test(e?.message) ? 404 : 500;
    console.error(e);
    return NextResponse.json({ error: e instanceof ZodError ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : e?.message ?? "Error" }, { status });
  }
}
