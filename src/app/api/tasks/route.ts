import { handle } from "@/lib/http";
import { q } from "@/lib/db";
import { createTask } from "@/lib/mutations";
export const dynamic = "force-dynamic";
export const GET = () => handle(() => q(`select t.*, to_char(t.due_date,'YYYY-MM-DD') due_date, c.campaign_name, i.name initiative_name
  from tasks t left join campaigns c using (campaign_id) left join initiatives i using (initiative_id) order by t.status='done', t.due_date nulls last, t.task_id`));
export const POST = (req: Request) => handle(async () => createTask(await req.json()));
