/**
 * Metric definitions (single source of truth for dashboard AND copilot).
 * Snapshot semantics: every metric is computed "as of" the end of a selected day in IST;
 * later records are ignored and the latest registration-status version at or before
 * that moment is used. Verified visitor = distinct external person with an
 * admitted + verified check-in. Duplicated source IDs were removed on load.
 */
import { q } from "./db";

export const EVENT = { name: "CampusFest 2025", start: "2025-04-12", end: "2025-04-13", historyStart: "2025-01-15", historyEnd: "2025-04-20" };

export function asOfTs(date?: string | null): string {
  const d = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : EVENT.historyEnd;
  return `${d}T23:59:59.999+05:30`;
}

const n = (v: unknown) => (v == null ? 0 : Number(v));
const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

export type Settings = Record<string, number>;
export async function getSettings(): Promise<Settings> {
  const rows = await q<{ key: string; value: string }>("select key, value from settings");
  return Object.fromEntries(rows.map((r) => [r.key, Number(r.value)]));
}

export async function getTargets(asOf: string) {
  const rows = await q(
    `select target_version, effective_at, identified_external_people_goal as identified_goal, registration_goal,
            unique_external_visitors_goal as visitors_goal, marketing_budget_inr as budget_inr
       from targets where effective_at <= $1 order by effective_at desc limit 1`, [asOf]);
  return rows[0] ?? null;
}

/** Per-campaign funnel as of a timestamp. */
export async function campaignFunnel(asOf: string) {
  const rows = await q(
    `with ext as (select person_id from people where person_type = 'external'),
     latest as (
       select distinct on (h.registration_id) h.registration_id, h.status
         from registration_history h where h.effective_at <= $1
        order by h.registration_id, h.effective_at desc, h.history_id desc),
     regs as (
       select r.*, coalesce(l.status, 'interested') as status
         from registrations r join ext using (person_id) left join latest l using (registration_id)
        where r.registered_at <= $1),
     visitors as (
       select distinct c.person_id from checkins c join ext using (person_id)
        where c.result = 'admitted' and c.verification = 'verified' and c.occurred_at <= $1),
     dm as (
       select campaign_id, sum(impressions) imp, sum(clicks) clk, sum(reported_reach) reach,
              sum(landing_page_sessions) lps, sum(registration_starts) rstarts, sum(marketing_spend_inr) spend
         from daily_marketing where activity_date <= ($1::timestamptz at time zone 'Asia/Kolkata')::date group by campaign_id),
     later as (
       select campaign_id, sum(marketing_spend_inr) spend_later
         from daily_marketing where activity_date > ($1::timestamptz at time zone 'Asia/Kolkata')::date group by campaign_id),
     ident as (
       select first_campaign_id campaign_id, count(*) ppl from people
        where person_type = 'external' and first_seen_at <= $1 group by 1),
     optouts as (
       select campaign_id, count(distinct person_id) n from interactions
        where event_type = 'opted_out' and occurred_at <= $1 group by 1),
     rg as (
       select campaign_id, count(distinct person_id) regs,
              count(distinct person_id) filter (where status='confirmed') confirmed,
              count(distinct person_id) filter (where status='cancelled') cancelled,
              count(distinct person_id) filter (where status='waitlisted') waitlisted,
              count(distinct person_id) filter (where status='interested') interested,
              count(distinct person_id) filter (where person_id in (select person_id from visitors)) attended,
              count(distinct person_id) filter (where status='confirmed' and person_id not in (select person_id from visitors)) confirmed_no_show
         from regs group by campaign_id)
     select c.campaign_id, c.campaign_name, c.channel, c.owner_name, c.status as campaign_status, c.planned_budget_inr,
            coalesce(dm.imp,0) impressions, coalesce(dm.clk,0) clicks, coalesce(dm.reach,0) reported_reach,
            coalesce(dm.lps,0) landing_page_sessions, coalesce(dm.rstarts,0) registration_starts, coalesce(dm.spend,0) spend_inr,
            coalesce(later.spend_later,0) spend_posted_after_as_of_inr,
            coalesce(ident.ppl,0) identified_people, coalesce(optouts.n,0) opt_outs,
            coalesce(rg.regs,0) registrations, coalesce(rg.confirmed,0) confirmed, coalesce(rg.cancelled,0) cancelled,
            coalesce(rg.waitlisted,0) waitlisted, coalesce(rg.interested,0) interested, coalesce(rg.attended,0) attended, coalesce(rg.confirmed_no_show,0) confirmed_not_attended
       from campaigns c left join dm using (campaign_id) left join later using (campaign_id) left join ident using (campaign_id)
       left join optouts using (campaign_id) left join rg using (campaign_id)
      order by c.campaign_id`, [asOf]);
  return rows.map((r) => {
    const o = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) && !k.endsWith("_id") ? Number(v) : v])) as Record<string, any>;
    o.ctr = ratio(o.clicks, o.impressions);
    o.reg_rate = ratio(o.registrations, o.identified_people);
    o.show_rate = ratio(o.attended, o.registrations);
    o.opt_out_rate = ratio(o.opt_outs, o.identified_people);
    o.cost_per_registration = ratio(o.spend_inr, o.registrations);
    o.cost_per_attendee = ratio(o.spend_inr, o.attended);
    o.budget_used = ratio(o.spend_inr, n(o.planned_budget_inr));
    return o;
  });
}

