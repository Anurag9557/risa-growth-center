"use client";
import { PageHeader } from "@/components/Shell";
import { useState } from "react";
import { api, useApp, useData } from "@/components/AppContext";

export default function Settings() {
  const { refresh } = useApp();
  const { data } = useData<any>("/api/settings");
  const { data: changes } = useData<any[]>("/api/changes");
  const [msg, setMsg] = useState("");
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg(ok); refresh(); } catch (e: any) { setMsg("Error: " + e.message); } };
  return (
    <>
      <PageHeader title="Settings & data" />
      {msg && <div className="text-sm bg-indigo-50 text-indigo-800 rounded p-2">{msg}</div>}
      <div className="@container space-y-5">
      <div className="grid grid-cols-1 @5xl:grid-cols-2 gap-4 items-start">
        <div className="card">
          <h2 className="card-title">Decision thresholds &amp; assumptions</h2>
          <p className="card-sub mb-3">The dashboard decisions and the analyst both read these live.</p>
          {data?.settings.map((s: any) => (
            <div key={s.key} className="flex items-center gap-3 py-2.5 text-sm border-t border-slate-100">
              <span className="flex-1 min-w-0">{s.label}<span className={`badge ml-2 align-middle ${s.kind === "assumption" ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-slate-50 text-slate-600 ring-slate-200"}`}>{s.kind}</span></span>
              <input type="number" step="any" className="input w-24" defaultValue={s.value} onBlur={(e) => Number(e.target.value) !== s.value && run(() => api("/api/settings", "PATCH", { key: s.key, value: Number(e.target.value) }), `${s.key} saved.`)} />
            </div>
          ))}
        </div>
        <div className="card">
          <h2 className="card-title">Targets</h2>
          <p className="card-sub mb-3">Dated versions from the source data. The version in effect on the &quot;data as of&quot; date is the one scored.</p>
          <div className="space-y-3">
            {data?.targets.map((t: any) => (
              <div key={t.target_id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap items-baseline gap-x-2"><span className="font-medium text-slate-900">{t.target_version}</span><span className="text-xs text-slate-500">effective {t.effective_at}</span></div>
                <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-3 mt-2">
                  {[["identified_external_people_goal", "Identified"], ["registration_goal", "Registrations"], ["unique_external_visitors_goal", "Verified visitors"], ["marketing_budget_inr", "Budget (₹)"]].map(([k, label]) => (
                    <label key={k} className="text-[11px] text-slate-500 space-y-0.5">{label}<input type="number" className="input w-full" defaultValue={t[k]} onBlur={(e) => Number(e.target.value) !== t[k] && run(() => api(`/api/targets/${t.target_id}`, "PATCH", { [k]: Number(e.target.value) }), "Target saved.")} /></label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="card">
        <h2 className="card-title">Original data</h2>
        <p className="text-sm text-slate-600">Restores every table (campaign data, tasks, initiatives, settings, targets) to the original dataset as loaded. Use it after testing with changed data.</p>
        <button className="btn mt-2 border-rose-300 text-rose-700" onClick={() => { if (window.confirm("Reset all data to the original dataset? Your edits and new tasks will be removed.")) run(() => api("/api/reset", "POST"), "Data reset to original."); }}>Reset to original data</button>
      </div>
      <div className="card overflow-x-auto">
        <h2 className="card-title mb-3">Change log</h2>
        <table className="w-full"><thead><tr>{["When", "Entity", "ID", "Action", "Detail"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{changes?.map((c) => <tr key={c.change_id}><td className="td text-xs">{new Date(c.occurred_at).toLocaleString("en-IN")}</td><td className="td">{c.entity}</td><td className="td">{c.entity_id}</td><td className="td">{c.action}</td><td className="td text-xs whitespace-normal">{JSON.stringify(c.detail)}</td></tr>)}</tbody></table>
        {!changes?.length && <p className="text-sm text-slate-500">No changes yet.</p>}
      </div>
      </div>
    </>
  );
}
