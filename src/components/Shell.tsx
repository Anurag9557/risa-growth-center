"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useApp } from "./AppContext";
import ChatPanel from "./ChatPanel";

const NAV = [
  ["/", "Dashboard"], ["/campaigns", "Campaigns"], ["/tasks", "Tasks"], ["/plan", "Plan & bets"], ["/settings", "Settings & data"],
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { date, setDate } = useApp();
  const [chatOpen, setChatOpen] = useState(true);
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="flex flex-wrap items-center gap-3 px-4 py-2">
          <div className="font-bold text-indigo-700 mr-2">CampusFest Growth Center</div>
          <nav className="flex flex-wrap gap-1">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} className={`px-3 py-1.5 rounded-md text-sm ${(href === "/" ? path === "/" : path.startsWith(href)) ? "bg-indigo-50 text-indigo-700 font-semibold" : "text-gray-600 hover:bg-gray-100"}`}>{label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm">
            <label className="text-gray-500" htmlFor="asof">Data as of</label>
            <input id="asof" type="date" className="input" min="2025-01-15" max="2025-04-20" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            <button className="btn" onClick={() => setChatOpen((o) => !o)}>{chatOpen ? "Hide copilot" : "Open AI copilot"}</button>
          </div>
        </div>
      </header>
      <div className="flex flex-1 min-h-0">
        <main className="flex-1 min-w-0 p-4 space-y-4">{children}</main>
        {chatOpen && <aside className="w-full max-w-md border-l border-gray-200 bg-white hidden md:flex flex-col h-[calc(100vh-49px)] sticky top-[49px]"><ChatPanel /></aside>}
      </div>
      {chatOpen && <div className="md:hidden border-t border-gray-200 bg-white h-[70vh] flex flex-col"><ChatPanel /></div>}
    </div>
  );
}
