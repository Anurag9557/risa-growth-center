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
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[["2025 actual", model.baseline_2025.verified_visitors, model.baseline_2025.spend_inr, model.baseline_2025.cost_per_visitor],
          ["Base case", model.base.verified_visitors, model.base.spend_inr, model.base.cost_per_visitor],
          ["Stretch", model.stretch.verified_visitors, model.stretch.spend_inr, model.stretch.cost_per_visitor]].map(([k, v, s, c]) => (
          <div key={k as string} className="card"><div className="text-xs uppercase text-slate-500">{k}</div><div className="text-2xl font-bold">{num(v as number)} verified visitors</div><div className="text-sm text-slate-600">{inr(s as number)} spend · {inr(c as number)} per visitor</div></div>
        ))}
      </div>
      <p className="text-xs text-slate-500">From <code>model/target_model.py</code>. Evidence: cleaned 2025 cost, registration and show rates per channel. Assumptions: marginal cost ×{model.assumptions.marginal_cost_multiplier.base} (base) / ×{model.assumptions.marginal_cost_multiplier.stretch} (stretch), no-show recovery {pct(model.assumptions.no_show_recovery_rate.base)} / {pct(model.assumptions.no_show_recovery_rate.stretch)}, venue capacity {num(model.assumptions.venue_capacity_unique_visitors)}.</p>
      <div className="card overflow-x-auto">
        <h2 className="font-semibold mb-2">Five ranked bets · {inr(totalBudget)} extra spend · +{num(totalExp)} expected visitors (base case). Funded by cutting Paid Social & Creators (−₹92k, −310 visitors) plus ₹26k unspent 2025 budget.</h2>
        <table className="w-full">
          <thead><tr>{["Rank", "Bet", "Extra budget vs 2025", "Expected +visitors", "₹ per extra visitor", "Live linked-campaign result", "Scale rule", "Stop rule", "Status", "Open tasks"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>
            {(inits ?? []).map((i) => (
              <tr key={i.initiative_id}>
                <td className="td font-bold">{i.rank}</td>
                <td className="td whitespace-normal min-w-[280px] max-w-sm"><div className="font-medium">{i.name}</div><div className="text-xs text-slate-500">{i.concept}</div><div className="text-xs text-slate-400">KPI: {i.primary_kpi} · owner {i.owner_name}</div></td>
                <td className="td"><input type="number" className="input w-24" defaultValue={i.budget_inr} onBlur={(e) => Number(e.target.value) !== i.budget_inr && upd(i.initiative_id, { budget_inr: Number(e.target.value) })} /></td>
                <td className="td">{num(i.expected_attendees)} <span className="text-xs text-slate-400">(estimate)</span></td>
                <td className="td">{inr(i.budget_inr / Math.max(1, i.expected_attendees))}</td>
                <td className="td text-xs">{live(i.linked_campaign_ids).map((c: any) => <div key={c.campaign_id}>{c.campaign_name}: {inr(c.cost_per_attendee)}/attendee, {pct(c.show_rate)} show</div>)}{!i.linked_campaign_ids.length && "cross-campaign"}</td>
                <td className="td text-xs whitespace-normal max-w-[180px]">{i.scale_rule}</td>
                <td className="td text-xs whitespace-normal max-w-[180px]">{i.stop_rule}</td>
                <td className="td"><select className="input" value={i.status} onChange={(e) => upd(i.initiative_id, { status: e.target.value })}>{["planned", "testing", "scaling", "changed", "stopped"].map((s) => <option key={s}>{s}</option>)}</select></td>
                <td className="td">{(tasks ?? []).filter((t) => t.initiative_id === i.initiative_id && t.status !== "done").length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h2 className="font-semibold">Deprioritised on purpose</h2>
        <ul className="list-disc ml-5 text-sm space-y-1 mt-1">
          <li><b>Cold paid social prospecting</b>: ₹274 per verified attendee and a 50% show rate in 2025. Cut from ₹93k to ₹40k, retargeting only.</li>
          <li><b>Flat-fee creator deals</b>: ₹337 per verified attendee and a 50% show rate. Cut from ₹59k to ₹20k, paid per verified attendee only.</li>
          <li><b>A big headline paid blitz</b>: it would raise reach, but the data shows reach and impressions do not convert to verified attendance at an acceptable cost.</li>
        </ul>
      </div>
    </>
  );
}
