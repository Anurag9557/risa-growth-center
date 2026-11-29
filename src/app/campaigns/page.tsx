"use client";
import Link from "next/link";
import { useApp, useData } from "@/components/AppContext";
import { inr, num, pct, ACTION_STYLE } from "@/components/format";

export default function Campaigns() {
  const { date } = useApp();
  const { data: o, error } = useData<any>(`/api/overview?date=${date}`);
  if (error) return <div className="card text-rose-700">{error}</div>;
  if (!o) return <div className="card">Loading…</div>;
  return (
    <>
      <h1 className="text-xl font-bold">Campaigns</h1>
      <p className="text-sm text-gray-500">Open a campaign to change its status, budget or notes, or to edit or add daily spend and traffic. Every change recalculates the dashboard and what the copilot sees.</p>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {o.campaigns.map((c: any) => (
          <Link key={c.campaign_id} href={`/campaigns/${c.campaign_id}`} className="card hover:border-indigo-300">
            <div className="flex items-center gap-2">
              <div className="font-semibold">{c.campaign_name}</div>
              <span className="text-xs text-gray-400">{c.campaign_id} · {c.channel}</span>
              <span className={`badge ml-auto ${ACTION_STYLE[c.recommendation.action]}`}>{c.recommendation.action}</span>
            </div>
            <div className="text-xs text-gray-500">Owner {c.owner_name} · status {c.campaign_status}</div>
            <div className="grid grid-cols-3 gap-2 mt-3 text-sm">
              <div><div className="text-xs text-gray-500">Spend</div>{inr(c.spend_inr)}</div>
              <div><div className="text-xs text-gray-500">Registered</div>{num(c.registrations)}</div>
              <div><div className="text-xs text-gray-500">Attended</div>{num(c.attended)}</div>
              <div><div className="text-xs text-gray-500">Show rate</div>{pct(c.show_rate)}</div>
              <div><div className="text-xs text-gray-500">₹/attendee</div>{inr(c.cost_per_attendee)}</div>
              <div><div className="text-xs text-gray-500">Budget used</div>{pct(c.budget_used)}</div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
