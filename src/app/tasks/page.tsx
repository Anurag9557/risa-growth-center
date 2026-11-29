"use client";
import { PageHeader } from "@/components/Shell";
import { useState } from "react";
import { api, useApp, useData } from "@/components/AppContext";

const COLUMNS = [
  { key: "todo", label: "To do", dot: "bg-slate-400" },
  { key: "in_progress", label: "In progress", dot: "bg-indigo-500" },
  { key: "blocked", label: "Blocked", dot: "bg-rose-500" },
  { key: "done", label: "Done", dot: "bg-emerald-500" },
];
const PRIORITY_DOT: Record<string, string> = { high: "bg-rose-500", medium: "bg-amber-400", low: "bg-slate-300" };
const blank = { title: "", description: "", campaign_id: "", initiative_id: "", owner_name: "", due_date: "", priority: "medium" };

export default function Tasks() {
  const { refresh, date } = useApp();
  const { data: tasks, error } = useData<any[]>("/api/tasks");
  const { data: camps } = useData<any[]>("/api/campaigns");
  const { data: inits } = useData<any[]>("/api/initiatives");
  const [f, setF] = useState<any>(blank);
  const [showForm, setShowForm] = useState(false);
  const [onlyAi, setOnlyAi] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg(ok); refresh(); } catch (e: any) { setMsg("Error: " + e.message); } };
  const patch = (id: number, body: any, ok: string) => run(() => api(`/api/tasks/${id}`, "PATCH", body), ok);
  const clean = (o: any) => ({ ...o, campaign_id: o.campaign_id || null, initiative_id: o.initiative_id ? Number(o.initiative_id) : null, due_date: o.due_date || null, owner_name: o.owner_name || null, description: o.description || null });
  const shown = (tasks ?? []).filter((t) => !onlyAi || t.source === "ai_copilot");
  const fmtDue = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

  return (
    <>
      <PageHeader title="Tasks" subtitle={<>Drag a card between columns, or change its status on the card. Overdue is judged against the &quot;data as of&quot; date ({date}).</>}>
        <button onClick={() => setOnlyAi((v) => !v)} className={`btn ${onlyAi ? "btn-primary" : ""}`}>From analyst only</button>
        <button onClick={() => setShowForm((v) => !v)} className="btn btn-primary">{showForm ? "Close" : "+ New task"}</button>
      </PageHeader>
      {msg && <div className="text-sm bg-indigo-50 text-indigo-800 rounded-lg px-3 py-2">{msg}</div>}
      {error && <div className="text-rose-700">{error}</div>}
      <div className="@container space-y-5">
        {showForm && (
          <form className="card grid grid-cols-1 @2xl:grid-cols-6 gap-3 items-end" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/api/tasks", "POST", clean(f)); setF(blank); setShowForm(false); }, "Task created."); }}>
            <label className="@2xl:col-span-2 text-xs font-medium text-slate-600 space-y-1">Title<input required minLength={3} className="input w-full" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
            <label className="text-xs font-medium text-slate-600 space-y-1">Campaign<select className="input w-full" value={f.campaign_id} onChange={(e) => setF({ ...f, campaign_id: e.target.value })}><option value="">—</option>{camps?.map((c) => <option key={c.campaign_id} value={c.campaign_id}>{c.campaign_name}</option>)}</select></label>
            <label className="text-xs font-medium text-slate-600 space-y-1">Bet<select className="input w-full" value={f.initiative_id} onChange={(e) => setF({ ...f, initiative_id: e.target.value })}><option value="">—</option>{inits?.map((i) => <option key={i.initiative_id} value={i.initiative_id}>{i.rank}. {i.name}</option>)}</select></label>
            <label className="text-xs font-medium text-slate-600 space-y-1">Owner<input className="input w-full" value={f.owner_name} onChange={(e) => setF({ ...f, owner_name: e.target.value })} /></label>
            <label className="text-xs font-medium text-slate-600 space-y-1">Due<input type="date" className="input w-full" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></label>
            <label className="@2xl:col-span-4 text-xs font-medium text-slate-600 space-y-1">Description<input className="input w-full" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
            <label className="text-xs font-medium text-slate-600 space-y-1">Priority<select className="input w-full" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>{["low", "medium", "high"].map((p) => <option key={p}>{p}</option>)}</select></label>
            <button className="btn btn-primary justify-center">Add task</button>
          </form>
        )}

        <div className="grid grid-cols-1 @xl:grid-cols-2 @5xl:grid-cols-4 gap-4 items-start">
          {COLUMNS.map((col) => {
            const list = shown.filter((t) => t.status === col.key);
            return (
              <section key={col.key} aria-label={col.label}
                onDragOver={(e) => { e.preventDefault(); setDragOver(col.key); }}
                onDragLeave={() => setDragOver((d) => (d === col.key ? null : d))}
                onDrop={(e) => { e.preventDefault(); setDragOver(null); const id = Number(e.dataTransfer.getData("text/plain")); const t = tasks?.find((x) => x.task_id === id); if (t && t.status !== col.key) patch(id, { status: col.key }, `Moved #${id} to ${col.label}.`); }}
                className={`relative overflow-hidden rounded-2xl bg-slate-100/70 p-3 pt-4 min-h-[160px] transition ${dragOver === col.key ? "ring-2 ring-indigo-400 bg-indigo-50/60" : ""}`}>
                <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${col.dot}`} />
                <div className="flex items-center gap-2 px-1 pb-2">
                  <span className={`w-2 h-2 rounded-full ${col.dot}`} /><span className="text-sm font-semibold text-slate-800">{col.label}</span>
                  <span className="ml-auto text-xs tabular-nums text-slate-500 bg-white rounded-full px-2 py-0.5 ring-1 ring-slate-200">{list.length}</span>
                </div>
                <div className="space-y-2.5">
                  {list.map((t) => {
                    const overdue = t.due_date && t.due_date < date && t.status !== "done";
                    return (
                      <article key={t.task_id} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(t.task_id)); e.dataTransfer.effectAllowed = "move"; }}
                        className={`rounded-xl bg-white border border-slate-200 p-3 shadow-sm cursor-grab active:cursor-grabbing hover:border-indigo-300 transition ${t.status === "done" ? "opacity-70" : ""}`}>
                        <div className="flex items-start gap-2">
                          <span title={`${t.priority} priority`} className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${PRIORITY_DOT[t.priority] ?? "bg-slate-300"}`} />
                          <div className={`text-sm font-medium leading-snug text-slate-900 ${t.status === "done" ? "line-through decoration-slate-300" : ""}`}><span className="text-slate-400 tabular-nums mr-1">#{t.task_id}</span>{t.title}</div>
                        </div>
                        {t.description && <p className="text-xs text-slate-500 mt-1 line-clamp-3">{t.description}</p>}
                        <div className="flex flex-wrap gap-1 mt-2">
                          {t.campaign_name && <span className="chip py-0.5 text-[11px]">{t.campaign_name}</span>}
                          {t.initiative_name && <span className="chip py-0.5 text-[11px] bg-teal-50 text-teal-800">{t.initiative_name}</span>}
                          {t.source === "ai_copilot" && <span className="chip py-0.5 text-[11px] bg-indigo-50 text-indigo-700">from analyst</span>}
                        </div>
                        <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                          <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 grid place-items-center text-[10px] font-semibold shrink-0">{(t.owner_name ?? "?").split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
                          <span className="truncate">{t.owner_name ?? "Unassigned"}</span>
                          {t.due_date && <span className={`ml-auto shrink-0 tabular-nums ${overdue ? "text-rose-700 font-semibold" : ""}`}>{overdue ? "Overdue · " : "Due "}{fmtDue(t.due_date)}</span>}
                        </div>
                        <div className="flex items-center gap-2 mt-2">
                          <select aria-label="Status" className="input !py-1 !text-xs flex-1" value={t.status} onChange={(e) => patch(t.task_id, { status: e.target.value }, "Status updated.")}>{COLUMNS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
                          <button onClick={() => setEditing(editing === t.task_id ? null : t.task_id)} className="text-xs text-indigo-700 hover:underline px-1">{editing === t.task_id ? "Close" : "Edit"}</button>
                        </div>
                        {editing === t.task_id && (
                          <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-100">
                            <label className="col-span-2 text-[11px] text-slate-500 space-y-0.5">Owner<input className="input w-full !py-1" defaultValue={t.owner_name ?? ""} onBlur={(e) => e.target.value !== (t.owner_name ?? "") && patch(t.task_id, { owner_name: e.target.value || null }, "Owner updated.")} /></label>
                            <label className="text-[11px] text-slate-500 space-y-0.5">Due<input type="date" className="input w-full !py-1" defaultValue={t.due_date ?? ""} onChange={(e) => patch(t.task_id, { due_date: e.target.value || null }, "Due date updated.")} /></label>
                            <label className="text-[11px] text-slate-500 space-y-0.5">Priority<select className="input w-full !py-1" value={t.priority} onChange={(e) => patch(t.task_id, { priority: e.target.value }, "Priority updated.")}>{["low", "medium", "high"].map((p) => <option key={p}>{p}</option>)}</select></label>
                            <button className="col-span-2 text-xs text-rose-700 hover:underline text-left" onClick={() => run(() => api(`/api/tasks/${t.task_id}`, "DELETE"), "Task deleted.")}>Delete task</button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                  {!list.length && <div className="rounded-xl border-2 border-dashed border-slate-200 text-xs text-slate-400 text-center py-6">Drop a task here</div>}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
