/**
 * Embedded AI Growth Analyst. The model never sees numbers except through these tools,
 * which read the live database on every call (so edited data is reflected immediately).
 * Writes are never executed by the model: it returns *proposals* that the user confirms in the UI.
 */
import OpenAI from "openai";
import type { ChatCompletionMessageParam, ChatCompletionTool } from "openai/resources/chat/completions";
import { pool, q } from "./db";
import { overview, campaignFunnel, asOfTs, timeSeries, getSettings, EVENT } from "./metrics";

export type Proposal =
  | { kind: "create_task"; id: string; reason: string; task: Record<string, unknown>; campaign_name?: string | null }
  | { kind: "update_campaign"; id: string; reason: string; campaign_id: string; patch: Record<string, unknown> };

const SCHEMA_DOC = `
Postgres tables (timestamps are timestamptz; event timezone Asia/Kolkata):
- campaigns(campaign_id, campaign_name, channel, target_audience, objective, owner_name, status[active|paused|stopped], planned_budget_inr [ASSUMED allocation, not source data], planned_start_at, planned_end_at, notes)
- daily_marketing(activity_id, campaign_id, activity_date date, impressions, clicks, reported_reach, landing_page_sessions, registration_starts, marketing_spend_inr [negative = vendor credit], platform, edited bool) -- anonymous event counts, NOT unique people
- people(person_id, person_name [not unique], person_type[external|internal|staff|test], first_seen_at, first_touch_source[campaign|walk_in|internal_registration|event_access], first_campaign_id)
- interactions(interaction_id, person_id, campaign_id, occurred_at, event_type[page_visit|brochure_download|registration_start|event_question_submitted|nurture_email_sent|nurture_email_opened|nurture_email_clicked|opted_out], detail)
- registrations(registration_id, person_id, campaign_id [acquisition source], registered_at)
- registration_history(history_id, registration_id, effective_at, status[interested|confirmed|cancelled|waitlisted]) -- use the latest version at/before the as-of time
- checkins(event_id, person_id, registration_id, campaign_id [null = unattributed walk-in], occurred_at, result[admitted|denied|pending], verification[verified|unverified], source[scanner|manual]) -- several rows can belong to one person
- targets(target_id, effective_at, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr, target_version)
- tasks(task_id, title, description, campaign_id, initiative_id, owner_name, due_date, status[todo|in_progress|blocked|done], priority, source, created_at, updated_at)
- initiatives(initiative_id, rank, name, concept, budget_inr, expected_attendees [model estimate], owner_name, status, primary_kpi, scale_rule, stop_rule, linked_campaign_ids text[])
- settings(key, value, label, kind[threshold|assumption])
- change_log(change_id, occurred_at, entity, entity_id, action, detail jsonb)
Convenience views (PREFER these; they already exclude internal/staff/test people):
- v_external_registrations(registration_id, person_id, campaign_id, campaign_name, registered_at, latest_status) -- ONE row per registration; latest_status is already the final status. Do NOT join registration_history for final-status questions (it has several versions per registration and would multiply counts). Only use registration_history for "status as of an earlier date", picking the latest version per registration_id at/before that time.
- v_verified_visitors(person_id, campaign_id, campaign_name, first_admitted_at) -- one row per distinct external verified visitor; campaign_id null = walk-in
SQL hygiene: count DISTINCT person_id for people and DISTINCT registration_id for registrations; sanity-check that per-campaign totals add up to the overview totals before answering.
Definitions: verified visitor = DISTINCT external person with result='admitted' AND verification='verified'. Registrations = DISTINCT external person_id. Exclude internal/staff/test people from attendee metrics.`;