export async function totals(asOf: string) {
  const [r] = await q(
    `with ext as (select person_id from people where person_type='external')
     select
       (select count(*) from people where person_type='external' and first_seen_at <= $1) identified,
       (select count(distinct r.person_id) from registrations r join ext using(person_id) where r.registered_at <= $1) registrations,
       (select count(distinct c.person_id) from checkins c join ext using(person_id)
         where c.result='admitted' and c.verification='verified' and c.occurred_at <= $1) verified_visitors,
       (select count(distinct c.person_id) from checkins c join ext using(person_id)
         where c.result='admitted' and c.verification='verified' and c.occurred_at <= $1
           and not exists (select 1 from registrations r where r.person_id=c.person_id and r.registered_at <= $1)) walk_in_visitors,
       (select count(*) from checkins where occurred_at <= $1 and not (result='admitted' and verification='verified')) non_verified_checkins,
       (select coalesce(sum(marketing_spend_inr),0) from daily_marketing where activity_date <= ($1::timestamptz at time zone 'Asia/Kolkata')::date) spend_inr,
       (select coalesce(sum(marketing_spend_inr),0) from daily_marketing where activity_date > ($1::timestamptz at time zone 'Asia/Kolkata')::date) spend_posted_after_as_of_inr`,
    [asOf]);
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Number(v)]));
}

