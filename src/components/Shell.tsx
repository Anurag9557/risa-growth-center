"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "./AppContext";
import ChatPanel from "./ChatPanel";
import { IconCalendar, IconCheck, IconDashboard, IconMegaphone, IconSliders, IconSpark, IconTarget } from "./Icons";

/** true at ≥1280px (side panel), false below (bottom drawer), null before the first client render. */
function useWide() {
  const [wide, setWide] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return wide;
}

const NAV = [
  { href: "/", label: "Dashboard", Icon: IconDashboard },
  { href: "/campaigns", label: "Campaigns", Icon: IconMegaphone },
  { href: "/tasks", label: "Tasks", Icon: IconCheck },
  { href: "/plan", label: "Plan & bets", Icon: IconTarget },
  { href: "/settings", label: "Settings & data", Icon: IconSliders },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { date, setDate } = useApp();
  const wide = useWide();
  // Until the user toggles it, the analyst is open as a side panel on wide screens and closed on narrow ones,
  // so the drawer never covers the dashboard on first load. Only one ChatPanel is ever mounted.
  const [chatPref, setChatPref] = useState<boolean | null>(null);
  const chatOpen = chatPref ?? wide === true;
  const setChatOpen = (f: (o: boolean) => boolean) => setChatPref(f(chatOpen));
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const eventOver = date >= "2025-04-13"; // snapshots are end of day, so 13 Apr is already final
  const eventLive = !eventOver && date >= "2025-04-12";

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-slate-950 text-slate-300 sticky top-0 h-screen">
        <div className="px-5 pt-6 pb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-teal-400 grid place-items-center text-white font-bold text-sm shadow-lg shadow-indigo-900/40">CF</div>
            <div>
              <div className="text-white font-semibold leading-tight tracking-tight">Growth Center</div>
              <div className="text-[11px] text-slate-500">CampusFest · attendee growth</div>
            </div>
          </div>
        </div>
        <nav className="px-3 space-y-0.5">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${active(href) ? "bg-white/10 text-white font-medium" : "hover:bg-white/5 hover:text-white"}`}>
              <Icon className={`w-[18px] h-[18px] ${active(href) ? "text-indigo-300" : "text-slate-500"}`} />{label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto p-4 space-y-3">
          <div className="rounded-xl bg-white/5 ring-1 ring-white/10 p-3">
            <label htmlFor="asof-side" className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400"><IconCalendar className="w-3.5 h-3.5" />Data as of</label>
            <input id="asof-side" type="date" min="2025-01-15" max="2025-04-20" value={date} onChange={(e) => e.target.value && setDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg bg-slate-900 border border-white/10 px-2.5 py-1.5 text-sm text-white [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
              <span className={`w-1.5 h-1.5 rounded-full ${eventOver ? "bg-teal-400" : "bg-amber-400"}`} />{eventOver ? "Event finished · 12–13 Apr 2025" : eventLive ? "Event day 1 snapshot" : "Pre-event snapshot"}
            </div>
          </div>
          <button onClick={() => setChatOpen((o) => !o)} className="w-full flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium py-2 transition">
            <IconSpark className="w-4 h-4" />{chatOpen ? "Hide AI analyst" : "Open AI analyst"}
          </button>
          <p className="text-[10px] text-slate-600 leading-snug">Synthetic CampusFest 2025 dataset. Plan layer for the Bengaluru edition.</p>
        </div>
      </aside>

      {/* Top bar (mobile / tablet) */}
      <header className="lg:hidden sticky top-0 z-20 bg-slate-950 text-slate-200">
        <div className="flex items-center gap-2 px-4 py-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-teal-400 grid place-items-center text-white font-bold text-xs">CF</div>
          <div className="font-semibold text-white">Growth Center</div>
          <input aria-label="Data as of" type="date" min="2025-01-15" max="2025-04-20" value={date} onChange={(e) => e.target.value && setDate(e.target.value)}
            className="ml-auto rounded-lg bg-slate-900 border border-white/10 px-2 py-1 text-xs text-white [color-scheme:dark]" />
          <button onClick={() => setChatOpen((o) => !o)} className="rounded-lg bg-indigo-600 text-white text-xs font-medium px-2.5 py-1.5"><IconSpark className="w-4 h-4" /></button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
          {NAV.map(({ href, label }) => (
            <Link key={href} href={href} className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs ${active(href) ? "bg-white/10 text-white" : "text-slate-400"}`}>{label}</Link>
          ))}
        </nav>
      </header>

      <div className="flex-1 min-w-0 flex">
        <main className="flex-1 min-w-0 px-4 py-5 lg:px-8 lg:py-7 space-y-5 max-w-[1500px]">{children}</main>
        {chatOpen && wide === true && (
          <aside className="flex flex-col w-[400px] shrink-0 border-l border-slate-200 bg-white sticky top-0 h-screen">
            <ChatPanel onClose={() => setChatOpen(() => false)} />
          </aside>
        )}
      </div>
      {chatOpen && wide === false && (
        <div className="fixed inset-x-0 bottom-0 z-30 h-[72vh] bg-white border-t border-slate-200 shadow-2xl rounded-t-2xl flex flex-col overflow-hidden">
          <ChatPanel onClose={() => setChatOpen(() => false)} />
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-3 justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <div className="text-sm text-slate-500 mt-1">{subtitle}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
