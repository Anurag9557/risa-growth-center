import { handle } from "@/lib/http";
import { timeSeries } from "@/lib/metrics";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => handle(() => { const p = new URL(req.url).searchParams; return timeSeries(p.get("campaign") || null, p.get("date")); });
