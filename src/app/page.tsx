"use client";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { useApp, useData } from "@/components/AppContext";
import { inr, num, pct, ACTION_STYLE } from "@/components/format";

export default function Dashboard() {
  const { date } = useApp();
  const { data: o, error } = useData<any>(`/api/overview?date=${date}`);
  const { data: ts } = useData<any[]>(`/api/timeseries?date=${date}`);
  if (error) return <div className="card text-rose-700">Could not load data: {error}{/does not exist/.test(error) && <> · The database is empty. Open <a className="underline" href="/api/setup">/api/setup</a> once to load the original dataset.</>}</div>;
  if (!o) return <div className="card">Loading…</div>;
  const t = o.totals, tg = o.target, f = o.funnel;

  const kpis = [
    { label: "Verified unique visitors", value: num(t.verified_visitors), goal: tg?.visitors_goal, actual: t.verified_visitors, note: o.event_over ? `${num(t.walk_in_visitors)} were walk-ins with no registration` : `Projected: ${num(o.projected_visitors)} (assumption: confirmed × ${pct(o.settings.assumed_show_rate)} show rate)` },
    { label: "Registered (external people)", value: num(t.registrations), goal: tg?.registration_goal, actual: t.registrations },
    { label: "Identified external people", value: num(t.identified), goal: tg?.identified_goal, actual: t.identified },
    { label: "Marketing spend", value: inr(t.spend_inr), goal: tg?.budget_inr, actual: t.spend_inr, money: true, note: `Cost per verified visitor: ${t.verified_visitors ? inr(t.spend_inr / t.verified_visitors) : "— (pre-event)"}` },
  ];
  const stages = [
    ["Impressions", f.impressions, "anonymous"], ["Clicks", f.clicks, "anonymous"], ["Landing sessions", f.landing_page_sessions, "anonymous"],
    ["Identified people", f.identified_people, "people"], ["Registered", f.registrations, "people"], ["Confirmed (latest status)", f.confirmed, "people"], ["Verified visitors", f.verified_visitors, "people"],
  ] as const;
  const scale = o.campaigns.filter((c: any) => c.recommendation.action === "scale").length;
  const stop = o.campaigns.filter((c: any) => c.recommendation.action === "stop").length;

  return (
    <>
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <h1 className="text-xl font-bold">Attendee growth: CampusFest 2025</h1>
          <p className="text-sm text-gray-500">Snapshot at end of {date} IST · targets: <b>{tg?.target_version ?? "none yet"}</b> · {o.event_over ? "event finished (12–13 Apr)" : "pre-event"} · synthetic data</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {kpis.map((k) => {
          const p = k.goal ? k.actual / k.goal : null;
          const good = k.money ? (p ?? 0) <= 1 : (p ?? 0) >= 1;
          return (
            <div key={k.label} className="card">
              <div className="text-xs uppercase tracking-wide text-gray-500">{k.label}</div>
              <div className="text-2xl font-bold mt-1">{k.value}</div>
              {k.goal != null && (
                <>
                  <div className="text-xs text-gray-600 mt-1">{k.money ? "Budget" : "Target"} {k.money ? inr(k.goal) : num(k.goal)} · <span className={good ? "text-emerald-700" : "text-rose-700"}>{pct(p)} {k.money ? "used" : "of target"}</span></div>
                  <div className="h-1.5 bg-gray-100 rounded mt-2"><div className={`h-1.5 rounded ${good ? "bg-emerald-500" : "bg-rose-500"}`} style={{ width: `${Math.min(100, (p ?? 0) * 100)}%` }} /></div>
                </>
              )}
              {k.note && <div className="text-xs text-gray-500 mt-2">{k.note}</div>}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        <div className="card">
          <h2 className="font-semibold mb-1">Funnel</h2>
          <p className="text-xs text-gray-500 mb-2">Grey stages are anonymous platform events (not unique people). Indigo stages are distinct identified external people.</p>
          <div className="space-y-1">
            {stages.map(([name, v, kind], i) => {
              const prev = i > 0 ? stages[i - 1][1] : null;
              const max = kind === "anonymous" ? f.impressions : f.identified_people;
              return (
                <div key={name} className="flex items-center gap-2 text-sm">
                  <div className="w-44 shrink-0 text-gray-700">{name}</div>
                  <div className="flex-1 bg-gray-50 rounded h-5 relative"><div className={`h-5 rounded ${kind === "anonymous" ? "bg-gray-300" : "bg-indigo-500"}`} style={{ width: `${Math.max(1, (v / max) * 100)}%` }} /></div>
                  <div className="w-20 text-right font-medium">{num(v)}</div>
                  <div className="w-16 text-right text-xs text-gray-500">{prev && i !== 3 ? pct(v / prev, 1) : ""}</div>
                </div>
              );
            })}
          </div>
          {o.confirmed_no_shows != null && <p className="text-sm mt-3 text-amber-800 bg-amber-50 rounded p-2"><b>{num(o.confirmed_no_shows)}</b> people held a confirmed registration but never got a verified admission: the biggest single leak.</p>}
        </div>
        <div className="card">
          <h2 className="font-semibold mb-2">Cumulative registrations & visitors vs target</h2>
          <div className="h-64">
            <ResponsiveContainer>
              <LineChart data={ts ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} minTickGap={30} />
                <YAxis tick={{ fontSize: 11 }} domain={[0, (max: number) => Math.max(max, tg?.registration_goal ?? 0, tg?.visitors_goal ?? 0)]} />
                <Tooltip />
                <Legend />
                {tg && <ReferenceLine y={tg.registration_goal} stroke="#6366f1" strokeDasharray="4 4" label={{ value: "Reg. target", fontSize: 10, fill: "#6366f1" }} />}
                {tg && <ReferenceLine y={tg.visitors_goal} stroke="#10b981" strokeDasharray="4 4" label={{ value: "Visitor target", fontSize: 10, fill: "#10b981" }} />}
                <Line type="monotone" dataKey="cumulative_registrations" name="Registrations" stroke="#6366f1" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="cumulative_visitors" name="Verified visitors" stroke="#10b981" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <h2 className="font-semibold">Campaign scorecard & decisions</h2>
          <span className="text-xs text-gray-500">{scale} to scale · {stop} to stop · thresholds editable in <Link href="/settings" className="underline">Settings</Link></span>
        </div>
        <table className="w-full">
          <thead><tr>{["Campaign", "Owner", "Spend", "Assumed budget", "Identified", "Registered", "Reg. rate", "Attended", "Show rate", "₹ / reg.", "₹ / attendee", "Weakest stage vs avg", "Decision (hover for why)"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>
            {[...o.campaigns].sort((a: any, b: any) => (a.cost_per_attendee ?? 1e9) - (b.cost_per_attendee ?? 1e9)).map((c: any) => (
              <tr key={c.campaign_id} className="hover:bg-gray-50">
                <td className="td"><Link href={`/campaigns/${c.campaign_id}`} className="text-indigo-700 hover:underline font-medium">{c.campaign_name}</Link>{c.campaign_status !== "active" && <span className="badge bg-gray-200 ml-1">{c.campaign_status}</span>}</td>
                <td className="td">{c.owner_name}</td>
                <td className="td">{inr(c.spend_inr)}</td>
                <td className={`td ${c.budget_used > 1 ? "text-rose-700" : ""}`}>{inr(c.planned_budget_inr)} <span className="text-xs text-gray-400">({pct(c.budget_used)})</span></td>
                <td className="td">{num(c.identified_people)}</td>
                <td className="td">{num(c.registrations)}</td>
                <td className="td">{pct(c.reg_rate)}</td>
                <td className="td">{num(c.attended)}</td>
                <td className={`td ${c.show_rate != null && c.show_rate < o.settings.min_show_rate ? "text-rose-700 font-semibold" : ""}`}>{pct(c.show_rate)}</td>
                <td className="td">{inr(c.cost_per_registration)}</td>
                <td className="td font-semibold">{inr(c.cost_per_attendee)}</td>
                <td className="td text-xs" title={c.bottleneck?.stage}>{c.bottleneck ? `${c.bottleneck.stage.split(" (")[0]} ${pct(c.bottleneck.vs_average)}` : "—"}</td>
                <td className="td" title={c.recommendation.reasons.join(" ")}><span className={`badge ${ACTION_STYLE[c.recommendation.action]}`}>{c.recommendation.action}</span><div className="text-[11px] text-gray-500 max-w-[220px] truncate">{c.recommendation.reasons[0]}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-gray-500 mt-2">Attribution = recorded acquisition source of the registration. It shows association, not proven incremental impact. Per-campaign budgets are an assumed split of the total budget (source data has only the total).</p>
      </div>

      <div className="card">
        <h2 className="font-semibold mb-2">Cost per verified attendee by campaign</h2>
        <div className="h-56">
          <ResponsiveContainer>
            <BarChart data={o.campaigns.filter((c: any) => c.cost_per_attendee).map((c: any) => ({ name: c.campaign_name, value: Math.round(c.cost_per_attendee) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => inr(Number(v))} />
              <ReferenceLine y={o.settings.stop_cost_per_attendee} stroke="#e11d48" strokeDasharray="4 4" label={{ value: "Stop", fontSize: 10, fill: "#e11d48" }} />
              <ReferenceLine y={o.settings.scale_max_cost_per_attendee} stroke="#059669" strokeDasharray="4 4" label={{ value: "Scale", fontSize: 10, fill: "#059669" }} />
              <Bar dataKey="value" name="₹ per verified attendee" fill="#6366f1" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  );
}
