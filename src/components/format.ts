export const inr = (v: number | null | undefined) => v == null || Number.isNaN(v) ? "—" : "₹" + Math.round(v).toLocaleString("en-IN");
export const num = (v: number | null | undefined) => v == null ? "—" : Math.round(v).toLocaleString("en-IN");
export const pct = (v: number | null | undefined, d = 0) => v == null ? "—" : (v * 100).toFixed(d) + "%";
export const ACTION_STYLE: Record<string, string> = {
  scale: "bg-emerald-100 text-emerald-800", keep: "bg-gray-100 text-gray-700", change: "bg-amber-100 text-amber-800",
  stop: "bg-rose-100 text-rose-800", "too early": "bg-sky-100 text-sky-800",
};
