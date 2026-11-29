"use client";
import { PageHeader } from "@/components/Shell";
import { useState } from "react";
import { api, useApp, useData } from "@/components/AppContext";

const STATUSES = ["todo", "in_progress", "blocked", "done"];
const PRIORITY_DOT: Record<string, string> = { high: "bg-rose-500", medium: "bg-amber-400", low: "bg-slate-300" };
const blank = { title: "", description: "", campaign_id: "", initiative_id: "", owner_name: "", due_date: "", priority: "medium" };

export default function Tasks() {
  const { refresh, date } = useApp();
  const { data: tasks, error } = useData<any[]>("/api/tasks");
  const { data: camps } = useData<any[]>("/api/campaigns");
  const { data: inits } = useData<any[]>("/api/initiatives");
  const [f, setF] = useState<any>(blank);
  const [filter, setFilter] = useState("all");
  const [msg, setMsg] = useState("");
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg(ok); refresh(); } catch (e: any) { setMsg("Error: " + e.message); } };
  const clean = (o: any) => ({ ...o, campaign_id: o.campaign_id || null, initiative_id: o.initiative_id ? Number(o.initiative_id) : null, due_date: o.due_date || null, owner_name: o.owner_name || null, description: o.description || null });
  const today = date; // overdue is judged against the "data as of" date, not the real clock
  const count = (k: string) => (tasks ?? []).filter((t) => k === "all" || t.status === k || (k === "ai" && t.source === "ai_copilot")).length;
  const shown = (tasks ?? []).filter((t) => filter === "all" || t.status === filter || (filter === "ai" && t.source === "ai_copilot"));

  return (
    <>
      <PageHeader title="Tasks & action items" />
      {msg && <div className="text-sm bg-indigo-50 text-indigo-800 rounded p-2">{msg}</div>}
      {error && <div className="text-rose-700">{error}</div>}
      <div className="@container space-y-5">
      <form className="card grid grid-cols-1 @2xl:grid-cols-6 gap-3 items-end" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/api/tasks", "POST", clean(f)); setF(blank); }, "Task created."); }}>
        <div className="@2xl:col-span-6 card-title">New task</div>
        <label className="@2xl:col-span-2 text-xs font-medium text-slate-600 space-y-1">Title<input required minLength={3} className="input w-full" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label className="text-xs font-medium text-slate-600 space-y-1">Campaign<select className="input w-full" value={f.campaign_id} onChange={(e) => setF({ ...f, campaign_id: e.target.value })}><option value="">—</option>{camps?.map((c) => <option key={c.campaign_id} value={c.campaign_id}>{c.campaign_name}</option>)}</select></label>
        <label className="text-xs font-medium text-slate-600 space-y-1">Initiative<select className="input w-full" value={f.initiative_id} onChange={(e) => setF({ ...f, initiative_id: e.target.value })}><option value="">—</option>{inits?.map((i) => <option key={i.initiative_id} value={i.initiative_id}>{i.rank}. {i.name}</option>)}</select></label>
        <label className="text-xs font-medium text-slate-600 space-y-1">Owner<input className="input w-full" value={f.owner_name} onChange={(e) => setF({ ...f, owner_name: e.target.value })} /></label>
        <label className="text-xs font-medium text-slate-600 space-y-1">Due<input type="date" className="input w-full" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></label>
        <label className="@2xl:col-span-4 text-xs font-medium text-slate-600 space-y-1">Description<input className="input w-full" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        <label className="text-xs font-medium text-slate-600 space-y-1">Priority<select className="input w-full" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>{["low", "medium", "high"].map((p) => <option key={p}>{p}</option>)}</select></label>
        <button className="btn btn-primary justify-center">Add task</button>
      </form>
      <div className="flex gap-1.5 flex-wrap">
        {["all", ...STATUSES, "ai"].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`btn ${filter === s ? "btn-primary" : ""}`}>
            {s === "ai" ? "From analyst" : s === "all" ? "All" : s.replace("_", " ")}
            <span className={`text-[11px] tabular-nums ${filter === s ? "text-indigo-100" : "text-slate-400"}`}>{count(s)}</span>
          </button>
        ))}
      </div>
      <div className="card p-0 divide-y divide-slate-100 overflow-hidden">
        {shown.map((t) => {
          const overdue = t.due_date && t.due_date < today && t.status !== "done";
          return (
            <div key={t.task_id} className={`flex flex-col @3xl:flex-row gap-3 @3xl:items-center px-5 py-4 ${t.status === "done" ? "opacity-60" : ""}`}>
              <div className="flex gap-3 min-w-0 flex-1">
                <span title={`${t.priority} priority`} className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${PRIORITY_DOT[t.priority] ?? "bg-slate-300"}`} />
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 leading-snug"><span className="text-slate-400 tabular-nums mr-1.5">#{t.task_id}</span>{t.title}</div>
                  {t.description && <div className="text-xs text-slate-500 mt-0.5">{t.description}</div>}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {t.campaign_name && <span className="chip py-0.5">{t.campaign_name}</span>}
                    {t.initiative_name && <span className="chip py-0.5 bg-teal-50 text-teal-800">{t.initiative_name}</span>}
                    {t.source === "ai_copilot" && <span className="chip py-0.5 bg-indigo-50 text-indigo-700">from analyst</span>}
                    {overdue && <span className="chip py-0.5 bg-rose-50 text-rose-700">overdue</span>}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 @3xl:justify-end @3xl:w-[440px] shrink-0 pl-5 @3xl:pl-0">
                <input aria-label="Owner" placeholder="Owner" className="input w-32" defaultValue={t.owner_name ?? ""} onBlur={(e) => e.target.value !== (t.owner_name ?? "") && run(() => api(`/api/tasks/${t.task_id}`, "PATCH", { owner_name: e.target.value || null }), "Owner updated.")} />
                <input aria-label="Due date" type="date" className={`input w-[140px] ${overdue ? "text-rose-700" : ""}`} defaultValue={t.due_date ?? ""} onChange={(e) => run(() => api(`/api/tasks/${t.task_id}`, "PATCH", { due_date: e.target.value || null }), "Due date updated.")} />
                <select aria-label="Priority" className="input" value={t.priority} onChange={(e) => run(() => api(`/api/tasks/${t.task_id}`, "PATCH", { priority: e.target.value }), "Priority updated.")}>{["low", "medium", "high"].map((p) => <option key={p}>{p}</option>)}</select>
                <select aria-label="Status" className="input" value={t.status} onChange={(e) => run(() => api(`/api/tasks/${t.task_id}`, "PATCH", { status: e.target.value }), "Status updated.")}>{STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select>
                <button className="text-xs text-rose-700 hover:underline px-1" onClick={() => run(() => api(`/api/tasks/${t.task_id}`, "DELETE"), "Task deleted.")}>Delete</button>
              </div>
            </div>
          );
        })}
        {!shown.length && <p className="text-sm text-slate-500 px-5 py-4">No tasks.</p>}
      </div>
      </div>
    </>
  );
}
