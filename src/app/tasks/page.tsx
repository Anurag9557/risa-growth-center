"use client";
import { PageHeader } from "@/components/Shell";
import { useState } from "react";
import { api, useApp, useData } from "@/components/AppContext";

const STATUSES = ["todo", "in_progress", "blocked", "done"];
const blank = { title: "", description: "", campaign_id: "", initiative_id: "", owner_name: "", due_date: "", priority: "medium" };

export default function Tasks() {
  const { refresh } = useApp();
  const { data: tasks, error } = useData<any[]>("/api/tasks");
  const { data: camps } = useData<any[]>("/api/campaigns");
  const { data: inits } = useData<any[]>("/api/initiatives");
  const [f, setF] = useState<any>(blank);
  const [filter, setFilter] = useState("all");
  const [msg, setMsg] = useState("");
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg(ok); refresh(); } catch (e: any) { setMsg("Error: " + e.message); } };
  const clean = (o: any) => ({ ...o, campaign_id: o.campaign_id || null, initiative_id: o.initiative_id ? Number(o.initiative_id) : null, due_date: o.due_date || null, owner_name: o.owner_name || null, description: o.description || null });
  const today = new Date().toISOString().slice(0, 10);
  const shown = (tasks ?? []).filter((t) => filter === "all" || t.status === filter || (filter === "ai" && t.source === "ai_copilot"));

  return (
    <>
      <PageHeader title="Tasks & action items" />
      {msg && <div className="text-sm bg-indigo-50 text-indigo-800 rounded p-2">{msg}</div>}
      {error && <div className="text-rose-700">{error}</div>}
      <form className="card grid grid-cols-1 md:grid-cols-6 gap-2 items-end" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/api/tasks", "POST", clean(f)); setF(blank); }, "Task created."); }}>
        <label className="md:col-span-2 text-sm">Title<input required minLength={3} className="input w-full" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label className="text-sm">Campaign<select className="input w-full" value={f.campaign_id} onChange={(e) => setF({ ...f, campaign_id: e.target.value })}><option value="">—</option>{camps?.map((c) => <option key={c.campaign_id} value={c.campaign_id}>{c.campaign_name}</option>)}</select></label>
        <label className="text-sm">Initiative<select className="input w-full" value={f.initiative_id} onChange={(e) => setF({ ...f, initiative_id: e.target.value })}><option value="">—</option>{inits?.map((i) => <option key={i.initiative_id} value={i.initiative_id}>{i.rank}. {i.name}</option>)}</select></label>
        <label className="text-sm">Owner<input className="input w-full" value={f.owner_name} onChange={(e) => setF({ ...f, owner_name: e.target.value })} /></label>
        <label className="text-sm">Due<input type="date" className="input w-full" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></label>
        <label className="md:col-span-4 text-sm">Description<input className="input w-full" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        <label className="text-sm">Priority<select className="input w-full" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>{["low", "medium", "high"].map((p) => <option key={p}>{p}</option>)}</select></label>
        <button className="btn btn-primary justify-center">Add task</button>
      </form>
      <div className="flex gap-1 flex-wrap">{["all", ...STATUSES, "ai"].map((s) => <button key={s} onClick={() => setFilter(s)} className={`btn ${filter === s ? "btn-primary" : ""}`}>{s === "ai" ? "from copilot" : s.replace("_", " ")}</button>)}</div>
      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead><tr>{["#", "Task", "Campaign / initiative", "Owner", "Due", "Priority", "Status", "Source", ""].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>
            {shown.map((t) => (
              <tr key={t.task_id} className={t.status === "done" ? "opacity-60" : ""}>
                <td className="td">{t.task_id}</td>
                <td className="td whitespace-normal min-w-[300px] max-w-md"><div className="font-medium">{t.title}</div><div className="text-xs text-slate-500">{t.description}</div></td>
                <td className="td text-xs">{t.campaign_name ?? "—"}{t.initiative_name ? <div className="text-slate-500">{t.initiative_name}</div> : null}</td>
                <td className="td"><input className="input w-28" defaultValue={t.owner_name ?? ""} onBlur={(e) => e.target.value !== (t.owner_name ?? "") && run(() => api(`/api/tasks/${t.task_id}`, "PATCH", { owner_name: e.target.value || null }), "Owner updated.")} /></td>
                <td className={`td ${t.due_date && t.due_date < today && t.status !== "done" ? "text-rose-700" : ""}`}><input type="date" className="input" defaultValue={t.due_date ?? ""} onChange={(e) => run(() => api(`/api/tasks/${t.task_id}`, "PATCH", { due_date: e.target.value || null }), "Due date updated.")} /></td>
                <td className="td"><select className="input" value={t.priority} onChange={(e) => run(() => api(`/api/tasks/${t.task_id}`, "PATCH", { priority: e.target.value }), "Priority updated.")}>{["low", "medium", "high"].map((p) => <option key={p}>{p}</option>)}</select></td>
                <td className="td"><select className="input" value={t.status} onChange={(e) => run(() => api(`/api/tasks/${t.task_id}`, "PATCH", { status: e.target.value }), "Status updated.")}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                <td className="td text-xs">{t.source === "ai_copilot" ? <span className="badge bg-indigo-100 text-indigo-700">copilot</span> : t.source}</td>
                <td className="td"><button className="text-xs text-rose-700 hover:underline" onClick={() => run(() => api(`/api/tasks/${t.task_id}`, "DELETE"), "Task deleted.")}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="text-sm text-slate-500 p-2">No tasks.</p>}
      </div>
    </>
  );
}
