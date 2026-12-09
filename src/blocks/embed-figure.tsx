import { useMemo } from "react";
import { datasource, useRecords, q } from "@/lib/datasource";

// /embed?id=<figure>: a small live card other sites can put on their pages with an <iframe>.
// It always shows the latest official figure, its period and source, and links back to the full page.
const ds = datasource.define({ headlines: "headlines", boats: "boats" });
const hSel = q.select({ id: "Metric ID", label: "Label", value: "Value", unit: "Unit", period: "Period", source: "Source", link: "Link", status: "Status" });
const bSel = q.select({ metric: "Metric", value: "Current Value", notes: "Notes" });
const num = (n: number, dp = 0) => Number(n).toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
export function fmtFigure(v: any, unit: string) {
  if (v === null || v === undefined || v === "") return "";
  if (unit === "percent") return num(v, 1) + "%";
  if (unit === "pence") return num(v, 1) + "p";
  if (unit === "gbp_bn") return "£" + num(v, 1) + "bn";
  if (unit === "minutes") return num(v, 1) + " minutes";
  if (unit === "date") return String(v);
  return num(v);
}

export default function Block() {
  const id = new URLSearchParams(window.location.search).get("id") || "cpi";
  const theme = new URLSearchParams(window.location.search).get("theme") === "dark" ? "dark" : "light";
  const h = useRecords({ from: ds.headlines, select: hSel, count: 100 });
  const b = useRecords({ from: ds.boats, select: bSel, count: 20 });
  const fig = useMemo(() => {
    if (id === "small_boats_ytd") {
      const r = b.data?.pages.flatMap((p: any) => p.items).map((i: any) => i.fields).find((f: any) => /Year-to-Date/i.test(f.metric || ""));
      return r ? { label: "Small Boat Arrivals This Year", value: num(r.value), period: String(new Date().getFullYear()) + " so far", source: "Home Office", link: "/small-boat-channel-crossings" } : null;
    }
    const r = h.data?.pages.flatMap((p: any) => p.items).map((i: any) => i.fields).find((f: any) => f.id === id);
    return r ? { label: r.label, value: r.unit === "date" ? r.period : fmtFigure(r.value, r.unit), period: r.unit === "date" ? "" : r.period, source: r.source, link: r.link || "/" } : null;
  }, [h.data, b.data, id]);
  const dark = theme === "dark";
  return (
    <a href={"https://www.civic10ds.co.uk" + (fig?.link || "/") + "?ref=embed"} target="_blank" rel="noopener" className="block h-screen no-underline" style={{ background: dark ? "#0A2A1D" : "var(--c-card)", color: dark ? "var(--c-card)" : "var(--c-ink)" }}>
      <div className="flex h-full flex-col justify-between border-t-4 p-4" style={{ borderColor: "var(--c-ink)" }}>
        {fig ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: dark ? "#9FD3B6" : "var(--c-ink)" }}>{fig.label}</p>
            <p className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums">{fig.value}</p>
            <p className="mt-1 text-sm" style={{ color: dark ? "#D3E4DA" : "var(--c-muted)" }}>{fig.period}{fig.source ? " · Source: " + fig.source : ""}</p>
          </div>
        ) : <p className="text-sm" style={{ color: "var(--c-muted)" }}>{h.isLoading ? "Loading the latest figure…" : "This figure is not available."}</p>}
        <p className="flex items-center gap-2 text-xs font-semibold"><span className="inline-flex h-5 w-5 items-center justify-center rounded text-[10px] text-white" style={{ background: "var(--c-ink)" }}>10</span>Civic 10DS · The figures, without the spin</p>
      </div>
    </a>
  );
}
