"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, useApp, useData } from "@/components/AppContext";
import { inr, num, pct, laterSpend, ACTION_STYLE } from "@/components/format";

const FIELDS = ["impressions", "clicks", "reported_reach", "landing_page_sessions", "registration_starts", "marketing_spend_inr"] as const;

export default function CampaignDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { date, refresh } = useApp();
  const { data: o } = useData<any>(`/api/overview?date=${date}`);
  const { data: daily } = useData<any[]>(`/api/campaigns/${id}/daily`);
  const { data: ts } = useData<any[]>(`/api/timeseries?campaign=${id}&date=${date}`);
  const c = o?.campaigns.find((x: any) => x.campaign_id === id);
  const [form, setForm] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const [edit, setEdit] = useState<Record<string, any>>({});
  const [newRow, setNewRow] = useState<any>({ day: date });
  useEffect(() => { if (c && !form) setForm({ status: c.campaign_status, planned_budget_inr: c.planned_budget_inr ?? "", owner_name: c.owner_name, notes: "" }); }, [c, form]);
  if (!o || !c) return <div className="card">Loading…</div>;

  const save = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg(ok); refresh(); } catch (e: any) { setMsg("Error: " + e.message); } };

  return (
    <>
      <Link href="/campaigns" className="text-sm text-indigo-700">← Campaigns</Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{c.campaign_name}</h1>
        <span className={`badge ${ACTION_STYLE[c.recommendation.action]}`}>{c.recommendation.action}</span>
        <span className="text-sm text-slate-500">{c.recommendation.reasons.join(" ")}</span>
      </div>
      {o.event_over && c.spend_posted_after_as_of_inr !== 0 && (
        <div className="text-sm text-amber-900 bg-amber-50 ring-1 ring-amber-200 rounded-xl px-3.5 py-2.5">Figures are a snapshot at the end of {date}: {laterSpend(c.spend_posted_after_as_of_inr)}, so final spend is {inr(c.spend_inr + c.spend_posted_after_as_of_inr)} and final cost per verified attendee is {inr((c.spend_inr + c.spend_posted_after_as_of_inr) / Math.max(1, c.attended))}.</div>
      )}
      {msg && <div className="text-sm bg-indigo-50 text-indigo-800 rounded p-2">{msg}</div>}
      <div className="@container space-y-5">
      <div className="grid grid-cols-2 @xl:grid-cols-4 @6xl:grid-cols-8 gap-3">
        {[["Spend", inr(c.spend_inr)], ["Clicks", num(c.clicks)], ["Identified", num(c.identified_people)], ["Registered", num(c.registrations)], ["Confirmed", num(c.confirmed)], ["Attended", num(c.attended)], ["Show rate", pct(c.show_rate)], ["₹ / attendee", inr(c.cost_per_attendee)]].map(([k, v]) => (
          <div key={k} className="card !p-3.5"><div className="text-[11px] font-medium text-slate-500">{k}</div><div className="text-lg font-semibold tabular-nums text-slate-900 mt-0.5">{v}</div></div>
        ))}
      </div>
      <div className="grid grid-cols-1 @2xl:grid-cols-3 gap-4">
        <div className="card space-y-3">
          <h2 className="card-title">Manage campaign</h2>
          {form && <>
            <label className="block text-xs font-medium text-slate-600 space-y-1">Status <select className="input w-full" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{["active", "paused", "stopped"].map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="block text-xs font-medium text-slate-600 space-y-1">Planned budget (₹) <input type="number" className="input w-full" value={form.planned_budget_inr} onChange={(e) => setForm({ ...form, planned_budget_inr: e.target.value })} /></label>
            <label className="block text-xs font-medium text-slate-600 space-y-1">Owner <input className="input w-full" value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} /></label>
            <label className="block text-xs font-medium text-slate-600 space-y-1">Notes <textarea className="input w-full" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            <button className="btn btn-primary" onClick={() => save(() => api(`/api/campaigns/${id}`, "PATCH", { ...form, planned_budget_inr: form.planned_budget_inr === "" ? null : Number(form.planned_budget_inr), notes: form.notes || null }), "Campaign saved.")}>Save campaign</button>
          </>}
        </div>
        <div className="card @2xl:col-span-2">
          <h2 className="card-title mb-3">Daily spend &amp; new registrations</h2>
          <div className="h-64"><ResponsiveContainer><BarChart data={ts ?? []}><CartesianGrid strokeDasharray="3 3" stroke="#eee" /><XAxis dataKey="day" tick={{ fontSize: 10 }} minTickGap={30} /><YAxis yAxisId="l" tick={{ fontSize: 10 }} /><YAxis yAxisId="r" orientation="right" tick={{ fontSize: 10 }} /><Tooltip /><Bar yAxisId="l" dataKey="spend_inr" name="Spend ₹" fill="#a5b4fc" /><Bar yAxisId="r" dataKey="registrations" name="New registrations" fill="#10b981" /></BarChart></ResponsiveContainer></div>
        </div>
      </div>
      <div className="card">
        <h2 className="card-title">Daily marketing data (editable)</h2>
        <p className="card-sub mb-3">Edit a value and press Save on that row, or add a day. Spend can be negative for a vendor credit. Edited rows are flagged.</p>
        <div className="flex flex-wrap gap-3 items-end mb-4 rounded-xl bg-slate-50 p-3">
          <label className="text-[11px] font-medium text-slate-600 space-y-0.5 flex flex-col">Day <input type="date" className="input" value={newRow.day} onChange={(e) => setNewRow({ ...newRow, day: e.target.value })} /></label>
          {FIELDS.map((f) => <label key={f} className="text-[11px] font-medium text-slate-600 space-y-0.5 flex flex-col capitalize">{f.replace(/_/g, " ")} <input type="number" className="input w-28" value={newRow[f] ?? ""} onChange={(e) => setNewRow({ ...newRow, [f]: e.target.value })} /></label>)}
          <button className="btn btn-primary" onClick={() => save(() => api(`/api/campaigns/${id}/daily`, "POST", Object.fromEntries(Object.entries(newRow).filter(([, v]) => v !== "").map(([k, v]) => [k, k === "day" ? v : Number(v)]))), `Saved data for ${newRow.day}.`)}>Add / update day</button>
        </div>
        <div className="max-h-[560px] overflow-auto rounded-lg border border-slate-100">
        <table className="w-full">
          <thead className="sticky top-0 z-10 bg-white"><tr><th className="th">Date</th>{FIELDS.map((f) => <th key={f} className="th">{f.replace(/_/g, " ")}</th>)}<th className="th"></th></tr></thead>
          <tbody>
            {(daily ?? []).map((r) => {
              const e = edit[r.activity_id] ?? {};
              return (
                <tr key={r.activity_id} className={r.edited ? "bg-amber-50" : ""}>
                  <td className="td">{r.activity_date}{r.edited && <span className="badge bg-amber-200 ml-1">edited</span>}</td>
                  {FIELDS.map((f) => <td key={f} className="td"><input type="number" className="input w-[84px] !py-1" value={e[f] ?? r[f]} onChange={(ev) => setEdit({ ...edit, [r.activity_id]: { ...e, [f]: ev.target.value } })} /></td>)}
                  <td className="td">{Object.keys(e).length > 0 && <button className="btn" onClick={() => save(async () => { await api(`/api/campaigns/${id}/daily`, "POST", { day: r.activity_date, ...Object.fromEntries(Object.entries(e).map(([k, v]) => [k, Number(v)])) }); setEdit({ ...edit, [r.activity_id]: undefined }); }, `Saved ${r.activity_date}.`)}>Save</button>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </div>
      </div>
    </>
  );
}
