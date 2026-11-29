"use client";
import { PageHeader } from "@/components/Shell";
import Link from "next/link";
import { useApp, useData } from "@/components/AppContext";
import { inr, num, pct, laterSpend, ACTION_STYLE, ACTION_STRIPE, ACTION_LABEL } from "@/components/format";

export default function Campaigns() {
  const { date } = useApp();
  const { data: o, error } = useData<any>(`/api/overview?date=${date}`);
  if (error) return <div className="card text-rose-700">{error}</div>;
  if (!o) return <div className="card">Loading…</div>;
  const s = o.settings;
  const goal = o.target?.visitors_goal ? Number(o.target.visitors_goal) : null;
  const totalBudget = o.campaigns.reduce((a: number, c: any) => a + (Number(c.planned_budget_inr) || 0), 0);
  return (
    <>
      <PageHeader title="Campaigns" />
      <p className="text-sm text-slate-500">Open a campaign to change its status, budget or notes, or to edit or add daily spend and traffic. Every change recalculates the dashboard and what the analyst sees.</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
        {(["scale", "keep", "stop"] as const).map((a) => <span key={a} className="inline-flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded-sm ${ACTION_STRIPE[a]}`} />{a === "scale" ? `Scale: ≤ ${inr(s.scale_max_cost_per_attendee)} per visitor and show rate ≥ ${pct(s.min_show_rate)}` : a === "stop" ? `Stop: above ${inr(s.stop_cost_per_attendee)} per visitor` : "Watch or change: in between, or a weak stage"}</span>)}
        <span>Bar: verified visitors vs the campaign&apos;s fair-share target (its share of the assumed budget × the {num(goal)} visitor goal).</span>
      </div>
      <div className="@container">
        <div className="grid grid-cols-1 @2xl:grid-cols-2 @5xl:grid-cols-3 gap-4">
          {o.campaigns.map((c: any) => {
            const a = c.recommendation.action;
            const cpa = c.cost_per_attendee;
            const target = goal && totalBudget && c.planned_budget_inr ? Math.round((goal * c.planned_budget_inr) / totalBudget) : null;
            const share = target ? c.attended / target : null;
            const vs = cpa == null ? "No verified visitors yet"
              : cpa > s.stop_cost_per_attendee ? `${inr(cpa - s.stop_cost_per_attendee)} above the ${inr(s.stop_cost_per_attendee)} stop line`
              : cpa <= s.scale_max_cost_per_attendee ? `${inr(s.scale_max_cost_per_attendee - cpa)} under the ${inr(s.scale_max_cost_per_attendee)} scale line`
              : `Between the ${inr(s.scale_max_cost_per_attendee)} scale and ${inr(s.stop_cost_per_attendee)} stop lines`;
            const vsTone = cpa == null ? "text-slate-500" : cpa > s.stop_cost_per_attendee ? "text-rose-700" : cpa <= s.scale_max_cost_per_attendee ? "text-emerald-700" : "text-amber-700";
            return (
              <Link key={c.campaign_id} href={`/campaigns/${c.campaign_id}`} className="card relative overflow-hidden !pl-6 group flex flex-col gap-4 hover:border-indigo-300 hover:-translate-y-0.5 transition">
                <span aria-hidden className={`absolute left-0 inset-y-0 w-1.5 ${ACTION_STRIPE[a]}`} />
                <div className="flex items-start gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 leading-snug">{c.campaign_name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{c.campaign_id} · {String(c.channel).replace(/_/g, " ")} · owner {c.owner_name}</div>
                  </div>
                  <span className={`badge ml-auto shrink-0 ${ACTION_STYLE[a]}`} title={c.recommendation.reasons.join(" ")}>{ACTION_LABEL[a] ?? a}</span>
                </div>
                <div>
                  <div className="flex items-baseline gap-2"><span className="text-[34px] leading-none font-semibold tracking-tight tabular-nums text-slate-900">{inr(cpa)}</span><span className="text-sm text-slate-500">per verified visitor</span></div>
                  <div className={`text-xs mt-1.5 ${vsTone}`}>{vs}</div>
                </div>
                {target != null && (
                  <div>
                    <div className="flex items-baseline justify-between text-xs"><span className="text-slate-600"><b className="text-slate-900 tabular-nums">{num(c.attended)}</b> of {num(target)} fair-share visitors</span><span className={`font-semibold tabular-nums ${share! >= 1 ? "text-emerald-700" : share! >= 0.7 ? "text-amber-700" : "text-rose-700"}`}>{pct(share)}</span></div>
                    <div className="mt-1.5 relative h-2 rounded-full bg-slate-100">
                      <div className={`absolute inset-y-0 left-0 rounded-full ${share! >= 1 ? "bg-emerald-500" : share! >= 0.7 ? "bg-amber-400" : "bg-rose-500"}`} style={{ width: `${Math.min(100, share! * 100)}%` }} />
                    </div>
                  </div>
                )}
                <dl className="grid grid-cols-4 gap-2 text-sm tabular-nums">
                  {[["Spend", inr(c.spend_inr)], ["Registered", num(c.registrations)], ["Show rate", pct(c.show_rate)], ["Budget used", pct(c.budget_used)]].map(([k, v]) => (
                    <div key={k} className="min-w-0"><dt className="text-[11px] text-slate-500 truncate">{k}</dt><dd className={`font-medium ${k === "Show rate" && c.show_rate != null && c.show_rate < s.min_show_rate ? "text-rose-700" : "text-slate-900"}`}>{v}</dd></div>
                  ))}
                </dl>
                {o.event_over && c.spend_posted_after_as_of_inr !== 0 && (
                  <div className="text-[11px] text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5">Snapshot figure: {laterSpend(c.spend_posted_after_as_of_inr)}. Final ₹/visitor {inr((c.spend_inr + c.spend_posted_after_as_of_inr) / Math.max(1, c.attended))}.</div>
                )}
                <div className="mt-auto pt-3 border-t border-slate-100 flex items-center text-xs text-slate-500">
                  <span className="capitalize">Status: {c.campaign_status}</span>
                  <span className="ml-auto font-medium text-indigo-600 group-hover:translate-x-0.5 transition">Edit campaign →</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}
