export const inr = (v: number | null | undefined) => v == null || Number.isNaN(v) ? "—" : "₹" + Math.round(v).toLocaleString("en-IN");
export const num = (v: number | null | undefined) => v == null ? "—" : Math.round(v).toLocaleString("en-IN");
export const pct = (v: number | null | undefined, d = 0) => v == null ? "—" : (v * 100).toFixed(d) + "%";
export const compactInr = (v: number | null | undefined) => {
  if (v == null) return "—";
  const a = Math.abs(v);
  if (a >= 1e5) return `₹${(v / 1e5).toFixed(a >= 1e6 ? 1 : 2).replace(/\.?0+$/, "")}L`;
  if (a >= 1e3) return `₹${(v / 1e3).toFixed(1).replace(/\.0$/, "")}k`;
  return inr(v);
};
export const ACTION_STYLE: Record<string, string> = {
  scale: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  keep: "bg-slate-50 text-slate-600 ring-slate-500/20",
  change: "bg-amber-50 text-amber-700 ring-amber-600/20",
  stop: "bg-rose-50 text-rose-700 ring-rose-600/20",
  "too early": "bg-sky-50 text-sky-700 ring-sky-600/20",
};
export const ACTION_DOT: Record<string, string> = {
  scale: "bg-emerald-500", keep: "bg-slate-400", change: "bg-amber-500", stop: "bg-rose-500", "too early": "bg-sky-500",
};

/** Spend dated after the "data as of" day: negative = vendor credit, positive = more spend. */
export const laterSpend = (v: number) => v < 0 ? `${inr(-v)} vendor credit dated after this day` : `${inr(v)} more spend dated after this day`;

/** Decision colours: a stripe per action, and a short label ("keep" reads as "watch"). */
export const ACTION_STRIPE: Record<string, string> = {
  scale: "bg-emerald-500", keep: "bg-amber-400", change: "bg-amber-500", stop: "bg-rose-500", "too early": "bg-sky-500",
};
export const ACTION_LABEL: Record<string, string> = { scale: "Scale", keep: "Watch", change: "Change", stop: "Stop", "too early": "Too early" };
