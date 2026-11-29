"use client";
import { useEffect, useRef, useState } from "react";
import { api, useApp } from "./AppContext";
import { IconDatabase, IconSend, IconSpark, IconX } from "./Icons";

type Msg = { role: "user" | "assistant"; content: string; trace?: { tool: string; ok: boolean }[]; proposals?: Proposal[]; note?: boolean };
type Proposal = { kind: "create_task" | "update_campaign"; id: string; reason: string; task?: any; campaign_id?: string; patch?: any; state?: "pending" | "done" | "dismissed" | "error"; error?: string };

const STARTERS = [
  "Are we on track against target?",
  "Which campaign has the worst cost per verified attendee, and why?",
  "Where is the biggest bottleneck in the funnel?",
  "What should we scale, change or stop?",
  "Which colleges sent the most attendees?",
];

const TOOL_LABEL: Record<string, string> = {
  get_overview: "KPIs & targets", get_campaign_detail: "campaign detail", get_trend: "weekly trend", list_tasks: "tasks",
  list_initiatives: "bets", get_settings: "thresholds", recent_changes: "change log", run_sql: "SQL query", calculate: "calculator",
  propose_task: "task proposal", propose_campaign_update: "campaign proposal",
};

/** Light markdown: **bold**, line breaks and "- " bullets. */
function Rich({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1">
      {lines.map((l, i) => {
        const bullet = /^\s*[-*•]\s+/.test(l);
        const body = l.replace(/^\s*[-*•]\s+/, "").replace(/^#+\s*/, "");
        const parts = body.split(/(\*\*[^*]+\*\*)/g).map((p, j) => p.startsWith("**") && p.endsWith("**") ? <strong key={j} className="font-semibold">{p.slice(2, -2)}</strong> : <span key={j}>{p}</span>);
        if (!body.trim()) return <div key={i} className="h-1" />;
        return bullet ? <div key={i} className="flex gap-2"><span className="text-indigo-400 mt-[1px]">•</span><div>{parts}</div></div> : <div key={i}>{parts}</div>;
      })}
    </div>
  );
}

export default function ChatPanel({ onClose, open = true }: { onClose?: () => void; open?: boolean }) {
  const { date, refresh } = useApp();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { try { const s = localStorage.getItem("chat"); if (s) setMsgs(JSON.parse(s)); } catch {} }, []);
  useEffect(() => {
    try { localStorage.setItem("chat", JSON.stringify(msgs.slice(-40))); } catch {}
    // Scroll only the conversation pane (never the page), and leave the intro at the top while it is empty.
    const s = scroller.current;
    if (open && s && (msgs.length > 0 || busy)) s.scrollTo({ top: s.scrollHeight, behavior: "smooth" });
  }, [msgs, busy, open]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: text }];
    setMsgs(next); setInput(""); setBusy(true);
    try {
      const r = await api("/api/chat", "POST", { messages: next.map((m) => ({ role: m.role, content: m.content })), date });
      setMsgs([...next, { role: "assistant", content: r.reply, trace: r.trace, proposals: (r.proposals || []).map((p: Proposal) => ({ ...p, state: "pending" })) }]);
    } catch (e: any) {
      setMsgs([...next, { role: "assistant", content: `⚠️ ${e.message}`, note: true }]);
    } finally { setBusy(false); }
  }

  async function act(mi: number, p: Proposal, confirm: boolean) {
    const upd = (patch: Partial<Proposal>, note?: string) => setMsgs((ms) => {
      const copy = ms.map((m, i) => i !== mi ? m : { ...m, proposals: m.proposals?.map((x) => x.id === p.id ? { ...x, ...patch } : x) });
      return note ? [...copy, { role: "assistant" as const, content: note, note: true }] : copy;
    });
    if (!confirm) return upd({ state: "dismissed" }, `Dismissed proposal: ${label(p)}.`);
    try {
      if (p.kind === "create_task") { const t = await api("/api/tasks", "POST", p.task); upd({ state: "done" }, `Confirmed by user: created task #${t.task_id} "${t.title}".`); }
      else { await api(`/api/campaigns/${p.campaign_id}`, "PATCH", p.patch); upd({ state: "done" }, `Confirmed by user: updated campaign ${p.campaign_id} (${JSON.stringify(p.patch)}).`); }
      refresh();
    } catch (e: any) { upd({ state: "error", error: e.message }); }
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-4 py-3.5 border-b border-slate-200 bg-gradient-to-r from-indigo-600 to-teal-600 text-white flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-white/15 grid place-items-center ring-1 ring-white/25"><IconSpark className="w-5 h-5" /></div>
        <div className="min-w-0">
          <div className="font-semibold leading-tight">AI Growth Analyst</div>
          <div className="text-[11px] text-indigo-100 truncate">Live data as of {date} · actions need your confirmation</div>
        </div>
        <div className="ml-auto flex items-center gap-1">
          {msgs.length > 0 && <button className="text-[11px] text-indigo-100 hover:text-white px-2 py-1 rounded-md hover:bg-white/10" onClick={() => setMsgs([])}>Clear</button>}
          {onClose && <button aria-label="Close analyst" className="p-1.5 rounded-md hover:bg-white/10" onClick={onClose}><IconX className="w-4 h-4" /></button>}
        </div>
      </div>

      <div ref={scroller} className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-slate-50/60">
        {msgs.length === 0 && (
          <div className="space-y-3">
            <div className="rounded-xl bg-white border border-slate-200 p-3 text-sm text-slate-600">
              I answer from the live database: funnel, campaigns, spend, targets, tasks and thresholds. I say so when the data can&apos;t answer, and I can turn a recommendation into a task for you to confirm.
            </div>
            <div className="label px-1">Try asking</div>
            <div className="flex flex-col gap-2">
              {STARTERS.map((s) => <button key={s} onClick={() => send(s)} className="text-left text-sm rounded-xl bg-white border border-slate-200 px-3 py-2.5 hover:border-indigo-300 hover:bg-indigo-50/50 transition">{s}</button>)}
            </div>
          </div>
        )}
        {msgs.map((m, i) => m.role === "user" ? (
          <div key={i} className="flex justify-end"><div className="rounded-2xl rounded-br-md bg-indigo-600 text-white px-3.5 py-2 text-sm max-w-[85%] shadow-sm">{m.content}</div></div>
        ) : m.note ? (
          <div key={i} className="text-xs text-slate-500 text-center px-6">{m.content}</div>
        ) : (
          <div key={i} className="flex gap-2.5">
            <div className="w-7 h-7 shrink-0 rounded-lg bg-gradient-to-br from-indigo-500 to-teal-500 grid place-items-center text-white"><IconSpark className="w-3.5 h-3.5" /></div>
            <div className="min-w-0 flex-1">
              <div className="rounded-2xl rounded-tl-md bg-white border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 shadow-sm leading-relaxed"><Rich text={m.content} /></div>
              {m.trace && m.trace.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {[...new Set(m.trace.map((t) => t.tool))].map((t) => <span key={t} className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-500 px-2 py-0.5 text-[10px]"><IconDatabase className="w-3 h-3" />{TOOL_LABEL[t] ?? t}</span>)}
                </div>
              )}
              {m.proposals?.map((p) => (
                <div key={p.id} className="mt-2 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
                  <div className="label text-indigo-600">Proposed action</div>
                  <div className="font-medium text-slate-900 mt-0.5">{label(p)}</div>
                  <div className="text-xs text-slate-600 mt-1">{p.reason}</div>
                  {p.kind === "create_task" && <div className="text-[11px] text-slate-500 mt-1.5">Owner {p.task.owner_name || "—"} · Due {p.task.due_date || "—"} · {p.task.priority} priority{p.task.campaign_id ? ` · ${(p as any).campaign_name ?? p.task.campaign_id}` : ""}</div>}
                  {p.state === "pending" && <div className="mt-2.5 flex gap-2"><button className="btn btn-primary" onClick={() => act(i, p, true)}>Confirm</button><button className="btn" onClick={() => act(i, p, false)}>Dismiss</button></div>}
                  {p.state === "done" && <div className="mt-2 text-xs font-medium text-emerald-700">✓ Confirmed and saved</div>}
                  {p.state === "dismissed" && <div className="mt-2 text-xs text-slate-500">Dismissed</div>}
                  {p.state === "error" && <div className="mt-2 text-xs text-rose-700">Failed: {p.error}</div>}
                </div>
              ))}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex gap-2.5 items-center">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-teal-500 grid place-items-center text-white"><IconSpark className="w-3.5 h-3.5" /></div>
            <div className="rounded-2xl bg-white border border-slate-200 px-3.5 py-2.5 flex gap-1 items-center text-xs text-slate-500">
              <span className="dot w-1.5 h-1.5 rounded-full bg-indigo-500" /><span className="dot w-1.5 h-1.5 rounded-full bg-indigo-500" /><span className="dot w-1.5 h-1.5 rounded-full bg-indigo-500" /><span className="ml-1.5">Querying live data…</span>
            </div>
          </div>
        )}
      </div>

      <form className="p-3 border-t border-slate-200 bg-white" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5 focus-within:ring-2 focus-within:ring-indigo-500/30 focus-within:border-indigo-400 shadow-sm">
          <input className="flex-1 bg-transparent text-sm px-1.5 py-1 focus:outline-none" placeholder="Ask the growth analyst…" value={input} onChange={(e) => setInput(e.target.value)} />
          <button aria-label="Send" className="w-8 h-8 rounded-lg bg-indigo-600 text-white grid place-items-center hover:bg-indigo-700 disabled:opacity-40" disabled={busy || !input.trim()}><IconSend className="w-4 h-4" /></button>
        </div>
      </form>
    </div>
  );
}

function label(p: Proposal) {
  return p.kind === "create_task" ? `Create task: ${p.task.title}` : `Update ${p.campaign_id}: ${Object.entries(p.patch || {}).map(([k, v]) => `${k} → ${v}`).join(", ")}`;
}