export function recommend(c: Record<string, any>, s: Settings) {
  const reasons: string[] = [];
  let action: "scale" | "keep" | "change" | "stop" | "too early" = "keep";
  if (c.campaign_status === "stopped") return { action: "stop" as const, reasons: ["Campaign is marked stopped."] };
  if (!c.attended) {
    // Before the event there is no attendance; judge on registration economics only.
    if (!c.registrations) return { action: "too early" as const, reasons: ["No registrations yet."] };
    reasons.push("No verified attendance yet (pre-event); judged on cost per registration × assumed show rate.");
    const projCpa = c.cost_per_registration / (s.assumed_show_rate || 0.73);
    if (projCpa > s.stop_cost_per_attendee) action = "stop";
    else if (projCpa <= s.scale_max_cost_per_attendee) action = "scale";
    reasons.push(`Projected cost per attendee ₹${Math.round(projCpa)}.`);
    return { action, reasons };
  }
  if (c.cost_per_attendee > s.stop_cost_per_attendee) { action = "stop"; reasons.push(`Cost per verified attendee ₹${Math.round(c.cost_per_attendee)} > stop threshold ₹${s.stop_cost_per_attendee}.`); }
  else if (c.cost_per_attendee <= s.scale_max_cost_per_attendee && (c.show_rate ?? 0) >= s.min_show_rate) { action = "scale"; reasons.push(`Cost per verified attendee ₹${Math.round(c.cost_per_attendee)} ≤ ₹${s.scale_max_cost_per_attendee} and show rate ${pct(c.show_rate)} ≥ ${pct(s.min_show_rate)}.`); }
  if ((c.show_rate ?? 1) < s.min_show_rate) { if (action !== "stop") action = "change"; reasons.push(`Show rate ${pct(c.show_rate)} below ${pct(s.min_show_rate)}.`); }
  if ((c.opt_out_rate ?? 0) > s.max_opt_out_rate) { if (action === "scale" || action === "keep") action = "change"; reasons.push(`Opt-out rate ${pct(c.opt_out_rate)} above ${pct(s.max_opt_out_rate)}.`); }
  if (c.budget_used != null && c.budget_used > 1 + s.budget_pacing_tolerance) reasons.push(`Spent ${pct(c.budget_used)} of its assumed budget.`);
  if (!reasons.length) reasons.push(`Cost per verified attendee ₹${Math.round(c.cost_per_attendee)} sits between the scale and stop thresholds.`);
  return { action, reasons };
}

/** The weakest stage for a campaign relative to the all-campaign average. */
export function bottleneck(c: Record<string, any>, avg: Record<string, number | null>) {
  const stages: [string, number | null, number | null][] = [
    ["click-through (impressions→clicks)", c.ctr, avg.ctr],
    ["registration (identified→registered)", c.reg_rate, avg.reg_rate],
    ["show-up (registered→attended)", c.show_rate, avg.show_rate],
  ];
  let worst: [string, number, number] | null = null, gap = 0;
  for (const [name, v, a] of stages) if (v != null && a) { const g = v / a - 1; if (g < gap) { gap = g; worst = [name, v, a]; } }
  // vs_average is RELATIVE (rate ÷ average − 1); the point gap is given separately so nobody mixes the two up.
  return worst ? { stage: worst[0], vs_average: gap, campaign_rate: worst[1], average_rate: worst[2], gap_in_percentage_points: (worst[1] - worst[2]) * 100 } : null;
}

export const pct = (v: number | null | undefined) => (v == null ? "n/a" : `${(v * 100).toFixed(1)}%`);

