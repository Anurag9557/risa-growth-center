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
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        <div className="card">
          <h2 className="font-semibold mb-2">Decision thresholds & assumptions</h2>
          {data?.settings.map((s: any) => (
            <div key={s.key} className="flex items-center gap-2 py-1 text-sm border-t border-slate-100">
              <span className={`badge ${s.kind === "assumption" ? "bg-amber-100 text-amber-800" : "bg-slate-100"}`}>{s.kind}</span>
              <span className="flex-1">{s.label}</span>
              <input type="number" step="any" className="input w-24" defaultValue={s.value} onBlur={(e) => Number(e.target.value) !== s.value && run(() => api("/api/settings", "PATCH", { key: s.key, value: Number(e.target.value) }), `${s.key} saved.`)} />
            </div>
          ))}
        </div>
        <div className="card overflow-x-auto">
          <h2 className="font-semibold mb-2">Targets (dated versions from source)</h2>
          <table className="w-full"><thead><tr>{["Version", "Effective", "Identified", "Registrations", "Visitors", "Budget ₹"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>{data?.targets.map((t: any) => (
              <tr key={t.target_id}><td className="td">{t.target_version}</td><td className="td text-xs">{t.effective_at}</td>
                {["identified_external_people_goal", "registration_goal", "unique_external_visitors_goal", "marketing_budget_inr"].map((k) => (
                  <td key={k} className="td"><input type="number" className="input w-24" defaultValue={t[k]} onBlur={(e) => Number(e.target.value) !== t[k] && run(() => api(`/api/targets/${t.target_id}`, "PATCH", { [k]: Number(e.target.value) }), "Target saved.")} /></td>
                ))}</tr>))}</tbody></table>
        </div>
      </div>
      <div className="card">
        <h2 className="font-semibold">Original data</h2>
        <p className="text-sm text-slate-600">Restores every table (campaign data, tasks, initiatives, settings, targets) to the original dataset as loaded. Use it after testing with changed data.</p>
        <button className="btn mt-2 border-rose-300 text-rose-700" onClick={() => { if (window.confirm("Reset all data to the original dataset? Your edits and new tasks will be removed.")) run(() => api("/api/reset", "POST"), "Data reset to original."); }}>Reset to original data</button>
      </div>
      <div className="card overflow-x-auto">
        <h2 className="font-semibold mb-2">Change log</h2>
        <table className="w-full"><thead><tr>{["When", "Entity", "ID", "Action", "Detail"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{changes?.map((c) => <tr key={c.change_id}><td className="td text-xs">{new Date(c.occurred_at).toLocaleString("en-IN")}</td><td className="td">{c.entity}</td><td className="td">{c.entity_id}</td><td className="td">{c.action}</td><td className="td text-xs whitespace-normal">{JSON.stringify(c.detail)}</td></tr>)}</tbody></table>
        {!changes?.length && <p className="text-sm text-slate-500">No changes yet.</p>}
      </div>
    </>
  );
}
