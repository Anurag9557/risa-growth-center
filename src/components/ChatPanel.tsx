"use client";
import { useEffect, useRef, useState } from "react";
import { api, useApp } from "./AppContext";

type Msg = { role: "user" | "assistant"; content: string; trace?: { tool: string; ok: boolean }[]; proposals?: Proposal[]; note?: boolean };
type Proposal = { kind: "create_task" | "update_campaign"; id: string; reason: string; task?: any; campaign_id?: string; patch?: any; state?: "pending" | "done" | "dismissed" | "error"; error?: string };

const STARTERS = [
  "Are we on track against target?",
  "Which campaign has the worst cost per verified attendee, and why?",
  "Where is the biggest bottleneck in the funnel?",
  "What should we scale, change or stop?",
  "Which colleges sent the most attendees?",
];

export default function ChatPanel() {
  const { date, refresh } = useApp();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { try { const s = localStorage.getItem("chat"); if (s) setMsgs(JSON.parse(s)); } catch {} }, []);
  useEffect(() => { try { localStorage.setItem("chat", JSON.stringify(msgs.slice(-40))); } catch {} end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: text }];
    setMsgs(next); setInput(""); setBusy(true);
    try {
      const history = next.map((m) => ({ role: m.role, content: m.content }));
      const r = await api("/api/chat", "POST", { messages: history, date });
      setMsgs([...next, { role: "assistant", content: r.reply, trace: r.trace, proposals: (r.proposals || []).map((p: Proposal) => ({ ...p, state: "pending" })) }]);
    } catch (e: any) {
      setMsgs([...next, { role: "assistant", content: `⚠️ ${e.message}`, note: true }]);
    } finally { setBusy(false); }
  }

  async function act(mi: number, p: Proposal, confirm: boolean) {
    const upd = (patch: Partial<Proposal>, note?: string) => setMsgs((ms) => {
      const copy = ms.map((m, i) => i !== mi ? m : { ...m, proposals: m.proposals?.map((x) => x.id === p.id ? { ...x, ...patch } : x) });
      return note ? [...copy, { role: "assistant", content: note, note: true }] : copy;
    });
    if (!confirm) return upd({ state: "dismissed" }, `Dismissed proposal: ${label(p)}.`);
    try {
      if (p.kind === "create_task") { const t = await api("/api/tasks", "POST", p.task); upd({ state: "done" }, `✅ Confirmed by user: created task #${t.task_id} "${t.title}".`); }
      else { await api(`/api/campaigns/${p.campaign_id}`, "PATCH", p.patch); upd({ state: "done" }, `✅ Confirmed by user: updated campaign ${p.campaign_id} (${JSON.stringify(p.patch)}).`); }
      refresh();
    } catch (e: any) { upd({ state: "error", error: e.message }); }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-2 border-b border-gray-200 flex items-center">
        <div>
          <div className="font-semibold">AI Growth Analyst</div>
          <div className="text-xs text-gray-500">Answers from live data as of {date}. Actions need your confirmation.</div>
        </div>
        {msgs.length > 0 && <button className="ml-auto text-xs text-gray-500 hover:underline" onClick={() => setMsgs([])}>Clear</button>}
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {msgs.length === 0 && (
          <div className="space-y-2">
            <p className="text-sm text-gray-600">Ask about performance, bottlenecks or what to do next. Try:</p>
            {STARTERS.map((s) => <button key={s} onClick={() => send(s)} className="block w-full text-left text-sm rounded-md border border-gray-200 px-3 py-2 hover:bg-indigo-50">{s}</button>)}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
            <div className={`rounded-lg px-3 py-2 text-sm max-w-[95%] whitespace-pre-wrap ${m.role === "user" ? "bg-indigo-600 text-white" : m.note ? "bg-gray-50 text-gray-600 italic" : "bg-gray-100"}`}>
              {m.content}
              {m.trace && m.trace.length > 0 && <div className="mt-2 text-[11px] text-gray-500 not-italic">Data used: {[...new Set(m.trace.map((t) => t.tool))].join(", ")}</div>}
              {m.proposals?.map((p) => (
                <div key={p.id} className="mt-2 rounded-md border border-indigo-200 bg-white p-2 not-italic">
                  <div className="text-xs font-semibold text-indigo-700">Proposed action</div>
                  <div className="font-medium">{label(p)}</div>
                  <div className="text-xs text-gray-600 mt-1">{p.reason}</div>
                  {p.kind === "create_task" && <div className="text-xs text-gray-500 mt-1">Owner: {p.task.owner_name || "—"} · Due: {p.task.due_date || "—"} · Priority: {p.task.priority} {p.task.campaign_id ? `· ${p.task.campaign_id}` : ""}</div>}
                  {p.state === "pending" && <div className="mt-2 flex gap-2"><button className="btn btn-primary" onClick={() => act(i, p, true)}>Confirm</button><button className="btn" onClick={() => act(i, p, false)}>Dismiss</button></div>}
                  {p.state === "done" && <div className="mt-1 text-xs text-emerald-700">Confirmed and saved.</div>}
                  {p.state === "dismissed" && <div className="mt-1 text-xs text-gray-500">Dismissed.</div>}
                  {p.state === "error" && <div className="mt-1 text-xs text-rose-700">Failed: {p.error}</div>}
                </div>
              ))}
            </div>
          </div>
        ))}
        {busy && <div className="text-sm text-gray-500">Analysing live data…</div>}
        <div ref={end} />
      </div>
      <form className="p-3 border-t border-gray-200 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input className="input flex-1" placeholder="Ask the growth analyst…" value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="btn btn-primary" disabled={busy}>Send</button>
      </form>
    </div>
  );
}

function label(p: Proposal) {
  return p.kind === "create_task" ? `Create task: ${p.task.title}` : `Update ${p.campaign_id}: ${Object.entries(p.patch || {}).map(([k, v]) => `${k} → ${v}`).join(", ")}`;
}
