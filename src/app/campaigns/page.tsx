"use client";
import { PageHeader } from "@/components/Shell";
import Link from "next/link";
import { useApp, useData } from "@/components/AppContext";
import { inr, num, pct, laterSpend, ACTION_STYLE } from "@/components/format";

export default function Campaigns() {
  const { date } = useApp();
  const { data: o, error } = useData<any>(`/api/overview?date=${date}`);
  if (error) return <div className="card text-rose-700">{error}</div>;
  if (!o) return <div className="card">Loading…</div>;
  return (
    <>
      <PageHeader title="Campaigns" />
      <p className="text-sm text-slate-500">Open a campaign to change its status, budget or notes, or to edit or add daily spend and traffic. Every change recalculates the dashboard and what the copilot sees.</p>
      <div className="@container">
        <div className="grid grid-cols-1 @2xl:grid-cols-2 @5xl:grid-cols-3 gap-4">
          {o.campaigns.map((c: any) => (
            <Link key={c.campaign_id} href={`/campaigns/${c.campaign_id}`} className="card group flex flex-col gap-4 hover:border-indigo-300 transition">
              <div className="flex items-start gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 leading-snug">{c.campaign_name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{c.campaign_id} · {String(c.channel).replace(/_/g, " ")} · owner {c.owner_name}</div>
                </div>
                <span className={`badge ml-auto shrink-0 capitalize ${ACTION_STYLE[c.recommendation.action]}`}>{c.recommendation.action}</span>
              </div>
              <dl className="grid grid-cols-3 gap-x-3 gap-y-3 text-sm tabular-nums">
                {[
                  ["Spend", inr(c.spend_inr)],
                  ["Registered", num(c.registrations)],
                  ["Attended", num(c.attended)],
                  ["Show rate", pct(c.show_rate)],
                  ["₹ / attendee", inr(c.cost_per_attendee)],
                  ["Budget used", pct(c.budget_used)],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-[11px] text-slate-500 truncate">{k}</dt>
                    <dd className="font-medium text-slate-900">{v}</dd>
                  </div>
                ))}
              </dl>
              {o.event_over && c.spend_posted_after_as_of_inr !== 0 && (
                <div className="text-[11px] text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5">Snapshot figure: {laterSpend(c.spend_posted_after_as_of_inr)}. Final ₹/attendee {inr((c.spend_inr + c.spend_posted_after_as_of_inr) / Math.max(1, c.attended))}.</div>
              )}
              <div className="mt-auto pt-3 border-t border-slate-100 flex items-center text-xs text-slate-500">
                <span className="capitalize">Status: {c.campaign_status}</span>
                <span className="ml-auto font-medium text-indigo-600 group-hover:translate-x-0.5 transition">Edit campaign →</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
