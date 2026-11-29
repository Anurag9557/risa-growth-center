/** All writes go through here so the UI and the copilot share validation + change logging. */
import { z } from "zod";
import { q, tx, logChange } from "./db";
import { DATA_TABLES } from "./tables";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const TaskInput = z.object({
  title: z.string().min(3).max(200),
  description: z.string().max(2000).optional().nullable(),
  campaign_id: z.string().optional().nullable(),
  initiative_id: z.number().int().optional().nullable(),
  owner_name: z.string().max(100).optional().nullable(),
  due_date: date.optional().nullable(),
  status: z.enum(["todo", "in_progress", "blocked", "done"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  source: z.enum(["manual", "ai_copilot", "seed"]).optional(),
});

function setClause(obj: Record<string, unknown>, start = 1) {
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined);
  return { sql: keys.map((k, i) => `${k} = $${i + start}`).join(", "), values: keys.map((k) => obj[k]) };
}

export async function createTask(input: unknown) {
  const t = TaskInput.parse(input);
  const [row] = await q(
    `insert into tasks (title, description, campaign_id, initiative_id, owner_name, due_date, status, priority, source)
     values ($1,$2,$3,$4,$5,$6,coalesce($7,'todo'),coalesce($8,'medium'),coalesce($9,'manual')) returning *`,
    [t.title, t.description ?? null, t.campaign_id || null, t.initiative_id ?? null, t.owner_name ?? null, t.due_date ?? null, t.status ?? null, t.priority ?? null, t.source ?? null]);
  await logChange("task", String(row.task_id), "create", t);
  return row;
}

export async function updateTask(id: number, input: unknown) {
  const t = TaskInput.partial().parse(input);
  const { sql, values } = setClause(t);
  if (!sql) throw new Error("Nothing to update");
  const [row] = await q(`update tasks set ${sql}, updated_at = now() where task_id = $${values.length + 1} returning *`, [...values, id]);
  if (!row) throw new Error(`Task ${id} not found`);
  await logChange("task", String(id), "update", t);
  return row;
}

export async function deleteTask(id: number) {
  await q("delete from tasks where task_id = $1", [id]);
  await logChange("task", String(id), "delete", {});
}

export const CampaignPatch = z.object({
  status: z.enum(["active", "paused", "stopped"]).optional(),
  planned_budget_inr: z.number().int().min(0).optional().nullable(),
  owner_name: z.string().max(100).optional(),
  notes: z.string().max(2000).optional().nullable(),
});
export async function updateCampaign(id: string, input: unknown) {
  const p = CampaignPatch.parse(input);
  const { sql, values } = setClause(p);
  if (!sql) throw new Error("Nothing to update");
  const [row] = await q(`update campaigns set ${sql}, updated_at = now() where campaign_id = $${values.length + 1} returning *`, [...values, id]);
  if (!row) throw new Error(`Campaign ${id} not found`);
  await logChange("campaign", id, "update", p);
  return row;
}

const nonneg = z.number().int().min(0);
export const DailyPatch = z.object({
  impressions: nonneg.optional(), clicks: nonneg.optional(), reported_reach: nonneg.optional(),
  landing_page_sessions: nonneg.optional(), registration_starts: nonneg.optional(),
  marketing_spend_inr: z.number().int().optional(), // negative = vendor credit (allowed in source)
});
export async function upsertDaily(campaignId: string, day: string, input: unknown) {
  date.parse(day);
  const p = DailyPatch.parse(input);
  const existing = await q<{ activity_id: string }>("select activity_id from daily_marketing where campaign_id=$1 and activity_date=$2 order by activity_id limit 1", [campaignId, day]);
  if (existing.length) {
    const { sql, values } = setClause(p);
    if (!sql) throw new Error("Nothing to update");
    const [row] = await q(`update daily_marketing set ${sql}, edited = true where activity_id = $${values.length + 1} returning *`, [...values, existing[0].activity_id]);
    await logChange("daily_marketing", existing[0].activity_id, "update", { campaign_id: campaignId, day, ...p });
    return row;
  }
  const id = `AD-${campaignId}-${day.slice(5, 7)}${day.slice(8, 10)}-M`;
  const [row] = await q(
    `insert into daily_marketing (activity_id, campaign_id, activity_date, impressions, clicks, reported_reach, landing_page_sessions, registration_starts, marketing_spend_inr, platform, edited)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'manual entry',true) returning *`,
    [id, campaignId, day, p.impressions ?? 0, p.clicks ?? 0, p.reported_reach ?? 0, p.landing_page_sessions ?? 0, p.registration_starts ?? 0, p.marketing_spend_inr ?? 0]);
  await logChange("daily_marketing", String(row.activity_id), "create", { campaign_id: campaignId, day, ...p });
  return row;
}

export const InitiativePatch = z.object({
  status: z.enum(["planned", "testing", "scaling", "changed", "stopped"]).optional(),
  budget_inr: nonneg.optional(), expected_attendees: z.number().int().optional(),
  owner_name: z.string().max(100).optional(), scale_rule: z.string().max(500).optional(), stop_rule: z.string().max(500).optional(),
});
export async function updateInitiative(id: number, input: unknown) {
  const p = InitiativePatch.parse(input);
  const { sql, values } = setClause(p);
  if (!sql) throw new Error("Nothing to update");
  const [row] = await q(`update initiatives set ${sql}, updated_at = now() where initiative_id = $${values.length + 1} returning *`, [...values, id]);
  await logChange("initiative", String(id), "update", p);
  return row;
}

export async function updateSetting(key: string, value: number) {
  z.number().finite().parse(value);
  const [row] = await q("update settings set value = $1 where key = $2 returning *", [value, key]);
  if (!row) throw new Error(`Unknown setting ${key}`);
  await logChange("setting", key, "update", { value });
  return row;
}

export const TargetPatch = z.object({
  identified_external_people_goal: nonneg.optional(), registration_goal: nonneg.optional(),
  unique_external_visitors_goal: nonneg.optional(), marketing_budget_inr: nonneg.optional(),
});
export async function updateTarget(id: number, input: unknown) {
  const p = TargetPatch.parse(input);
  const { sql, values } = setClause(p);
  if (!sql) throw new Error("Nothing to update");
  const [row] = await q(`update targets set ${sql} where target_id = $${values.length + 1} returning *`, [...values, id]);
  await logChange("target", String(id), "update", p);
  return row;
}

/** Restore every table from the pristine snapshot taken at seed time. */
export async function resetToOriginal() {
  await tx(async (c) => {
    await c.query(`truncate ${DATA_TABLES.map((t) => "public." + t).join(",")} restart identity cascade`);
    for (const t of DATA_TABLES) await c.query(`insert into public.${t} select * from pristine.${t}`);
    for (const [t, col] of [["tasks", "task_id"], ["initiatives", "initiative_id"], ["targets", "target_id"], ["change_log", "change_id"]])
      await c.query(`select setval(pg_get_serial_sequence('public.${t}','${col}'), coalesce((select max(${col}) from public.${t}),0)+1, false)`);
    await logChange("database", null, "reset_to_original", {}, c);
  });
}