export function systemPrompt(asOfDate: string) {
  return `You are the Growth Analyst & Copilot inside the CampusFest Growth Center (Challenge A: attendee growth).
The team is viewing data as of ${asOfDate} (end of day IST). Event: ${EVENT.name}, ${EVENT.start} to ${EVENT.end}. Source data covers ${EVENT.historyStart} to ${EVENT.historyEnd} and is synthetic.

Rules:
1. Every number you state must come from a tool result in THIS conversation. Never use outside or generic marketing knowledge for metrics. Call tools again when a question needs fresh numbers; data may have been edited since your last answer.
2. For arithmetic beyond trivial, use the calculate tool or SQL; show the formula briefly (e.g. "₹93,000 ÷ 340 = ₹274").
3. Judge targets strictly with target_status from get_overview: anything below 100% of a goal is NOT met and NOT "on track". Say "missed by N" (event over) or "behind by N" (pre-event), with the % of goal. Only call something on track if it meets or is projected to meet the goal. Lead with the visitor target (the primary goal), then registrations, identified people and budget. If get_overview returns spend_note (or a campaign has spend_posted_after_as_of_inr), say that spend and cost figures are a snapshot for that day and give the final figure too.
4. Separate EVIDENCE (observed in the data) from ASSUMPTIONS (planned_budget_inr per campaign, settings of kind 'assumption', initiative expected_attendees, projections). Label them.
5. Attribution is the recorded acquisition source only. Do not claim a campaign CAUSED incremental attendance; reach, impressions and email opens do not prove incremental visitors.
6. If the data cannot answer (e.g. demographics, colleges, cities, gender, ticket revenue, satisfaction, competitor events, sponsor money, anything after ${EVENT.historyEnd}), say so plainly, say what data would be needed, and offer the closest answer the data does support.
7. When recommending actions, tie each one to a metric and the team's thresholds (get_settings). Prefer: what to scale, change, stop, and why.
8. To turn a recommendation into work, call propose_task or propose_campaign_update. These do NOT change anything; the user must press Confirm. Never say a task was created until the user confirms.
9. Work efficiently: get_overview already contains every campaign's funnel, costs, rates, verified_attendees_per_1000_inr and recommendation, so use it for cross-campaign comparisons instead of calling get_campaign_detail per campaign. For several calculations, use ONE run_sql or calculate call, and call independent tools in parallel.
10. Be concise: lead with the answer, then the supporting numbers, then caveats. Use INR with ₹ and Indian digit grouping where natural.
${SCHEMA_DOC}`;
}

export const TOOLS: ChatCompletionTool[] = [
  fn("get_overview", "Headline KPIs vs targets, full funnel, budget, projection and per-campaign scorecard with scale/change/stop recommendation and bottleneck, as of a date.", { date: dateParam() }),
  fn("get_campaign_detail", "Full metrics for one campaign plus its open tasks and last 14 days of activity.", { campaign: { type: "string", description: "campaign_id (C01) or name" }, date: dateParam() }, ["campaign"]),
  fn("get_trend", "Weekly trend (spend, clicks, new registrations, cumulative registrations/visitors) overall or for one campaign.", { campaign: { type: "string", description: "optional campaign_id or name" }, date: dateParam() }),
  fn("list_tasks", "List tasks, optionally filtered.", { status: { type: "string" }, campaign: { type: "string" }, owner: { type: "string" } }),
  fn("list_initiatives", "The five ranked strategy bets with budget, expected contribution (model estimate), status and scale/stop rules.", {}),
  fn("get_settings", "Decision thresholds (scale/change/stop) and modelling assumptions.", {}),
  fn("recent_changes", "Recent edits to data, tasks, campaigns and settings (what changed and when).", { limit: { type: "integer" } }),
  fn("run_sql", "Run ONE read-only SELECT against the live database for questions the other tools do not cover. Max 200 rows returned. Use DISTINCT person_id for people counts.", { query: { type: "string" } }, ["query"]),
  fn("calculate", "Evaluate an arithmetic expression exactly, e.g. '(93000/340) - (31000/385)'.", { expression: { type: "string" } }, ["expression"]),
  fn("propose_task", "Propose a task for the user to confirm. Does not create anything by itself.", {
    title: { type: "string" }, description: { type: "string" }, campaign: { type: "string", description: "campaign NAME exactly as shown in tool results, e.g. 'Creator Partners' (optional)" }, initiative_id: { type: "integer" },
    owner_name: { type: "string" }, due_date: { type: "string", description: "YYYY-MM-DD" }, priority: { type: "string", enum: ["low", "medium", "high"] },
    reason: { type: "string", description: "data-backed reason shown to the user" },
  }, ["title", "reason"]),
  fn("propose_campaign_update", "Propose changing a campaign's status or planned budget, for the user to confirm.", {
    campaign: { type: "string", description: "campaign NAME exactly as shown in tool results, e.g. 'Paid Social'" }, status: { type: "string", enum: ["active", "paused", "stopped"] }, planned_budget_inr: { type: "integer" }, reason: { type: "string" },
  }, ["campaign", "reason"]),
];

