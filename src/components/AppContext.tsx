"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

type Ctx = { date: string; setDate: (d: string) => void; version: number; refresh: () => void };
const AppCtx = createContext<Ctx>({ date: "2025-04-20", setDate: () => {}, version: 0, refresh: () => {} });
export const useApp = () => useContext(AppCtx);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [date, setDateState] = useState("2025-04-20");
  const [version, setVersion] = useState(0);
  useEffect(() => { try { const d = localStorage.getItem("asOf"); if (d) setDateState(d); } catch {} }, []);
  const setDate = useCallback((d: string) => { setDateState(d); try { localStorage.setItem("asOf", d); } catch {} }, []);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  return <AppCtx.Provider value={{ date, setDate, version, refresh }}>{children}</AppCtx.Provider>;
}

/** Fetch JSON and re-fetch whenever the data version or deps change. */
export function useData<T>(url: string | null, deps: unknown[] = []) {
  const { version } = useApp();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    fetch(url, { cache: "no-store" }).then(async (r) => {
      const j = await r.json();
      if (!live) return;
      if (!r.ok) setError(j.error || r.statusText); else { setData(j); setError(null); }
    }).catch((e) => live && setError(String(e)));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, version, ...deps]);
  return { data, error };
}

export async function api(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
}
