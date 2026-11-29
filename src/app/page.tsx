"use client";
import Link from "next/link";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Line } from "recharts";
import { useState } from "react";
import { api, useApp, useData } from "@/components/AppContext";
import { PageHeader } from "@/components/Shell";
import { laterSpend, inr, num, pct, compactInr, ACTION_STYLE, ACTION_DOT } from "@/components/format";

const tip = { contentStyle: { borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12, boxShadow: "0 8px 24px -12px rgba(15,23,42,.25)" } };

function Verdict({ s }: { s?: any }) {
  if (!s) return null;
  const good = /MET|within|already|projected to meet/.test(s.status);
  const text = s.status.replace("target ", "").replace(/(\d{4,})/g, (m: string) => Number(m).toLocaleString("en-IN"));
  return <span className={`badge whitespace-nowrap ${good ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20" : "bg-rose-50 text-rose-700 ring-rose-600/20"}`}>{good ? "●" : "▲"} {text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()}</span>;
}

function Spark({ data, k, color }: { data: any[]; k: string; color: string }) {
  if (!data?.length) return <div className="h-10" />;
  return (
    <div className="h-10 -mx-1">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 2, bottom: 0, left: 0, right: 0 }}>
          <defs><linearGradient id={`g-${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.35} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
          <Area type="monotone" dataKey={k} stroke={color} strokeWidth={1.8} fill={`url(#g-${k})`} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** A task drafted from a decision-board card: the decision, its reasons and the campaign owner. */
function taskFor(c: any, s: any) {
  const a = c.recommendation.action;
  const stage = c.bottleneck?.stage?.split(" (")[0];
  const title = a === "scale" ? `Scale ${c.campaign_name} while cost per verified attendee stays at or below ${inr(s.scale_max_cost_per_attendee)}`
    : a === "stop" ? `Cut or stop ${c.campaign_name}`
    : `Fix ${stage ? stage.toLowerCase() : "the weakest stage"} for ${c.campaign_name}`;
  return { title, description: c.recommendation.reasons.join(" "), campaign_id: c.campaign_id, owner_name: c.owner_name, priority: a === "stop" ? "high" : "medium", source: "manual" };
}

export default function Dashboard() {
  const { date, refresh } = useApp();
  const { data: o, error } = useData<any>(`/api/overview?date=${date}`);
  const { data: ts } = useData<any[]>(`/api/timeseries?date=${date}`);
  const { data: tasks } = useData<any[]>("/api/tasks");
  const [made, setMade] = useState<Record<string, string>>({});
  if (error) return <div className="card text-rose-700">Could not load data: {error}{/does not exist/.test(error) && <> · The database is empty. Open <a className="underline" href="/api/setup">/api/setup</a> once to load the original dataset.</>}</div>;
  if (!o) return <Skeleton />;
  const t = o.totals, tg = o.target, f = o.funnel, s = o.settings;
  const st = Object.fromEntries((o.target_status ?? []).map((x: any) => [x.metric, x]));
  let run = 0;
  const series = (ts ?? []).map((d: any) => ({ ...d, cumulative_spend: (run += d.spend_inr) }));

  const kpis = [
    { label: "Verified unique visitors", value: num(t.verified_visitors), goal: tg?.visitors_goal, actual: t.verified_visitors, v: st.verified_unique_visitors, k: "cumulative_visitors", color: "#0d9488",
      foot: o.event_over ? `${num(t.walk_in_visitors)} walk-ins · ${num(o.confirmed_no_shows)} confirmed no-shows` : `Projection ${num(o.projected_visitors)} (assumed ${pct(s.assumed_show_rate)} show rate)` },
    { label: "Registered people", value: num(t.registrations), goal: tg?.registration_goal, actual: t.registrations, v: st.registrations, k: "cumulative_registrations", color: "#4f46e5", foot: `${pct(f.confirmed / Math.max(1, f.registrations))} hold a confirmed status` },
    { label: "Identified people", value: num(t.identified), goal: tg?.identified_goal, actual: t.identified, v: st.identified_external_people, k: "", color: "#6366f1", foot: "Distinct external people who identified themselves" },
    { label: "Marketing spend", value: inr(t.spend_inr), goal: tg?.budget_inr, actual: t.spend_inr, v: st.marketing_spend_inr, k: "cumulative_spend", color: "#f59e0b", money: true, foot: o.spend_note
        ? `${inr(t.spend_inr / Math.max(1, t.verified_visitors))} per verified visitor · ${laterSpend(t.spend_posted_after_as_of_inr)}, final ${inr(t.spend_inr + t.spend_posted_after_as_of_inr)}`
        : t.verified_visitors ? `${inr(t.spend_inr / t.verified_visitors)} per verified visitor` : "Cost per visitor available after the event" },
  ];

  const stages = [
    { name: "Impressions", v: f.impressions, anon: true }, { name: "Clicks", v: f.clicks, anon: true }, { name: "Landing sessions", v: f.landing_page_sessions, anon: true },
    { name: "Identified people", v: f.identified_people }, { name: "Registered", v: f.registrations }, { name: "Confirmed", v: f.confirmed }, { name: "Verified visitors", v: f.verified_visitors },
  ];
  const groups: Record<string, any[]> = { scale: [], change: [], stop: [], keep: [], "too early": [] };
  for (const c of o.campaigns) groups[c.recommendation.action].push(c);
  const sorted = [...o.campaigns].sort((a: any, b: any) => (a.cost_per_attendee ?? 1e9) - (b.cost_per_attendee ?? 1e9));
  const maxCpa = Math.max(...o.campaigns.map((c: any) => c.cost_per_attendee ?? 0), s.stop_cost_per_attendee);
  const zone = (v: number) => (v > s.stop_cost_per_attendee ? "#e11d48" : v <= s.scale_max_cost_per_attendee ? "#10b981" : "#f59e0b");

  return (
    <>
      <PageHeader title="Attendee growth" subtitle={<>CampusFest 2025 · snapshot at end of <b className="text-slate-700">{date}</b> IST · targets: <b className="text-slate-700">{tg?.target_version ?? "none yet"}</b></>}>
        <span className={`chip ${o.event_over ? "bg-teal-50 text-teal-700" : "bg-amber-50 text-amber-700"}`}>{o.event_over ? "Event finished" : "Pre-event"}</span>
        <span className="chip">Synthetic data</span>
      </PageHeader>

      <div className="@container"><section className="grid gap-4 grid-cols-1 @md:grid-cols-2 @3xl:grid-cols-4">
        {kpis.map((k) => {
          const p = k.goal ? k.actual / k.goal : null;
          const good = k.money ? (p ?? 0) <= 1 : (p ?? 0) >= 1;
          return (
            <div key={k.label} className="card !p-4 flex flex-col">
              <div className="label">{k.label}</div>
              <div className="mt-2 text-[28px] leading-none font-semibold tracking-tight tnum">{k.value}</div>
              {k.goal != null && (
                <div className="mt-3 relative h-1.5 rounded-full bg-slate-100">
                  <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (p ?? 0) * 100)}%`, background: good ? k.color : "#e11d48" }} />
                  <div className="absolute -top-1 h-3.5 w-0.5 bg-slate-400 rounded" style={{ left: "calc(100% - 1px)" }} title="target" />
                </div>
              )}
              {k.goal != null && <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1"><span className="text-[11px] text-slate-500 tnum">{pct(p, 1)} of {k.money ? compactInr(k.goal) + " budget" : num(k.goal) + " target"}</span><Verdict s={k.v} /></div>}
              {k.k ? <Spark data={series} k={k.k} color={k.color} /> : <div className="h-10" />}
              <div className="text-xs text-slate-500 border-t border-slate-100 pt-2 mt-1">{k.foot}</div>
            </div>
          );
        })}
      </section></div>

      <section className="card">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <div><div className="card-title">Decision board</div><div className="card-sub">Each campaign scored against the thresholds in <Link href="/settings" className="underline">Settings</Link>: scale ≤ {inr(s.scale_max_cost_per_attendee)} per verified attendee with show rate ≥ {pct(s.min_show_rate)}, stop above {inr(s.stop_cost_per_attendee)}.</div></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(["scale", "change", "stop"] as const).map((a) => {
            const list = a === "change" ? [...groups.change, ...groups.keep, ...groups["too early"]] : groups[a];
            const head = { scale: ["Scale", "Cheap, high-intent attendees"], change: ["Change / watch", "Fix a weak stage before adding money"], stop: ["Stop or cut", "Too expensive per person through the gate"] }[a];
            return (
              <div key={a} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                <div className="flex items-center gap-2"><span className={`w-2 h-2 rounded-full ${ACTION_DOT[a]}`} /><div className="font-semibold text-sm">{head[0]}</div><span className="text-xs text-slate-400">{list.length}</span></div>
                <div className="text-[11px] text-slate-500 mb-2">{head[1]}</div>
                <div className="space-y-2">
                  {list.map((c: any) => {
                    const draft = taskFor(c, s);
                    const existing = (tasks ?? []).find((x) => x.title === draft.title && x.status !== "done");
                    const state = made[c.campaign_id] ?? (existing ? `open:${existing.task_id}` : "");
                    const create = async () => {
                      setMade((m) => ({ ...m, [c.campaign_id]: "saving" }));
                      try { const t = await api("/api/tasks", "POST", draft); setMade((m) => ({ ...m, [c.campaign_id]: `new:${t.task_id}` })); refresh(); }
                      catch (e: any) { setMade((m) => ({ ...m, [c.campaign_id]: `err:${e.message}` })); }
                    };
                    return (
                      <div key={c.campaign_id} className="rounded-lg bg-white border border-slate-200 px-3 py-2 hover:border-indigo-300 transition">
                        <Link href={`/campaigns/${c.campaign_id}`} className="block">
                          <div className="flex items-center justify-between gap-2"><span className="font-medium text-sm">{c.campaign_name}</span><span className="text-sm font-semibold tnum">{c.cost_per_attendee ? inr(c.cost_per_attendee) : "—"}<span className="text-[10px] text-slate-400 font-normal"> /attendee</span></span></div>
                          <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{c.recommendation.reasons[0]}</div>
                        </Link>
                        <div className="mt-2 pt-2 border-t border-slate-100 flex items-center gap-2 text-[11px]">
                          {state.startsWith("new:") || state.startsWith("open:")
                            ? <Link href="/tasks" className="text-emerald-700 font-medium hover:underline">✓ Task #{state.split(":")[1]} {state.startsWith("new:") ? "created" : "is open"} · view</Link>
                            : <button onClick={create} disabled={state === "saving"} title={draft.title} className="font-medium text-indigo-700 hover:text-indigo-900 disabled:opacity-50">{state === "saving" ? "Creating…" : "+ Create task"}</button>}
                          {state.startsWith("err:") && <span className="text-rose-700 truncate">{state.slice(4)}</span>}
                          <span className="ml-auto text-slate-400 truncate">owner {c.owner_name}</span>
                        </div>
                      </div>
                    );
                  })}
                  {!list.length && <div className="text-xs text-slate-400 px-1">None</div>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid grid-cols-1 2xl:grid-cols-5 gap-4">
        <div className="card 2xl:col-span-2">
          <div className="card-title">Funnel</div>
          <div className="card-sub mb-3">Grey: anonymous platform events (not people). Colour: distinct identified external people.</div>
          <div className="space-y-1.5">
            {stages.map((st2, i) => {
              const max = st2.anon ? f.impressions : f.identified_people;
              const prev = i > 0 && i !== 3 ? stages[i - 1].v : null;
              return (
                <div key={st2.name}>
                  {prev != null && <div className="pl-[124px] text-[10px] text-slate-400 tnum leading-3">↓ {pct(st2.v / prev, 1)}</div>}
                  {i === 3 && <div className="my-2 border-t border-dashed border-slate-200" />}
                  <div className="flex items-center gap-3">
                    <div className="w-[112px] shrink-0 text-xs text-slate-600">{st2.name}</div>
                    <div className="flex-1 h-6 rounded-md bg-slate-50 overflow-hidden">
                      <div className="h-full rounded-md" style={{ width: `${Math.max(1.5, (st2.v / max) * 100)}%`, background: st2.anon ? "#cbd5e1" : `linear-gradient(90deg,#4f46e5,#0d9488)` , opacity: st2.anon ? 1 : 0.55 + 0.45 * (st2.v / max) }} />
                    </div>
                    <div className="w-16 text-right text-sm font-semibold tnum">{num(st2.v)}</div>
                  </div>
                </div>
              );
            })}
          </div>
          {o.confirmed_no_shows != null && (
            <div className="mt-4 rounded-xl bg-amber-50 ring-1 ring-amber-200 p-3 text-sm text-amber-900">
              <b className="tnum">{num(o.confirmed_no_shows)}</b> people held a confirmed registration but never got a verified admission. That is the biggest single leak, and the target for bet #3 (no-show recovery).
            </div>
          )}
        </div>
        <div className="card 2xl:col-span-3">
          <div className="flex items-baseline justify-between"><div><div className="card-title">Cumulative progress vs target</div><div className="card-sub">Registrations and verified visitors per day, with target lines</div></div></div>
          <div className="h-72 mt-3">
            <ResponsiveContainer>
              <AreaChart data={series} margin={{ left: -10, right: 10, top: 10 }}>
                <defs>
                  <linearGradient id="gReg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4f46e5" stopOpacity={0.25} /><stop offset="100%" stopColor="#4f46e5" stopOpacity={0} /></linearGradient>
                  <linearGradient id="gVis" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0d9488" stopOpacity={0.3} /><stop offset="100%" stopColor="#0d9488" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#64748b" }} minTickGap={40} tickLine={false} axisLine={false} tickFormatter={(d) => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} domain={[0, (max: number) => Math.max(max, tg?.registration_goal ?? 0, tg?.visitors_goal ?? 0)]} />
                <Tooltip {...tip} />
                {tg && <ReferenceLine y={tg.registration_goal} stroke="#4f46e5" strokeDasharray="5 5" label={{ value: `Registration target ${num(tg.registration_goal)}`, position: "insideTopLeft", fontSize: 10, fill: "#4f46e5" }} />}
                {tg && <ReferenceLine y={tg.visitors_goal} stroke="#0d9488" strokeDasharray="5 5" label={{ value: `Visitor target ${num(tg.visitors_goal)}`, position: "insideTopLeft", fontSize: 10, fill: "#0d9488" }} />}
                <Area type="monotone" dataKey="cumulative_registrations" name="Registrations" stroke="#4f46e5" strokeWidth={2.2} fill="url(#gReg)" />
                <Area type="monotone" dataKey="cumulative_visitors" name="Verified visitors" stroke="#0d9488" strokeWidth={2.2} fill="url(#gVis)" />
                <Line dataKey="registrations" hide />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <div><div className="card-title">Campaign scorecard</div><div className="card-sub">Sorted by cost per verified attendee. Hover a decision to see the full reasoning.</div></div>
        </div>
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full">
            <thead><tr>{["Campaign", "Spend / assumed budget", "Registered", "Verified attendees", "₹ / verified attendee", "Weakest stage vs avg", "Decision"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>
              {sorted.map((c: any) => (
                <tr key={c.campaign_id} className="hover:bg-slate-50/70">
                  <td className="td"><Link href={`/campaigns/${c.campaign_id}`} className="font-medium text-slate-900 hover:text-indigo-700">{c.campaign_name}</Link><div className="text-[11px] text-slate-400">{c.owner_name}{c.campaign_status !== "active" ? ` · ${c.campaign_status}` : ""}</div></td>
                  <td className="td"><div>{inr(c.spend_inr)}</div><div className={`text-[11px] ${c.budget_used > 1 ? "text-rose-600" : "text-slate-400"}`}>{pct(c.budget_used)} of {compactInr(c.planned_budget_inr)}</div></td>
                  <td className="td"><div>{num(c.registrations)}</div><div className="text-[11px] text-slate-400">{pct(c.reg_rate)} of {num(c.identified_people)} identified</div></td>
                  <td className="td"><div>{num(c.attended)}</div><div className={`text-[11px] ${c.show_rate != null && c.show_rate < s.min_show_rate ? "text-rose-600 font-semibold" : "text-slate-400"}`}>{pct(c.show_rate)} show rate</div></td>
                  <td className="td min-w-[170px]">
                    <div className="flex items-center gap-2"><span className="font-semibold w-12">{inr(c.cost_per_attendee)}</span>
                      <div className="flex-1 h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${((c.cost_per_attendee ?? 0) / maxCpa) * 100}%`, background: zone(c.cost_per_attendee ?? 0) }} /></div></div>
                    <div className="text-[11px] text-slate-400">{inr(c.cost_per_registration)} per registration</div>
                  </td>
                  <td className="td text-xs text-slate-600" title={c.bottleneck?.stage}>{c.bottleneck ? <>{c.bottleneck.stage.split(" (")[0]} <span className="text-rose-600 tnum">{pct(c.bottleneck.vs_average)}</span></> : "—"}</td>
                  <td className="td" title={c.recommendation.reasons.join(" ")}><span className={`badge ${ACTION_STYLE[c.recommendation.action]}`}>{c.recommendation.action}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-slate-500 mt-3">Attribution is the registration&apos;s recorded acquisition source. It shows association, not proven incremental impact. Per-campaign budgets are an assumed split of the total budget, because the source data has only the total.</p>
      </section>

      <section className="card">
        <div className="card-title">Cost per verified attendee</div>
        <div className="card-sub">Green: within the scale threshold · amber: in between · red: above the stop threshold</div>
        <div className="h-64 mt-3">
          <ResponsiveContainer>
            <BarChart data={sorted.filter((c: any) => c.cost_per_attendee).map((c: any) => ({ name: c.campaign_name, value: Math.round(c.cost_per_attendee) }))} margin={{ left: -10, right: 10, top: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} interval={0} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
              <Tooltip {...tip} formatter={(v) => [inr(Number(v)), "₹ per verified attendee"]} cursor={{ fill: "#f1f5f9" }} />
              <ReferenceLine y={s.stop_cost_per_attendee} stroke="#e11d48" strokeDasharray="5 5" label={{ value: `Stop ${inr(s.stop_cost_per_attendee)}`, position: "insideTopLeft", fontSize: 10, fill: "#e11d48" }} />
              <ReferenceLine y={s.scale_max_cost_per_attendee} stroke="#10b981" strokeDasharray="5 5" label={{ value: `Scale ${inr(s.scale_max_cost_per_attendee)}`, position: "insideTopLeft", fontSize: 10, fill: "#059669" }} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={56}>
                {sorted.filter((c: any) => c.cost_per_attendee).map((c: any) => <Cell key={c.campaign_id} fill={zone(c.cost_per_attendee)} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </>
  );
}

function Skeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-64 bg-slate-200 rounded-lg" />
      <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-44 bg-white rounded-2xl border border-slate-200" />)}</div>
      <div className="h-64 bg-white rounded-2xl border border-slate-200" />
    </div>
  );
}