function fn(name: string, description: string, properties: Record<string, unknown>, required: string[] = []): ChatCompletionTool {
  return { type: "function", function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } } };
}
function dateParam() { return { type: "string", description: `YYYY-MM-DD as-of date; omit for the dashboard's current date` }; }

async function resolveCampaign(v?: string | null) {
  if (!v) return null;
  const rows = await q<{ campaign_id: string }>("select campaign_id from campaigns where campaign_id ilike $1 or campaign_name ilike $1 or campaign_name ilike $2 or channel ilike $1 limit 1", [v, `%${v}%`]);
  if (!rows.length) throw new Error(`No campaign matches "${v}". Known campaigns: ${(await q<{ campaign_name: string }>("select campaign_name from campaigns")).map((r) => r.campaign_name).join(", ")}`);
  return rows[0].campaign_id;
}

const round = (o: any): any => Array.isArray(o) ? o.map(round) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round(v)])) : typeof o === "number" && !Number.isInteger(o) ? Math.round(o * 10000) / 10000 : o;

export async function runTool(name: string, args: any, ctx: { date: string; proposals: Proposal[] }) {
  const date = args.date || ctx.date;
  switch (name) {
    case "get_overview": {
      const o = await overview(date);
      return round({
        as_of: o.as_of, event_over: o.event_over, totals: o.totals, target: o.target, funnel: o.funnel, budget: o.budget,
        target_status: o.target_status,
        projected_verified_visitors: o.projected_visitors, projection_note: o.event_over ? "Event finished: actual is final." : "ASSUMPTION: visitors so far + confirmed registrants not yet checked in × assumed_show_rate; excludes walk-ins.",
        confirmed_no_shows: o.confirmed_no_shows, averages: o.averages, thresholds: o.settings,
        spend_note: o.spend_note,
        bottleneck_note: "bottleneck.vs_average is a relative gap (e.g. -0.27 = 27% below the average rate); use gap_in_percentage_points when talking about points.",
        campaigns: o.campaigns.map((c: any) => ({
          campaign_id: c.campaign_id, campaign: c.campaign_name, status: c.campaign_status, owner: c.owner_name, spend_inr: c.spend_inr,
          spend_posted_after_as_of_inr: c.spend_posted_after_as_of_inr || undefined,
          assumed_budget_inr: c.planned_budget_inr, identified: c.identified_people, registrations: c.registrations, confirmed: c.confirmed,
          attended: c.attended, reg_rate: c.reg_rate, show_rate: c.show_rate, cost_per_registration: c.cost_per_registration,
          cost_per_attendee: c.cost_per_attendee, verified_attendees_per_1000_inr: c.spend_inr > 0 ? (c.attended / c.spend_inr) * 1000 : null, opt_out_rate: c.opt_out_rate, recommendation: c.recommendation, bottleneck: c.bottleneck,
        })),
      });
    }
    case "get_campaign_detail": {
      const id = await resolveCampaign(args.campaign);
      const all = await campaignFunnel(asOfTs(date));
      const c = all.find((x) => x.campaign_id === id);
      const tasks = await q("select task_id, title, status, owner_name, due_date from tasks where campaign_id=$1 order by due_date nulls last", [id]);
      const daily = await q(`select to_char(activity_date,'YYYY-MM-DD') as "day", impressions, clicks, landing_page_sessions, registration_starts, marketing_spend_inr, edited
                               from daily_marketing where campaign_id=$1 and activity_date <= $2::date order by activity_date desc limit 14`, [id, date || EVENT.historyEnd]);
      const meta = await q("select target_audience, objective, notes from campaigns where campaign_id=$1", [id]);
      return round({ ...c, ...meta[0], tasks, last_14_days: daily });
    }
    case "get_trend": {
      const id = await resolveCampaign(args.campaign);
      const s = await timeSeries(id, date);
      const weeks: Record<string, any> = {};
      for (const d of s as any[]) {
        const dt = new Date(d.day + "T00:00:00Z"); const mon = new Date(dt); mon.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7));
        const k = mon.toISOString().slice(0, 10);
        const w = (weeks[k] ??= { week_starting: k, spend_inr: 0, clicks: 0, new_registrations: 0 });
        w.spend_inr += d.spend_inr; w.clicks += d.clicks; w.new_registrations += d.registrations;
        w.cumulative_registrations = d.cumulative_registrations; w.cumulative_visitors = d.cumulative_visitors;
      }
      return { campaign_id: id ?? "all", weeks: Object.values(weeks) };
    }
    case "list_tasks": {
      const id = args.campaign ? await resolveCampaign(args.campaign) : null;
      return q(`select t.task_id, t.title, t.status, t.priority, t.owner_name, to_char(t.due_date,'YYYY-MM-DD') due_date, c.campaign_name, t.initiative_id, t.source
                  from tasks t left join campaigns c using (campaign_id)
                 where ($1::text is null or t.status=$1) and ($2::text is null or t.campaign_id=$2) and ($3::text is null or t.owner_name ilike '%'||$3||'%')
                 order by t.due_date nulls last limit 100`, [args.status ?? null, id, args.owner ?? null]);
    }
    case "list_initiatives": return q("select * from initiatives order by rank");
    case "get_settings": return getSettings().then(async () => q("select key, value::float, label, kind from settings order by kind, key"));
    case "recent_changes": return q("select occurred_at, entity, entity_id, action, detail from change_log order by change_id desc limit $1", [Math.min(Number(args.limit) || 20, 50)]);
    case "run_sql": return readOnlySql(String(args.query || ""));
    case "calculate": return calculate(String(args.expression || ""));
    case "propose_task": {
      const id = `p${ctx.proposals.length + 1}-${Date.now().toString(36)}`;
      const campaign_id = args.campaign ? await resolveCampaign(args.campaign) : null;
      const campaign_name = campaign_id ? (await q<{ campaign_name: string }>("select campaign_name from campaigns where campaign_id=$1", [campaign_id]))[0]?.campaign_name : null;
      const task = { title: args.title, description: args.description ?? null, campaign_id, initiative_id: args.initiative_id ?? null, owner_name: args.owner_name ?? null, due_date: args.due_date ?? null, priority: args.priority ?? "medium", source: "ai_copilot" };
      ctx.proposals.push({ kind: "create_task", id, reason: args.reason, task, campaign_name } as Proposal);
      return { proposal_id: id, status: "awaiting user confirmation in the UI", task, campaign_name };
    }
    case "propose_campaign_update": {
      const id = `p${ctx.proposals.length + 1}-${Date.now().toString(36)}`;
      const campaign_id = await resolveCampaign(args.campaign);
      const patch: Record<string, unknown> = {};
      if (args.status) patch.status = args.status;
      if (args.planned_budget_inr != null) patch.planned_budget_inr = args.planned_budget_inr;
      ctx.proposals.push({ kind: "update_campaign", id, reason: args.reason, campaign_id: campaign_id!, patch });
      return { proposal_id: id, status: "awaiting user confirmation in the UI", campaign_id, patch };
    }
    default: throw new Error(`Unknown tool ${name}`);
  }
}

