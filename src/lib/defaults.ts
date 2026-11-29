/** Growth Center records that are NOT in the source dataset (assumptions / plan). */

// Source data gives only a total budget (₹3,00,000 revised). Per-campaign budgets below are an
// ASSUMED allocation: each campaign's share of actual 2025 spend, scaled to the ₹3L budget.
export const CAMPAIGN_BUDGETS: Record<string, number> = {
  C01: 46000, C02: 102000, C03: 64500, C04: 34000, C05: 20800, C06: 15300, C07: 17400,
};

export const SETTINGS = [
  { key: "scale_max_cost_per_attendee", value: 100, label: "Scale if cost per verified attendee is at or below (₹)", kind: "threshold" },
  { key: "stop_cost_per_attendee", value: 200, label: "Stop/cut if cost per verified attendee is above (₹)", kind: "threshold" },
  { key: "min_show_rate", value: 0.65, label: "Change if show rate (attended ÷ registered) is below", kind: "threshold" },
  { key: "max_opt_out_rate", value: 0.08, label: "Change if opt-outs ÷ identified people is above", kind: "threshold" },
  { key: "budget_pacing_tolerance", value: 0.1, label: "Flag if spend is this far above budget share", kind: "threshold" },
  { key: "assumed_show_rate", value: 0.73, label: "Assumed show rate for projections before the event (2025 actual: 0.73)", kind: "assumption" },
  { key: "venue_capacity", value: 4000, label: "Assumed 2-day unique visitor capacity", kind: "assumption" },
];

// The five ranked bets from slide 2. budget_inr = EXTRA spend vs 2025 (₹1.18L total = ₹92k cut from Paid Social/Creators + ₹26k unspent 2025 budget).
// expected_attendees = incremental verified visitors in the base case
// (model/target_model.py). Cuts to Paid Social / Creators (−310) are tracked as deprioritised campaigns.
export const INITIATIVES = [
  { rank: 1, name: "College & club group passes", concept: "Sign student clubs and college fest committees for group passes (10+ people) with one organiser; groups show up together.", budget_inr: 40000, expected_attendees: 331, owner_name: "Meera Iyer", status: "scaling", primary_kpi: "Verified attendees per ₹1k; group show rate", scale_rule: "Cost/attendee ≤ ₹100 and show rate ≥ 80%", stop_rule: "Fewer than 5 groups signed by week 3", linked_campaign_ids: ["C04"] },
  { rank: 2, name: "Bring-your-squad referral loop", concept: "Registered students get a priority-entry pass when 3 friends register; friends inherit high intent.", budget_inr: 25000, expected_attendees: 241, owner_name: "Dev Malhotra", status: "testing", primary_kpi: "Referred registrations per referrer; cost/attendee", scale_rule: "≥ 0.6 referred registrations per referrer in 2 weeks", stop_rule: "< 0.2 referred registrations per referrer after 2 weeks", linked_campaign_ids: ["C05"] },
  { rank: 3, name: "No-show recovery", concept: "WhatsApp/email reminders at T-7/T-1, ₹99 refundable deposit for priority entry, release unconfirmed spots to the waitlist at T-3.", budget_inr: 20000, expected_attendees: 144, owner_name: "Arjun Verma", status: "planned", primary_kpi: "Show rate of confirmed registrants", scale_rule: "Reminder cohort show rate ≥ 5 pts above control", stop_rule: "No lift vs control after first 500 reminders", linked_campaign_ids: [] },
  { rank: 4, name: "Ambassador expansion", concept: "Add ambassadors at under-covered Bengaluru campuses; pay per verified attendee, not per registration.", budget_inr: 25000, expected_attendees: 155, owner_name: "Meera Iyer", status: "testing", primary_kpi: "Verified attendees per ambassador", scale_rule: "Cost/attendee ≤ ₹120", stop_rule: "Cost/attendee > ₹200 for 2 weeks", linked_campaign_ids: ["C01"] },
  { rank: 5, name: "Organic search & event listings", concept: "SEO landing page, Google event schema and free listings on student event portals.", budget_inr: 8000, expected_attendees: 74, owner_name: "Arjun Verma", status: "planned", primary_kpi: "Registrations from organic sessions", scale_rule: "Session→registration ≥ 12%", stop_rule: "Session→registration < 5% after 3 weeks", linked_campaign_ids: ["C06"] },
];

export const STARTER_TASKS = [
  { title: "Cut Paid Social to retargeting-only audiences", description: "Paid Social costs ₹274 per verified attendee with a 50% show rate. Keep ₹40k for retargeting warm visitors; stop cold prospecting.", campaign_id: "C02", initiative_id: null, owner_name: "Arjun Verma", due_date: "2025-03-20", status: "todo", priority: "high" },
  { title: "Renegotiate creator deals to pay-per-verified-attendee", description: "Creator Partners: ₹337 per verified attendee, 50% show rate.", campaign_id: "C03", initiative_id: null, owner_name: "Nisha Rao", due_date: "2025-03-22", status: "todo", priority: "high" },
  { title: "Shortlist 25 Bengaluru clubs for group passes", description: "Start with cultural, tech and sports clubs at the 10 largest campuses.", campaign_id: "C04", initiative_id: 1, owner_name: "Meera Iyer", due_date: "2025-03-18", status: "in_progress", priority: "high" },
  { title: "Set up T-7 / T-1 reminder sequence", description: "A/B test: half of confirmed registrants get reminders first to measure lift.", campaign_id: null, initiative_id: 3, owner_name: "Arjun Verma", due_date: "2025-04-01", status: "todo", priority: "medium" },
];
