import { handle } from "@/lib/http";
import { q } from "@/lib/db";
import { updateSetting } from "@/lib/mutations";
export const dynamic = "force-dynamic";
export const GET = () => handle(async () => ({
  settings: await q("select key, value::float as value, label, kind from settings order by kind desc, key"),
  targets: await q("select target_id, to_char(effective_at at time zone 'Asia/Kolkata','YYYY-MM-DD HH24:MI') effective_at, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr, target_version from targets order by effective_at"),
}));
export const PATCH = (req: Request) => handle(async () => { const { key, value } = await req.json(); return updateSetting(key, Number(value)); });