export async function readOnlySql(query: string) {
  const sql = query.trim().replace(/;\s*$/, "");
  if (!/^(select|with)\b/i.test(sql) || sql.includes(";")) throw new Error("Only a single SELECT/WITH statement is allowed.");
  const c = await pool().connect();
  try {
    await c.query("begin read only");
    await c.query("set local statement_timeout = 5000");
    const r = await c.query(`select * from (${sql}) _q limit 201`);
    return { row_count: Math.min(r.rowCount ?? 0, 200), truncated: (r.rowCount ?? 0) > 200, rows: round(r.rows.slice(0, 200)) };
  } finally {
    await c.query("rollback").catch(() => {});
    c.release();
  }
}

export async function calculate(expression: string) {
  if (!/^[\d\s+\-*/().,%]+$/.test(expression)) throw new Error("Only numbers and + - * / ( ) are allowed.");
  const expr = expression.replace(/,/g, "").replace(/%/g, "/100").replace(/\d+(\.\d+)?/g, (m) => `${m}::numeric`);
  const r = await readOnlySql(`select (${expr})::float8 as result`);
  return { expression, result: (r.rows[0] as any)?.result };
}

const VIEWS_SQL = `
create or replace view v_external_registrations as
  select r.registration_id, r.person_id, r.campaign_id, c.campaign_name, r.registered_at,
         (select h.status from registration_history h where h.registration_id = r.registration_id order by h.effective_at desc, h.history_id desc limit 1) as latest_status
    from registrations r join people p using (person_id) left join campaigns c using (campaign_id)
   where p.person_type = 'external';
create or replace view v_verified_visitors as
  select k.person_id, (array_agg(k.campaign_id order by k.occurred_at))[1] as campaign_id,
         (array_agg(c.campaign_name order by k.occurred_at))[1] as campaign_name, min(k.occurred_at) as first_admitted_at
    from checkins k join people p using (person_id) left join campaigns c on c.campaign_id = k.campaign_id
   where p.person_type = 'external' and k.result = 'admitted' and k.verification = 'verified'
   group by k.person_id;`;
