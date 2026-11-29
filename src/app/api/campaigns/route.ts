import { handle } from "@/lib/http";
import { q } from "@/lib/db";
export const dynamic = "force-dynamic";
export const GET = () => handle(() => q("select * from campaigns order by campaign_id"));
