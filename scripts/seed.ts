/**
 * Loads the CampusFest 2025 attendee dataset into Postgres.
 *   DATABASE_URL=postgres://... npx tsx scripts/seed.ts
 * - Creates the schema (db/schema.sql)
 * - Loads data/seed/*.csv; duplicate import copies are dropped by stable ID
 * - Adds the Growth Center's own records (initiatives, settings, starter tasks)
 * - Snapshots everything into the `pristine` schema so the app's
 *   "Reset to original data" button can restore it in one transaction.
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { parseCsv } from "../src/lib/csv";
import { DATA_TABLES } from "../src/lib/tables";
import { INITIATIVES, SETTINGS, STARTER_TASKS, CAMPAIGN_BUDGETS } from "../src/lib/defaults";

const root = path.join(__dirname, "..");
const IST = (v: string) => (v ? (v.length === 10 ? v : v.replace(" ", "T") + "+05:30") : null);
const read = (f: string) => parseCsv(fs.readFileSync(path.join(root, "data/seed", f), "utf8"));
const int = (v: string) => (v === "" ? 0 : Math.round(Number(v)));

async function insert(c: Client, table: string, cols: string[], rows: unknown[][], conflict = "do nothing") {
  const size = 500;
  let n = 0;
  for (let i = 0; i < rows.length; i += size) {
    const chunk = rows.slice(i, i + size);
    const params: unknown[] = [];
    const values = chunk
      .map((r) => "(" + r.map((v) => (params.push(v), "$" + params.length)).join(",") + ")")
      .join(",");
    const res = await c.query(`insert into ${table} (${cols.join(",")}) values ${values} on conflict ${conflict}`, params);
    n += res.rowCount ?? 0;
  }
  console.log(`${table}: ${rows.length} source rows, ${n} inserted (${rows.length - n} duplicates skipped)`);
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL");
  const c = new Client({ connectionString: url, ssl: url.includes("localhost") || url.includes("127.0.0.1") ? false : { rejectUnauthorized: false } });
  await c.connect();
  await c.query("begin");
  await c.query(fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  await c.query(`truncate ${DATA_TABLES.join(",")} restart identity cascade`);

  await insert(c, "campaigns",
    ["campaign_id", "campaign_name", "channel", "target_audience", "objective", "owner_id", "owner_name", "created_at", "planned_start_at", "planned_end_at", "planned_budget_inr"],
    read("campaigns.csv").map((r) => [r.campaign_id, r.campaign_name, r.channel, r.target_audience, r.objective, r.owner_id, r.owner_name, IST(r.created_at), IST(r.planned_start_at), IST(r.planned_end_at), CAMPAIGN_BUDGETS[r.campaign_id] ?? null]));
  await insert(c, "daily_marketing",
    ["activity_id", "campaign_id", "activity_date", "impressions", "clicks", "reported_reach", "landing_page_sessions", "registration_starts", "marketing_spend_inr", "platform"],
    read("daily_marketing.csv").map((r) => [r.activity_id, r.campaign_id, r.activity_date.slice(0, 10), int(r.impressions), int(r.clicks), int(r.reported_reach), int(r.landing_page_sessions), int(r.registration_starts), int(r.marketing_spend_inr), r.platform]));
  await insert(c, "people",
    ["person_id", "person_name", "person_type", "first_seen_at", "first_touch_source", "first_campaign_id"],
    read("people.csv").map((r) => [r.person_id, r.person_name, r.person_type, IST(r.first_seen_at), r.first_touch_source, r.first_campaign_id || null]));
  await insert(c, "interactions",
    ["interaction_id", "person_id", "campaign_id", "occurred_at", "event_type", "detail"],
    read("interest_and_engagement.csv").map((r) => [r.interaction_id, r.person_id, r.campaign_id || null, IST(r.occurred_at), r.event_type, r.detail]));
  await insert(c, "registrations",
    ["registration_id", "person_id", "campaign_id", "registered_at"],
    read("registrations.csv").map((r) => [r.registration_id, r.person_id, r.campaign_id || null, IST(r.registered_at)]));
  await insert(c, "registration_history",
    ["history_id", "registration_id", "effective_at", "status"],
    read("registration_history.csv").map((r) => [r.history_id, r.registration_id, IST(r.effective_at), r.status]));
  await insert(c, "checkins",
    ["event_id", "person_id", "registration_id", "campaign_id", "occurred_at", "result", "verification", "source"],
    read("checkins.csv").map((r) => [r.event_id, r.person_id, r.registration_id || null, r.campaign_id || null, IST(r.occurred_at), r.result, r.verification, r.source]));
  await insert(c, "targets",
    ["effective_at", "identified_external_people_goal", "registration_goal", "unique_external_visitors_goal", "marketing_budget_inr", "target_version"],
    read("targets.csv").map((r) => [IST(r.effective_at), int(r.identified_external_people_goal), int(r.registration_goal), int(r.unique_external_visitors_goal), int(r.marketing_budget_inr), r.target_version]));

  await insert(c, "settings", ["key", "value", "label", "kind"], SETTINGS.map((s) => [s.key, s.value, s.label, s.kind]));
  await insert(c, "initiatives",
    ["rank", "name", "concept", "budget_inr", "expected_attendees", "owner_name", "status", "primary_kpi", "scale_rule", "stop_rule", "linked_campaign_ids"],
    INITIATIVES.map((i) => [i.rank, i.name, i.concept, i.budget_inr, i.expected_attendees, i.owner_name, i.status, i.primary_kpi, i.scale_rule, i.stop_rule, i.linked_campaign_ids]));
  await insert(c, "tasks",
    ["title", "description", "campaign_id", "initiative_id", "owner_name", "due_date", "status", "priority", "source"],
    STARTER_TASKS.map((t) => [t.title, t.description, t.campaign_id, t.initiative_id, t.owner_name, t.due_date, t.status, t.priority, "seed"]));

  // Pristine snapshot for "Reset to original data"
  await c.query("drop schema if exists pristine cascade; create schema pristine;");
  for (const t of DATA_TABLES) await c.query(`create table pristine.${t} as table public.${t}`);
  await c.query("commit");
  await c.end();
  console.log("Seed complete; pristine snapshot saved.");
}

main().catch((e) => { console.error(e); process.exit(1); });