const g = globalThis as unknown as { _viewsReady?: Promise<unknown> };
export function ensureViews() {
  if (!g._viewsReady) g._viewsReady = pool().query(VIEWS_SQL).catch((e) => { g._viewsReady = undefined; throw e; });
  return g._viewsReady;
}

export async function chat(messages: { role: "user" | "assistant"; content: string }[], date: string) {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not set on the server.");
  await ensureViews();
  const client = new OpenAI();
  const model = process.env.OPENAI_MODEL || "gpt-4.1";
  const ctx = { date, proposals: [] as Proposal[] };
  const trace: { tool: string; args: unknown; ok: boolean }[] = [];
  const convo: ChatCompletionMessageParam[] = [{ role: "system", content: systemPrompt(date) }, ...messages.slice(-20)];
  const MAX_STEPS = 10;
  for (let step = 0; step < MAX_STEPS; step++) {
    const last = step === MAX_STEPS - 1;
    if (last) convo.push({ role: "system", content: "Tool budget reached. Answer now using only the tool results above; say what you could not check." });
    const res = await client.chat.completions.create({ model, messages: convo, tools: TOOLS, tool_choice: last ? "none" : "auto", temperature: 0.1 });
    const msg = res.choices[0].message;
    convo.push(msg as ChatCompletionMessageParam);
    const calls = msg.tool_calls ?? [];
    if (!calls.length) return { reply: msg.content ?? "", proposals: ctx.proposals, trace, model };
    for (const call of calls) {
      if (call.type !== "function") continue;
      let content: string, ok = true, args: any = {};
      try {
        args = JSON.parse(call.function.arguments || "{}");
        content = JSON.stringify(await runTool(call.function.name, args, ctx));
      } catch (e: any) { ok = false; content = JSON.stringify({ error: e.message }); }
      trace.push({ tool: call.function.name, args, ok });
      convo.push({ role: "tool", tool_call_id: call.id, content: content.slice(0, 60000) });
    }
  }
  return { reply: "I hit my analysis step limit before finishing. Try a narrower question.", proposals: ctx.proposals, trace, model };
}
