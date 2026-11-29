"use client";
import { PageHeader } from "@/components/Shell";
import { api, useApp, useData } from "@/components/AppContext";
import { inr, num, pct } from "@/components/format";
import model from "../../../model/model_output.json";

export default function Plan() {
  const { refresh, date } = useApp();
  const { data: inits } = useData<any[]>("/api/initiatives");
  const { data: tasks } = useData<any[]>("/api/tasks");
  const { data: o } = useData<any>(`/api/overview?date=${date}`);
  const totalBudget = (inits ?? []).reduce((a, i) => a + i.budget_inr, 0);
  const totalExp = (inits ?? []).reduce((a, i) => a + i.expected_attendees, 0);
  const upd = async (id: number, patch: any) => { await api(`/api/initiatives/${id}`, "PATCH", patch); refresh(); };
  const live = (ids: string[]) => o?.campaigns.filter((c: any) => ids.includes(c.campaign_id)) ?? [];
  return (
    <>
      <PageHeader title="Plan & bets: Bengaluru edition" />
      <div className="@container space-y-5">
      <div className="grid grid-cols-1 @2xl:grid-cols-3 gap-4">
        {[["2025 actual", model.baseline_2025.verified_visitors, model.baseline_2025.spend_inr, model.baseline_2025.cost_per_visitor, "border-t-slate-300"],
          ["Base case", model.base.verified_visitors, model.base.spend_inr, model.base.cost_per_visitor, "border-t-indigo-500"],
          ["Stretch", model.stretch.verified_visitors, model.stretch.spend_inr, model.stretch.cost_per_visitor, "border-t-teal-500"]].map(([k, v, s, c, accent]) => (
          <div key={k as string} className={`card border-t-4 ${accent}`}>
            <div className="label">{k}</div>
            <div className="mt-1 flex items-baseline gap-2"><span className="text-3xl font-semibold tracking-tight tabular-nums text-slate-900">{num(v as number)}</span><span className="text-sm text-slate-500">verified visitors</span></div>
            <div className="text-sm text-slate-600 mt-1 tabular-nums">{inr(s as number)} spend · {inr(c as number)} per visitor</div>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">From <code>model/target_model.py</code>. Evidence: cleaned 2025 cost, registration and show rates per channel. Assumptions: marginal cost ×{model.assumptions.marginal_cost_multiplier.base} (base) / ×{model.assumptions.marginal_cost_multiplier.stretch} (stretch), no-show recovery {pct(model.assumptions.no_show_recovery_rate.base)} / {pct(model.assumptions.no_show_recovery_rate.stretch)}, venue capacity {num(model.assumptions.venue_capacity_unique_visitors)}.</p>
      <div className="card">
        <div className="card-title">Five ranked bets</div>
        <div className="card-sub">{inr(totalBudget)} extra spend for +{num(totalExp)} expected visitors (base case). Funded by cutting Paid Social &amp; Creators (−₹92k, −310 visitors) plus ₹26k unspent 2025 budget. Budgets and status are editable.</div>
        <div className="mt-4 space-y-3">
          {(inits ?? []).map((i) => {
            const open = (tasks ?? []).filter((t) => t.initiative_id === i.initiative_id && t.status !== "done").length;
            return (
              <div key={i.initiative_id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 shrink-0 rounded-lg bg-indigo-600 text-white grid place-items-center font-semibold tabular-nums">{i.rank}</div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-900 leading-snug">{i.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">Owner {i.owner_name} · KPI: {i.primary_kpi}</div>
                  </div>
                  <select aria-label="Status" className="input shrink-0" value={i.status} onChange={(e) => upd(i.initiative_id, { status: e.target.value })}>{["planned", "testing", "scaling", "changed", "stopped"].map((s) => <option key={s}>{s}</option>)}</select>
                </div>
                <p className="text-sm text-slate-600 mt-2">{i.concept}</p>
                <div className="grid grid-cols-2 @3xl:grid-cols-4 gap-3 mt-3 text-sm tabular-nums">
                  <label className="min-w-0"><span className="block text-[11px] text-slate-500">Extra budget vs 2025 (₹)</span><input type="number" className="input w-28 mt-0.5" defaultValue={i.budget_inr} onBlur={(e) => Number(e.target.value) !== i.budget_inr && upd(i.initiative_id, { budget_inr: Number(e.target.value) })} /></label>
                  <div><div className="text-[11px] text-slate-500">Expected +visitors</div><div className="font-medium text-slate-900 mt-1.5">+{num(i.expected_attendees)} <span className="text-xs font-normal text-slate-400">estimate</span></div></div>
                  <div><div className="text-[11px] text-slate-500">₹ per extra visitor</div><div className="font-medium text-slate-900 mt-1.5">{inr(i.budget_inr / Math.max(1, i.expected_attendees))}</div></div>
                  <div><div className="text-[11px] text-slate-500">Open tasks</div><div className="font-medium text-slate-900 mt-1.5">{open}</div></div>
                </div>
                <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-2 mt-3 text-xs">
                  <div className="rounded-lg bg-emerald-50 text-emerald-900 px-3 py-2"><span className="font-semibold">Scale if </span>{i.scale_rule}</div>
                  <div className="rounded-lg bg-rose-50 text-rose-900 px-3 py-2"><span className="font-semibold">Stop if </span>{i.stop_rule}</div>
                </div>
                <div className="text-xs text-slate-500 mt-2">
                  <span className="font-medium text-slate-600">2025 evidence: </span>
                  {i.linked_campaign_ids.length ? live(i.linked_campaign_ids).map((c: any) => `${c.campaign_name} ${inr(c.cost_per_attendee)}/attendee, ${pct(c.show_rate)} show`).join(" · ") : "cross-campaign (no single linked campaign)"}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="card">
        <h2 className="card-title">Deprioritised on purpose</h2>
        <ul className="list-disc ml-5 text-sm space-y-1 mt-1">
          <li><b>Cold paid social prospecting</b>: ₹274 per verified attendee and a 50% show rate in 2025. Cut from ₹93k to ₹40k, retargeting only.</li>
          <li><b>Flat-fee creator deals</b>: ₹337 per verified attendee and a 50% show rate. Cut from ₹59k to ₹20k, paid per verified attendee only.</li>
          <li><b>A big headline paid blitz</b>: it would raise reach, but the data shows reach and impressions do not convert to verified attendance at an acceptable cost.</li>
        </ul>
      </div>
      </div>
    </>
  );
}
