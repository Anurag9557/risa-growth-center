import { handle } from "@/lib/http";
import { q } from "@/lib/db";
import { upsertDaily } from "@/lib/mutations";
export const dynamic = "force-dynamic";
type P = { params: Promise<{ id: string }> };
export const GET = (_: Request, { params }: P) => handle(async () => q(
  `select activity_id, to_char(activity_date,'YYYY-MM-DD') activity_date, impressions, clicks, reported_reach, landing_page_sessions,
          registration_starts, marketing_spend_inr, platform, edited from daily_marketing where campaign_id=$1 order by activity_date desc, activity_id`, [(await params).id]));
// body: { day: 'YYYY-MM-DD', ...fields }
export const POST = (req: Request, { params }: P) => handle(async () => { const { day, ...rest } = await req.json(); return upsertDaily((await params).id, day, rest); });