export async function overview(date?: string | null) {
  const asOf = asOfTs(date);
  const [t, target, camps, s] = await Promise.all([totals(asOf), getTargets(asOf), campaignFunnel(asOf), getSettings()]);
  const sum = (k: string) => camps.reduce((a, c) => a + n(c[k]), 0);
  const avg = {
    ctr: ratio(sum("clicks"), sum("impressions")),
    reg_rate: ratio(sum("registrations"), sum("identified_people")),
    show_rate: ratio(sum("attended"), sum("registrations")),
  };
  const eventOver = (date ?? EVENT.historyEnd) >= EVENT.end; // snapshot = end of day, so the last event day is final
  // Projection: after the event the actual is final; before it, visitors so far + confirmed × assumed show rate + walk-ins (2025 level not known in advance -> excluded).
  // Only confirmed people who have NOT checked in yet are added, so day 1 of the event isn't double counted.
  const projected_visitors = eventOver ? t.verified_visitors : Math.round(t.verified_visitors + sum("confirmed_not_attended") * s.assumed_show_rate);
  const campaigns = camps.map((c) => ({ ...c, recommendation: recommend(c, s), bottleneck: bottleneck(c, avg) }));
  // Explicit target verdicts so nobody (human or copilot) has to eyeball "93%".
  const verdict = (metric: string, actual: number, goal: number | null, higherIsBetter = true, projected?: number) => {
    if (goal == null) return { metric, actual, goal: null, status: "no target set" };
    const gap = actual - goal;
    const pct_of_goal = goal ? actual / goal : null;
    let status: string;
    if (!higherIsBetter) status = gap <= 0 ? `within budget by ${Math.abs(gap)}` : `OVER budget by ${gap}`;
    else if (eventOver) status = gap >= 0 ? `target MET (+${gap})` : `target MISSED by ${-gap}`;
    else if (projected != null) status = projected >= goal ? `projected to meet target (projection ${projected})` : `BEHIND: projected ${projected}, short by ${goal - projected}`;
    else status = gap >= 0 ? `target already reached (+${gap})` : `${-gap} still needed`;
    return { metric, actual, goal, gap, pct_of_goal, status };
  };
  const target_status = target ? [
    verdict("verified_unique_visitors", t.verified_visitors, Number(target.visitors_goal), true, eventOver ? undefined : projected_visitors),
    verdict("registrations", t.registrations, Number(target.registration_goal)),
    verdict("identified_external_people", t.identified, Number(target.identified_goal)),
    verdict("marketing_spend_inr", t.spend_inr, Number(target.budget_inr), false),
  ] : [];
  return {
    target_status,
    as_of: asOf, event: EVENT, event_over: eventOver, totals: t, target, settings: s,
    funnel: {
      impressions: sum("impressions"), clicks: sum("clicks"), landing_page_sessions: sum("landing_page_sessions"),
      registration_starts: sum("registration_starts"), identified_people: t.identified, registrations: t.registrations,
      confirmed: sum("confirmed"), verified_visitors: t.verified_visitors,
    },
    averages: avg,
    projected_visitors,
    confirmed_no_shows: eventOver ? sum("confirmed_not_attended") : null,
    budget: target ? { budget_inr: Number(target.budget_inr), spend_inr: t.spend_inr, remaining_inr: Number(target.budget_inr) - t.spend_inr } : null,
    // Spend rows dated after the snapshot (after the event these are vendor credits, i.e. negative). Snapshot metrics exclude them by design.
    spend_note: eventOver && t.spend_posted_after_as_of_inr !== 0
      ? `Snapshot as of ${date ?? EVENT.historyEnd}. ${t.spend_posted_after_as_of_inr < 0 ? "Vendor credits" : "Spend adjustments"} of ${t.spend_posted_after_as_of_inr} INR are dated after this day, so final spend is ${t.spend_inr + t.spend_posted_after_as_of_inr} INR.`
      : null,
    campaigns,
  };
}

/** Daily cumulative series for charts and trend questions. */
export async function timeSeries(campaignId?: string | null, date?: string | null) {
  const asOf = asOfTs(date);
  return q(
    `with days as (select d::date dt from generate_series($2::date, ($1::timestamptz at time zone 'Asia/Kolkata')::date, interval '1 day') d),
     ext as (select person_id from people where person_type='external')
     select to_char(dt,'YYYY-MM-DD') as "day",
       (select coalesce(sum(marketing_spend_inr),0) from daily_marketing m where m.activity_date = dt and ($3::text is null or m.campaign_id=$3))::int spend_inr,
       (select coalesce(sum(clicks),0) from daily_marketing m where m.activity_date = dt and ($3::text is null or m.campaign_id=$3))::int clicks,
       (select count(distinct r.person_id) from registrations r join ext using(person_id)
          where (r.registered_at at time zone 'Asia/Kolkata')::date = dt and ($3::text is null or r.campaign_id=$3))::int registrations,
       (select count(distinct r.person_id) from registrations r join ext using(person_id)
          where (r.registered_at at time zone 'Asia/Kolkata')::date <= dt and ($3::text is null or r.campaign_id=$3))::int cumulative_registrations,
       (select count(distinct c.person_id) from checkins c join ext using(person_id)
          where c.result='admitted' and c.verification='verified' and (c.occurred_at at time zone 'Asia/Kolkata')::date <= dt
            and ($3::text is null or c.campaign_id=$3))::int cumulative_visitors
     from days order by dt`, [asOf, EVENT.historyStart, campaignId ?? null]);
}
