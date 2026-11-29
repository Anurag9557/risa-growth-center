import { handle } from "@/lib/http";
import { q } from "@/lib/db";
export const dynamic = "force-dynamic";
// Hit daily by a Vercel cron (vercel.json) so a free Supabase project never pauses for inactivity.
export const GET = () => handle(async () => ({ ok: true, campaigns: Number((await q<{ n: string }>("select count(*) n from campaigns"))[0].n), at: new Date().toISOString() }));
