import { handle } from "@/lib/http";
import { q } from "@/lib/db";
export const dynamic = "force-dynamic";
export const GET = () => handle(() => q("select change_id, occurred_at, entity, entity_id, action, detail from change_log order by change_id desc limit 50"));
