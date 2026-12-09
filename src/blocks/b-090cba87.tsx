import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";

const LINK = "font-medium text-foreground underline underline-offset-2";
function Brand() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium normal-case tracking-normal text-muted-foreground" aria-label="Civic 10DS">
      <span className="inline-grid h-4 w-4 place-items-center rounded-[4px] text-[8px] font-bold leading-none text-white" style={{ backgroundColor: "var(--c-ink)" }} aria-hidden="true">10</span>
      <span aria-hidden="true">civic10ds.co.uk</span>
    </span>
  );
}
function ExpandInfo({ q: question, children, plain }: { q: string; children: React.ReactNode; plain?: boolean }) {
  if (plain) return <NoteItem q={question}>{children}</NoteItem>;
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b last:border-0">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm font-medium">
        <span>{question}</span>
        <ChevronDown className={"h-4 w-4 shrink-0 text-muted-foreground transition-transform " + (open ? "rotate-180" : "")} />
      </button>
      {open ? <div className="pb-4 text-sm leading-relaxed text-muted-foreground">{children}</div> : null}
    </div>
  );
}

const ds = datasource.define({ kpis: "kpis", csew: "csew", rec: "rec", pol: "pol", poll: "poll", courts: "courts", cct: "cct", ccw: "ccw", cco: "cco", pris: "pris", prisoff: "prisoff", rel: "rel", prob: "prob", reo: "reo", meta: "meta" });

const kpiSelect = q.select({ key: "Key", label: "Label", value: "Value", prev: "Previous", period: "Period", unit: "Unit", source: "Source" });
const csewSelect = q.select({ period: "Period", year: "End_year", group: "Group", n: "Incidents_k" });
const recSelect = q.select({ period: "Period", year: "End_year", offence: "Offence", rate: "Rate_per_1000", n: "Offences" });
const polSelect = q.select({ year: "Year", work: "Workforce_FTE", off: "Officers_FTE", con: "Constables_FTE", sgt: "Sergeants_FTE", insp: "Inspectors_FTE", staff: "Staff_FTE", pcso: "PCSOs_FTE", spec: "Special_constables" });
const pollSelect = q.select({ year: "Year", off: "Officers_FTE", work: "Workforce_FTE" });
const courtsSelect = q.select({ period: "Period", year: "Year", quarter: "Quarter", mOpen: "Mags_open", ccRec: "CC_receipts", ccDis: "CC_disposals", ccOpen: "CC_open" });
const cctSelect = q.select({ period: "Period", eff: "Effective_pct", crk: "Cracked_pct", ineff: "Ineffective_pct" });
const ccwSelect = q.select({ period: "Period", trialMean: "For_trial_mean_wks", trialMed: "For_trial_median_wks" });
const ccoSelect = q.select({ period: "Period", all: "All", u4: "Under_4_weeks", w4: "Weeks_4_to_7", w8: "Weeks_8_to_11", w12: "Weeks_12_to_15", w16: "Weeks_16_to_19", w20: "Weeks_20_to_25", m6: "Months_6_to_12", y1: "Years_1_to_2", y2: "Years_2_plus" });
const prisSelect = q.select({ date: "Date", total: "Total", remand: "Remand", sentenced: "Sentenced" });
const prisOffSelect = q.select({ name: "Offence_group", n: "Prisoners" });
const relSelect = q.select({ quarter: "Quarter", rel: "Releases", mean: "Mean_sentence_months", served: "Time_served_pct" });
const probSelect = q.select({ measure: "Measure", date: "Date", cases: "Cases", note: "Note" });
const reoSelect = q.select({ period: "Period", group: "Group", pct: "Reoffend_pct", per: "Reoffences_per_reoffender" });
const metaSelect = q.select({ key: "Key", value: "Value" });

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}
const str = (v: unknown) => String(v ?? "").trim();

function useAll(query: any): { rows: any[]; ready: boolean; failed: boolean } {
  const { data, status, hasNextPage, fetchNextPage, isFetching } = query;
  useEffect(() => {
    if (hasNextPage && !isFetching) fetchNextPage();
  }, [hasNextPage, isFetching]);
  const rows = useMemo(() => (data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any), [data]);
  return { rows, ready: status === "success" && !hasNextPage, failed: status === "error" };
}

/* ---------- line chart ---------- */
type TP = { x: number; label: string; v: number };
type Ser = { name: string; pts: TP[]; color: string; dash?: boolean };

function smoothPath(pts: { px: number; py: number }[]): string {
  const n = pts.length;
  if (n < 3) return pts.map((p, j) => (j ? "L" : "M") + p.px.toFixed(1) + " " + p.py.toFixed(1)).join(" ");
  const dx: number[] = [], sl: number[] = [];
  for (let i = 0; i < n - 1; i++) { dx.push(pts[i + 1].px - pts[i].px || 1e-6); sl.push((pts[i + 1].py - pts[i].py) / dx[i]); }
  const t: number[] = [sl[0]];
  for (let i = 1; i < n - 1; i++) t.push(sl[i - 1] * sl[i] <= 0 ? 0 : (sl[i - 1] + sl[i]) / 2);
  t.push(sl[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (sl[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / sl[i], b = t[i + 1] / sl[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * sl[i]; t[i + 1] = k * b * sl[i]; }
  }
  let d = "M" + pts[0].px.toFixed(1) + " " + pts[0].py.toFixed(1);
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += " C" + (pts[i].px + h).toFixed(1) + " " + (pts[i].py + t[i] * h).toFixed(1) + " " + (pts[i + 1].px - h).toFixed(1) + " " + (pts[i + 1].py - t[i + 1] * h).toFixed(1) + " " + pts[i + 1].px.toFixed(1) + " " + pts[i + 1].py.toFixed(1);
  }
  return d;
}

function niceStep(raw: number) {
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

function LineChart({ series, fmtTick, fmtTip, label, height = 210, zero = false }: { series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; label: string; height?: number; zero?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState(520);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const set = () => setCw(Math.round(el.getBoundingClientRect().width) || 520);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.pts);
  if (all.length < 2) return <p className="py-8 text-center text-sm text-muted-foreground">Not enough data to chart.</p>;
  const W = Math.max(240, cw), H = height, L = 56, R = 14, T = 14, B = 28;
  const xs = all.map((p) => p.x);
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const vmin = zero ? 0 : Math.min(...all.map((p) => p.v)), vmax = Math.max(...all.map((p) => p.v));
  const pad = zero ? (vmax - vmin) * 0.05 : (vmax - vmin) * 0.18 || Math.abs(vmax) * 0.05 || 1;
  const lo0 = zero ? 0 : vmin - pad, hi0 = vmax + pad;
  const step = niceStep((hi0 - lo0) / 4);
  const lo = Math.floor(lo0 / step) * step, hi = Math.ceil(hi0 / step) * step;
  const x = (v: number) => L + ((v - xmin) / (xmax - xmin || 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  const uniq = Array.from(new Map(all.map((p) => [p.x, p.label])).entries()).sort((a, b) => a[0] - b[0]);
  const nLab = Math.min(W < 380 ? 3 : 4, uniq.length);
  const labelIdx = Array.from(new Set(Array.from({ length: nLab }, (_, i) => Math.round((i * (uniq.length - 1)) / (nLab - 1 || 1)))));
  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0, bd = Infinity;
    uniq.forEach(([ux], i) => { const d = Math.abs(x(ux) - px); if (d < bd) { bd = d; best = i; } });
    setHover(best);
  };
  const hx = hover !== null ? uniq[hover][0] : null;
  const dense = all.length > 24;
  return (
    <div className="relative" ref={wrap}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label={label}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth={1} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground" fontSize={10.5}>{fmtTick(v)}</text>
          </g>
        ))}
        {labelIdx.map((i) => (
          <text key={uniq[i][1]} x={x(uniq[i][0])} y={H - 8} textAnchor={i === 0 ? "start" : i === uniq.length - 1 ? "end" : "middle"} className="fill-muted-foreground" fontSize={10.5}>{uniq[i][1]}</text>
        ))}
        {series.map((s) => {
          const d = smoothPath(s.pts.map((p) => ({ px: x(p.x), py: y(p.v) })));
          return (
            <g key={s.name}>
              <path d={d} fill="none" stroke={s.color} strokeDasharray={s.dash ? "6 4" : undefined} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
              {!dense && s.pts.map((p) => <circle key={p.x} cx={x(p.x)} cy={y(p.v)} r={2.5} fill={s.color} />)}
              {s.pts.length > 0 && <circle cx={x(s.pts[s.pts.length - 1].x)} cy={y(s.pts[s.pts.length - 1].v)} r={4.5} fill={s.color} />}
            </g>
          );
        })}
        {hx !== null && <line x1={x(hx)} x2={x(hx)} y1={T} y2={H - B} className="stroke-muted-foreground" strokeDasharray="3 3" />}
      </svg>
      {hx !== null && (
        <div className="pointer-events-none absolute top-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-md" style={{ left: Math.min(Math.max((x(hx) / W) * 100, 16), 84) + "%", transform: "translateX(-50%)" }}>
          <p className="font-semibold">{uniq[hover as number][1]}</p>
          {series.map((s) => {
            const p = s.pts.find((pp) => pp.x === hx);
            return p ? <p key={s.name} className="tabular-nums">{series.length > 1 ? s.name + ": " : ""}{fmtTip(p.v)}</p> : null;
          })}
        </div>
      )}
    </div>
  );
}

function Legend({ series }: { series: Ser[] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
      {series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ backgroundColor: s.color }} />{s.name}</span>)}
    </div>
  );
}

function ChartCard({ title, big, sub, series, fmtTick, fmtTip, source, url, note, height, zero, accent, fit, shareSrc }: { shareSrc?: string; fit?: boolean; accent?: string; title: string; big?: string; sub?: string; series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; source: React.ReactNode; url?: string; note?: string; height?: number; zero?: boolean }) {
  const sid = kebab(title.replace(/ · England and Wales$/, "")) + "-chart";
  const share = (): ShareSpec => {
    const all = series.flatMap((s) => s.pts);
    const uq = Array.from(new Map(all.map((p) => [p.x, p.label] as [number, string])).entries()).sort((a, b) => a[0] - b[0]);
    const multi = series.length > 1;
    // share-image x axis: one slot per year (gaps kept), or one per period when x is not a year
    const x0 = uq.length ? uq[0][0] : 0;
    const span = uq.length ? uq[uq.length - 1][0] - x0 : 0;
    const slots = uq.length > 0 && uq.every((u) => Number.isInteger(u[0])) && span <= 80;
    const xLabels = slots ? new Array(span + 1).fill("") : uq.map((u) => u[1]);
    if (slots) uq.forEach((u) => (xLabels[u[0] - x0] = u[1]));
    const order = uq.map((u) => u[0]);
    const xi = (x: number) => (slots ? x - x0 : order.indexOf(x));
    const name = title.replace(/ · England and Wales$/, "").replace(/ \(%\)$/, "");
    const one = !multi && series[0] && series[0].pts.length > 1 ? series[0].pts : null;
    const f = one ? one[0] : null;
    const l = one ? one[one.length - 1] : null;
    const inAt = (s: string) => (/^\d/.test(s) ? "at " : "in ") + s;
    const head = f && l ? `${name}: ${fmtTip(l.v)} ${inAt(l.label)}, from ${fmtTip(f.v)} ${inAt(f.label)}` : "";
    const head2 = l ? `${name}: ${fmtTip(l.v)} ${inAt(l.label)}` : "";
    return {
      id: sid,
      title: title.replace(/ · /g, ", "),
      headline: head && head.length <= 90 ? head : head2 && head2.length <= 90 ? head2 : undefined,
      topic: "Justice and policing",
      date: uq.length > 1 ? `${uq[0][1]} to ${uq[uq.length - 1][1]}` : undefined,
      subtitle: [big ? `Latest: ${big}${sub ? " (" + sub + ")" : ""}` : "", zero ? "" : "axis does not start at zero"].filter(Boolean).join("; ") || undefined,
      lines: series
        .filter((s) => s.pts.length)
        .map((s) => {
          const e = s.pts[s.pts.length - 1];
          return { pts: s.pts.map((p) => ({ x: xi(p.x), y: p.v })), color: s.color, dashed: s.dash, label: multi ? `${s.name}: ${fmtTip(e.v)}` : `${e.label}: ${fmtTip(e.v)}` };
        }),
      xLabels,
      yFmt: fmtTick,
      yAuto: !zero,
      foot: shareSrc ? shareSrc.replace(", ", " · ") : "Source: official statistics",
    };
  };
  return (
    <div data-share-id={sid} className={(fit ? "flex flex-col" : "flex h-full flex-col") + " min-w-0 rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm"} style={{ borderTop: "4px solid " + (accent || GREEN) }}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        <div className="-mr-2 -mt-2">
          <ShareMenu spec={share} />
        </div>
      </div>
      {big ? (
        <div className="mt-2.5 flex items-end gap-3">
          <p className="text-3xl font-bold leading-none tracking-tight tabular-nums">{big}</p>
          {sub ? <p className="pb-0.5 text-[13px] text-muted-foreground">{sub}</p> : null}
        </div>
      ) : null}
      {note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{note}</p> : null}
      <div className="mt-3 flex-1">
        <LineChart series={series} fmtTick={fmtTick} fmtTip={fmtTip} label={title} height={height} zero={zero} />
      </div>
      {series.length > 1 ? <Legend series={series} /> : null}
      <BrandStrip>
        <span className="min-w-0">{url ? <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{source}</a> : source}</span>
      </BrandStrip>
    </div>
  );
}

// A closed section shows its title and a Show charts button, so the page stays short. It opens when tapped,
// or when a share link points at one of its charts (ids are matched as prefixes).
function Section({ title, intro, children, closed, ids }: { title: string; intro?: string; children: React.ReactNode; closed?: boolean; ids?: string[] }) {
  const [open, setOpen] = useState(() => {
    if (!closed) return true;
    if (typeof window === "undefined") return false;
    const h = decodeURIComponent((window.location.hash || "").slice(1));
    return !!h && (ids || []).some((p) => h.startsWith(p));
  });
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl font-bold tracking-tight md:text-2xl">{title}</h3>
          {intro ? <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{intro}</p> : null}
        </div>
        {closed ? (
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-semibold shadow-sm hover:bg-muted/40" style={{ color: "var(--c-ink)" }}>
            {open ? "Hide charts" : "Show charts"}
            <ChevronDown className={"h-4 w-4 transition-transform " + (open ? "rotate-180" : "")} />
          </button>
        ) : null}
      </div>
      {open ? children : null}
    </section>
  );
}

function Panel({ title, children, foot, fit, share, shareId }: { title: string; children: React.ReactNode; foot?: React.ReactNode; fit?: boolean; share?: () => ShareSpec; shareId?: string }) {
  return (
    <div data-share-id={shareId} className={(fit ? "flex flex-col" : "flex h-full flex-col") + " min-w-0 rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm"} style={{ borderTop: "4px solid " + GREEN }}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        {share ? (
          <div className="-mr-2 -mt-2">
            <ShareMenu spec={share} />
          </div>
        ) : null}
      </div>
      <div className="mt-3 flex-1 space-y-2.5">{children}</div>
      <BrandStrip>{foot}</BrandStrip>
    </div>
  );
}

function HBar({ label, value, max, text, sub, color, small }: { color?: string; label: React.ReactNode; value: number; max: number; text: string; sub?: string; small?: boolean }) {
  return (
    <div>
      <div className={"flex items-baseline justify-between gap-3 " + (small ? "text-xs" : "text-sm")}>
        <span className="truncate">{label}</span>
        <span className="shrink-0 font-semibold tabular-nums">{text}{sub ? <span className="font-normal text-muted-foreground"> {sub}</span> : null}</span>
      </div>
      <div className={"mt-1 rounded-full bg-muted " + (small ? "h-1.5" : "h-2")}>
        <div className={"rounded-full bg-primary " + (small ? "h-1.5" : "h-2")} style={{ backgroundColor: color, width: Math.max(1.5, Math.min(100, (Math.abs(value) / (max || 1)) * 100)) + "%" }} />
      </div>
    </div>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={"rounded-full border px-3 py-1 text-xs font-medium transition-colors " + (on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground")}>{children}</button>
  );
}

/* ---------- justice page ---------- */
const C = { green: "var(--c-ink)", blue: "var(--c-ink)", red: "var(--c-ink)", yellow: "var(--c-ink)", teal: "var(--c-ink)", purple: "var(--c-ink)", orange: "var(--c-ink)", grey: "var(--c-comp)", slate: "var(--c-ink)", brown: "var(--c-ink)", pink: "var(--c-ink)", charcoal: "var(--c-ink)", sage: "var(--c-s2)", warn: "var(--c-warn)" };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pctF = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + nf(1, 1).format(Math.abs(v)) + "%";
const cntShort = (v: number) => (v >= 1e6 ? nf(1, 1).format(v / 1e6) + "m" : v >= 1e3 ? nf(0, 0).format(v / 1e3) + "k" : nf(0, 0).format(v));
const int = (v: number | null | undefined) => nf(0, 0).format(v ?? 0);
const chg = (now: number | null, before: number | null) => (now !== null && before !== null && before > 0 ? (now / before - 1) * 100 : null);
const tailLabel = (p: string) => { const m = /\bto\s+(.*)$/.exec(p); return m ? "Year to " + m[1] : p; };
const dKey = (s: string) => { const y = /(\d{4})/.exec(s); const m = /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i.exec(s); return (y ? parseInt(y[1], 10) : 0) * 12 + (m ? MON.findIndex((x) => x.toLowerCase() === m[1].toLowerCase()) : 0); };
const isoLabel = (d: string) => { const m = /^(\d{4})-(\d{2})/.exec(d); return m ? MON[parseInt(m[2], 10) - 1] + " " + m[1] : d; };
const GREEN = "var(--c-ink)";
const BRASS = "var(--c-s3)"; // mint, the second colour (was mustard)

// ---------- The Civic 10DS card look (as on the Immigration page) ----------
const MINT = "var(--c-s3)";
const CREAM = "var(--c-card)";
const C10_CSS = ".c10-lead{background:var(--c-ink) !important;border-color:var(--c-ink) !important;color:var(--c-card)}.c10-lead .text-muted-foreground{color:var(--c-raised) !important}.c10-lead .text-foreground,.c10-lead .text-card-foreground{color:var(--c-card) !important}.c10-lead button{color:var(--c-raised)}.c10-lead .bg-card.shadow-lg{color:var(--c-ink)}.c10-lead .bg-card.shadow-lg button{color:var(--c-ink) !important}.c10-lead .bg-card.shadow-lg [style*='color']{color:var(--c-ink) !important}.c10-lead .bg-card.shadow-lg [class*='bg-muted']{background:transparent !important}.c10-lead .bg-card.shadow-lg button:hover{background:var(--c-raised) !important}.c10-strip a{color:var(--c-comp);text-decoration:underline;text-underline-offset:2px}.c10-strip a:hover{color:var(--c-card)}.c10-strip p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";
function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: "var(--c-ink)" }}>
      <span className="inline-block h-[3px] w-5 rounded" style={{ background: MINT }} />
      {children}
    </div>
  );
}
/** Green footer on every card: the 10 mark, the name, and where the figures come from. pad matches the card's own padding. */
function BrandStrip({ children, pad = "p5s", dark, compact }: { children?: React.ReactNode; pad?: "p4" | "p4s" | "p5" | "p5s" | "none"; dark?: boolean; compact?: boolean }) {
  const m = pad === "p4" ? "-mx-4 -mb-4 px-4 md:-mx-5 md:-mb-5 md:px-5" : pad === "p4s" ? "-mx-4 -mb-4 px-4" : pad === "p5" ? "-mx-5 -mb-5 px-5 md:-mx-6 md:-mb-6 md:px-6" : pad === "p5s" ? "-mx-5 -mb-5 px-5" : "px-5 md:px-6";
  return (
    <div className="mt-auto pt-5">
      <div className={"c10-strip flex items-center gap-2 rounded-b-[22px] py-2.5 " + m} style={{ background: dark ? "var(--c-ink)" : "var(--c-ink)" }}>
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-white text-[10px] font-extrabold" style={{ color: "var(--c-ink)" }}>10</span>
        {compact ? null : <span className="whitespace-nowrap text-[12px] font-bold text-white">Civic 10 Downing Street</span>}
        {children ? <div className={(compact ? "" : "ml-auto text-right ") + "min-w-0 truncate text-[11px]"} style={{ color: "var(--c-comp)" }}>{children}</div> : null}
      </div>
    </div>
  );
}
function NoteItem({ q: question, children }: { q: string; children: React.ReactNode }) {
  return (
    <li>
      <b>{question}</b> {children}
    </li>
  );
}

const kebab = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
// ---------- Share a card: a branded image drawn from the same data (design v2), or a link that jumps to the card ----------
type ShareBar = { label: string; value: number; text: string; hi?: boolean; color?: string };
type ShareLine = { pts: { x: number; y: number }[]; color: string; dashed?: boolean; label: string };
type ShareSpec = {
  id: string;
  title: string; // what the card is (shown under the band when a headline is given)
  headline?: string; // plain factual takeaway, e.g. "Bank Rate is 3.75%, down 0.25 points since December"
  topic?: string; // eyebrow in the band; defaults to SHARE_TOPIC
  date?: string; // right of the eyebrow, e.g. "28 Oct 2026" or "2025-26"
  subtitle?: string;
  figure?: string;
  figureNote?: string;
  change?: string; // pill, e.g. "▼ 0.25 points since Dec 2025"
  spark?: { x: number; y: number }[]; // small trend beside a single figure (x = time in ms or any increasing number)
  sparkLabel?: string;
  sparkStep?: boolean; // ignored: trends are always drawn as a smooth line
  sparkFmt?: (v: number) => string;
  sparkXFmt?: (x: number) => string;
  bars?: ShareBar[];
  lines?: ShareLine[];
  xLabels?: string[]; // lines: pts x = index into xLabels; otherwise x = day of year
  yFmt?: (v: number) => string;
  marker?: { x: number; y: number; label: string }; // e.g. same point last year
  legend?: { label: string; color: string; dashed?: boolean }[];
  table?: { head: string[]; rows: string[][]; hi?: number; align?: ("left" | "right")[] };
  labelW?: number; // bars: widest label column in px (default 430)
  yAuto?: boolean; // lines: fit the y axis to the data instead of starting at zero
  foot: string; // "Source: X · detail" (used when source/status are not given)
  source?: string;
  status?: string; // e.g. "Official statistics · as at 28 Oct 2026 · provisional"
};
const SHARE_TOPIC = "Justice and policing";
const S_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const S_MONTH_START = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
const SV = { green: "#0B5D3B", sage: "#5E9479", sageLight: "#B5D2C4", tint: "#E3EEE8", ink: "#1F2421", muted: "#5F635E", stone: "#A9ADA6", grid: "#E6E4DD", axis: "#CFCCC3", bg: "#FBFAF7", foot: "#EFEDE6" };

function sWrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = String(text || "").split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  words.forEach((w) => {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  });
  if (cur) lines.push(cur);
  return lines;
}
function sFit(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  text = String(text || "");
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
  return t + "…";
}
function sRound(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, h / 2, w / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}
function sHalo(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fill: string) {
  ctx.lineJoin = "round";
  ctx.strokeStyle = SV.bg;
  ctx.lineWidth = 8;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}
function sSmooth(ctx: CanvasRenderingContext2D, P: [number, number][]) {
  // monotone cubic (no overshoot) through P; assumes the path is already at P[0]
  const n = P.length;
  if (n < 3) {
    P.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
    return;
  }
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0] || 1));
  const m: number[] = [d[0]];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  for (let i = 0; i < n - 1; i++) {
    const dx = (P[i + 1][0] - P[i][0]) / 3;
    ctx.bezierCurveTo(P[i][0] + dx, P[i][1] + m[i] * dx, P[i + 1][0] - dx, P[i + 1][1] - m[i + 1] * dx, P[i + 1][0], P[i + 1][1]);
  }
}
function sNice(lo: number, hi: number, n = 5) {
  const raw = (hi - lo || 1) / n;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= raw) || 10 * mag;
  return { step, min: Math.floor(lo / step) * step, max: Math.ceil(hi / step) * step || step };
}
const sNum = (v: number) => new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 }).format(v);
const sShort = (v: number) => (Math.abs(v) >= 1000000 ? sNum(v / 1000000) + "m" : Math.abs(v) >= 10000 ? sNum(v / 1000) + "k" : sNum(v));

async function renderShare(spec: ShareSpec): Promise<Blob> {
  try {
    await (document as any).fonts?.ready;
    await Promise.all(["500", "600", "700", "800"].map((w) => (document as any).fonts?.load?.(`${w} 40px Inter`)));
  } catch (e) {}
  const W = 1200;
  const H = 675;
  const c = document.createElement("canvas");
  c.width = W * 2;
  c.height = H * 2;
  const ctx = c.getContext("2d") as CanvasRenderingContext2D;
  ctx.scale(2, 2);
  const F = "Inter, 'Helvetica Neue', Arial, sans-serif";
  const L = 64;
  const R = W - 64;
  const anyCtx: any = ctx;
  ctx.fillStyle = SV.bg;
  ctx.fillRect(0, 0, W, H);

  // ---- header band: mark, topic, date, headline ----
  const headline = spec.headline || spec.title;
  let hSize = 44;
  ctx.font = `700 ${hSize}px ${F}`;
  let hl = sWrap(ctx, headline, R - L);
  if (hl.length > 2) {
    hSize = 38;
    ctx.font = `700 ${hSize}px ${F}`;
    hl = sWrap(ctx, headline, R - L);
    if (hl.length > 3) hl = [hl[0], hl[1], sFit(ctx, hl.slice(2).join(" "), R - L)];
  }
  const eyeY = 58;
  const headTop = eyeY + 46;
  const lh = hSize * 1.16;
  const bandH = headTop + hl.length * lh + 30;
  ctx.fillStyle = SV.green;
  ctx.fillRect(0, 0, W, bandH);
  const m = 42;
  ctx.fillStyle = "#FFFFFF";
  sRound(ctx, L, eyeY - m / 2, m, m, 9);
  ctx.fill();
  ctx.fillStyle = SV.green;
  ctx.font = `800 21px ${F}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ((cx2) => { const s = m / 1024; cx2.save(); cx2.translate(L, eyeY - m / 2); cx2.scale(s, s); cx2.fillStyle = "var(--c-ink)"; cx2.beginPath(); cx2.roundRect ? cx2.roundRect(240, 292, 124, 440, 30) : cx2.rect(240, 292, 124, 440); cx2.fill(); cx2.lineWidth = 100; let a = -Math.PI / 2; for (const [f, c] of [[0.5, "var(--c-ink)"], [0.3, "var(--c-s3)"], [0.2, "var(--c-signal)"]] as [number, string][]) { cx2.beginPath(); cx2.strokeStyle = c; cx2.arc(640, 512, 180, a, a + f * Math.PI * 2); cx2.stroke(); a += f * Math.PI * 2; } cx2.restore(); })(ctx);
  ctx.font = `700 20px ${F}`;
  ctx.fillStyle = "#FFFFFF";
  if ("letterSpacing" in anyCtx) anyCtx.letterSpacing = "2px";
  ctx.textAlign = "right";
  const dateTxt = (spec.date || "").toUpperCase();
  const dateW = dateTxt ? ctx.measureText(dateTxt).width + 30 : 0;
  if (dateTxt) ctx.fillText(dateTxt, R, eyeY + 1);
  ctx.textAlign = "left";
  ctx.fillText(sFit(ctx, (spec.topic || SHARE_TOPIC).toUpperCase(), R - L - m - 18 - dateW), L + m + 18, eyeY + 1);
  if ("letterSpacing" in anyCtx) anyCtx.letterSpacing = "0px";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 ${hSize}px ${F}`;
  // first number in the headline is picked out in yellow (thumbnail contrast); everything else stays white
  let hiDone = !spec.headline;
  hl.forEach((l, i) => {
    let x = L;
    const y = headTop + hSize * 0.8 + i * lh;
    l.split(" ").forEach((w, j, arr) => {
      const sp = j < arr.length - 1 ? " " : "";
      const mm = !hiDone && /[0-9]/.test(w) ? w.match(/^(.*?)([,.;:)]*)$/) : null;
      if (mm) {
        hiDone = true;
        ctx.fillStyle = "#FFC629";
        ctx.fillText(mm[1], x, y);
        x += ctx.measureText(mm[1]).width;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(mm[2] + sp, x, y);
        x += ctx.measureText(mm[2] + sp).width;
      } else {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(w + sp, x, y);
        x += ctx.measureText(w + sp).width;
      }
    });
  });

  // ---- footer: source + status, brand ----
  const footH = 96;
  const fy = H - footH;
  ctx.fillStyle = SV.foot;
  ctx.fillRect(0, fy, W, footH);
  let src = spec.source ? "Source: " + spec.source : "";
  let st = spec.status || "";
  if (!src) {
    const f = String(spec.foot || "");
    const i = f.indexOf(" · ");
    src = i > 0 ? f.slice(0, i) : f;
    if (!st) st = i > 0 ? f.slice(i + 3) : "";
  }
  ctx.textAlign = "right";
  ctx.fillStyle = SV.green;
  ctx.font = `800 26px ${F}`;
  ctx.fillText("civic10ds.co.uk", R, fy + 42);
  ctx.fillStyle = SV.muted;
  ctx.font = `500 19px ${F}`;
  ctx.fillText("See for yourself", R, fy + 70);
  ctx.textAlign = "left";
  const fw = R - L - 300;
  ctx.fillStyle = SV.ink;
  ctx.font = `700 22px ${F}`;
  ctx.fillText(sFit(ctx, src, fw), L, st ? fy + 42 : fy + 56);
  if (st) {
    ctx.fillStyle = SV.muted;
    ctx.font = `400 20px ${F}`;
    ctx.fillText(sFit(ctx, st, fw), L, fy + 70);
  }

  // ---- body ----
  let top = bandH + 30;
  const bottom = fy - 26;
  const sub = spec.headline ? [spec.title, spec.subtitle].filter(Boolean).join(" · ") : spec.subtitle || "";
  if (sub) {
    ctx.fillStyle = SV.muted;
    ctx.font = `500 24px ${F}`;
    ctx.fillText(sFit(ctx, sub, R - L), L, top + 18);
    top += 38;
  }
  const pill = (text: string, x: number, y: number, size = 24) => {
    ctx.font = `700 ${size}px ${F}`;
    const w = ctx.measureText(text).width + size * 1.1;
    const h = size * 1.75;
    ctx.fillStyle = SV.tint;
    sRound(ctx, x, y, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = SV.green;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(text, x + size * 0.55, y + h / 2 + 1);
    ctx.textBaseline = "alphabetic";
    return { w, h };
  };
  if (spec.legend && spec.legend.length) {
    let lx = L;
    ctx.font = `600 21px ${F}`;
    ctx.textBaseline = "middle";
    spec.legend.forEach((g) => {
      ctx.strokeStyle = g.color;
      ctx.lineWidth = 5;
      ctx.setLineDash(g.dashed ? [8, 6] : []);
      ctx.beginPath();
      ctx.moveTo(lx, top + 12);
      ctx.lineTo(lx + 28, top + 12);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = SV.ink;
      ctx.textAlign = "left";
      ctx.fillText(g.label, lx + 38, top + 13);
      lx += 38 + ctx.measureText(g.label).width + 30;
    });
    ctx.textBaseline = "alphabetic";
    top += 36;
  }

  if (spec.figure) {
    // ---- single figure, optional change pill + trend ----
    const hasSpark = !!(spec.spark && spec.spark.length > 1);
    const colW = hasSpark ? 600 : R - L;
    let fs = 168;
    ctx.font = `800 ${fs}px ${F}`;
    while (fs > 72 && ctx.measureText(spec.figure).width > colW) {
      fs -= 8;
      ctx.font = `800 ${fs}px ${F}`;
    }
    const room = bottom - top;
    if (fs * 0.86 + 150 > room) {
      fs = Math.max(72, Math.min(fs, (room - 150) / 0.86));
      ctx.font = `800 ${fs}px ${F}`;
    }
    ctx.fillStyle = SV.green;
    ctx.textAlign = "left";
    const figY = top + fs * 0.86;
    ctx.fillText(spec.figure, L - fs * 0.03, figY);
    let y = figY + 36;
    if (spec.change) {
      const p = pill(spec.change, L, y);
      y += p.h + 40;
    } else y += 30;
    if (spec.figureNote) {
      ctx.fillStyle = SV.muted;
      ctx.font = `500 23px ${F}`;
      ctx.textAlign = "left";
      sWrap(ctx, spec.figureNote, colW).slice(0, Math.max(1, Math.floor((bottom - y + 24) / 32))).forEach((l) => {
        ctx.fillText(l, L, y);
        y += 32;
      });
    }
    if (hasSpark) {
      const pts = spec.spark as { x: number; y: number }[];
      const bx0 = 720, bx1 = R, by0 = top + 10, by1 = bottom;
      const fmt = spec.sparkFmt || sShort;
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      const tx0 = Math.min(...xs), tx1 = Math.max(...xs);
      const vmin = Math.min(0, ...ys), vmax = Math.max(...ys);
      const y0 = by0 + 44, y1 = by1 - 36;
      const sx = (x: number) => bx0 + ((x - tx0) / (tx1 - tx0 || 1)) * (bx1 - bx0);
      const sy = (v: number) => y1 - ((v - vmin) / ((vmax - vmin) * 1.12 || 1)) * (y1 - y0);
      // smooth line: light moving average (ends kept exact) drawn as a monotone curve
      const k = pts.length > 24 ? 2 : pts.length > 8 ? 1 : 0;
      const path: [number, number][] = pts.map((p, i) => {
        if (i === 0 || i === pts.length - 1 || !k) return [sx(p.x), sy(p.y)];
        const w = pts.slice(Math.max(0, i - k), Math.min(pts.length, i + k + 1));
        return [sx(p.x), sy(w.reduce((a, q) => a + q.y, 0) / w.length)];
      });
      ctx.fillStyle = "rgba(11,93,59,0.09)";
      ctx.beginPath();
      ctx.moveTo(path[0][0], y1);
      ctx.lineTo(path[0][0], path[0][1]);
      sSmooth(ctx, path);
      ctx.lineTo(path[path.length - 1][0], y1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = SV.grid;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx0, y1);
      ctx.lineTo(bx1, y1);
      ctx.stroke();
      ctx.strokeStyle = SV.green;
      ctx.lineWidth = 4;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(path[0][0], path[0][1]);
      sSmooth(ctx, path);
      ctx.stroke();
      const last = pts[pts.length - 1];
      const peak = pts.reduce((a, p) => (p.y > a.y ? p : a));
      ctx.font = `700 20px ${F}`;
      if (peak !== last && sx(last.x) - sx(peak.x) > 150) {
        ctx.textAlign = "center";
        sHalo(ctx, `${fmt(peak.y)} peak`, Math.min(bx1 - 70, Math.max(bx0 + 70, sx(peak.x))), sy(peak.y) - 14, SV.ink);
      }
      ctx.fillStyle = SV.green;
      ctx.beginPath();
      ctx.arc(sx(last.x), sy(last.y), 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.textAlign = "right";
      sHalo(ctx, fmt(last.y), sx(last.x), sy(last.y) - 18, SV.green);
      ctx.font = `500 20px ${F}`;
      ctx.fillStyle = SV.muted;
      if (spec.sparkXFmt) {
        ctx.textAlign = "left";
        ctx.fillText(spec.sparkXFmt(tx0), bx0, by1);
        ctx.textAlign = "right";
        ctx.fillText(spec.sparkXFmt(tx1), bx1, by1);
      }
      ctx.textAlign = "left";
      ctx.font = `600 20px ${F}`;
      if (spec.sparkLabel) ctx.fillText(sFit(ctx, spec.sparkLabel, bx1 - bx0), bx0, by0 + 20);
    }
  } else if (spec.table && spec.table.rows.length) {
    // ---- table ----
    const t = spec.table;
    const cols = t.head.length;
    if (spec.change) {
      const p = pill(spec.change, L, top);
      top += p.h + 18;
    }
    const rows = t.rows.slice(0, Math.max(1, Math.floor((bottom - top) / 44) - 1));
    const rh = Math.min(52, (bottom - top) / (rows.length + 1));
    ctx.font = `500 22px ${F}`;
    const cw = new Array(cols).fill(0).map((_, ci) => Math.max(ctx.measureText(t.head[ci] || "").width, ...rows.map((r) => ctx.measureText(r[ci] || "").width)) + 36);
    const extra = Math.max(0, R - L - cw.reduce((a, b) => a + b, 0));
    cw[0] += extra;
    const al = (ci: number) => (t.align && t.align[ci]) || (ci === 0 ? "left" : "right");
    const colX = (ci: number) => {
      const x = L + cw.slice(0, ci).reduce((a, b) => a + b, 0);
      return al(ci) === "left" ? x : x + cw[ci] - 12;
    };
    ctx.textBaseline = "middle";
    ctx.font = `700 19px ${F}`;
    ctx.fillStyle = SV.muted;
    t.head.forEach((h, ci) => {
      ctx.textAlign = al(ci) as CanvasTextAlign;
      ctx.fillText(sFit(ctx, h.toUpperCase(), cw[ci] - 16), colX(ci), top + rh / 2);
    });
    rows.forEach((r, ri) => {
      const y = top + (ri + 1) * rh;
      if (ri === t.hi) {
        ctx.fillStyle = SV.tint;
        sRound(ctx, L - 12, y + 3, R - L + 24, rh - 6, 8);
        ctx.fill();
      }
      ctx.strokeStyle = SV.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L, y);
      ctx.lineTo(R, y);
      ctx.stroke();
      r.forEach((cell, ci) => {
        ctx.textAlign = al(ci) as CanvasTextAlign;
        ctx.fillStyle = ri === t.hi ? SV.green : SV.ink;
        ctx.font = `${ri === t.hi || ci > 0 ? 700 : 500} 22px ${F}`;
        ctx.fillText(sFit(ctx, cell, cw[ci] - 16), colX(ci), y + rh / 2 + 1);
      });
    });
    ctx.textBaseline = "alphabetic";
  } else if (spec.bars && spec.bars.length) {
    // ---- horizontal bars from zero ----
    if (spec.change) {
      const p = pill(spec.change, L, top);
      top += p.h + 14;
    }
    const n = Math.max(1, Math.min(spec.bars.length, Math.floor((bottom - top) / 20)));
    const bars = spec.bars.slice(0, n);
    const fs = n > 8 ? 20 : 22;
    const max = Math.max(1e-9, ...bars.map((b) => Math.abs(b.value)));
    const anyHi = bars.some((b) => b.hi);
    const rowH = (bottom - top) / bars.length;
    ctx.font = `700 ${fs}px ${F}`;
    const valW = Math.max(...bars.map((b) => ctx.measureText(b.text).width)) + 18;
    const longest = Math.max(...bars.map((b) => ctx.measureText(b.label).width));
    const lwMax = spec.labelW || 430;
    const stack = longest > lwMax && rowH >= 60;
    const lw = stack ? 0 : Math.min(lwMax, longest + 24);
    const bx = L + lw;
    const bwMax = R - bx - valW;
    const bh = stack ? Math.min(24, rowH - fs - 22) : Math.max(12, Math.min(30, rowH * 0.6));
    bars.forEach((b, i) => {
      const cy = top + i * rowH + (stack ? fs + 16 + bh / 2 : rowH / 2);
      ctx.textBaseline = stack ? "alphabetic" : "middle";
      ctx.textAlign = stack ? "left" : "right";
      ctx.fillStyle = SV.ink;
      ctx.font = `${b.hi ? 700 : 500} ${fs}px ${F}`;
      if (stack) ctx.fillText(sFit(ctx, b.label, R - L), L, top + i * rowH + fs + 4);
      else ctx.fillText(sFit(ctx, b.label, lw - 16), bx - 16, cy + 1);
      const w = Math.max(b.value ? 6 : 0, (Math.abs(b.value) / max) * bwMax);
      if (w > 0) {
        ctx.fillStyle = b.color || (!anyHi || b.hi ? SV.green : SV.sage);
        sRound(ctx, bx, cy - bh / 2, w, bh, 5);
        ctx.fill();
      }
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = SV.ink;
      ctx.font = `700 ${fs}px ${F}`;
      ctx.fillText(b.text, bx + w + 12, cy + 1);
    });
    ctx.textBaseline = "alphabetic";
  } else if (spec.lines && spec.lines.length) {
    // ---- lines: by day of year, or by xLabels index ----
    if (spec.change) {
      const p = pill(spec.change, L, top);
      top += p.h + 24;
    }
    const xl = spec.xLabels && spec.xLabels.length ? spec.xLabels : null;
    const fy2 = spec.yFmt || sShort;
    const all = spec.lines.flatMap((s) => s.pts);
    if (spec.marker) all.push({ x: spec.marker.x, y: spec.marker.y });
    const nice = sNice(spec.yAuto ? Math.min(...all.map((p) => p.y)) : Math.min(0, ...all.map((p) => p.y)), Math.max(...all.map((p) => p.y)));
    ctx.font = `500 20px ${F}`;
    let tw = 0;
    for (let v = nice.min; v <= nice.max + nice.step / 2; v += nice.step) tw = Math.max(tw, ctx.measureText(fy2(v)).width);
    ctx.font = `700 22px ${F}`;
    const endW = Math.max(...spec.lines.map((s) => ctx.measureText(s.label).width)) + 24;
    const x0 = L + tw + 14;
    const x1 = R - Math.min(260, endW);
    const y0 = top + 18;
    const y1 = bottom - 32;
    const nx = xl ? Math.max(1, xl.length - 1) : 365;
    const sx = (x: number) => x0 + (x / nx) * (x1 - x0);
    const sy = (v: number) => y1 - ((v - nice.min) / (nice.max - nice.min || 1)) * (y1 - y0);
    ctx.textBaseline = "middle";
    ctx.font = `500 20px ${F}`;
    for (let v = nice.min; v <= nice.max + nice.step / 2; v += nice.step) {
      ctx.strokeStyle = Math.abs(v) < nice.step / 1000 ? SV.axis : SV.grid;
      ctx.lineWidth = Math.abs(v) < nice.step / 1000 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(x0, sy(v));
      ctx.lineTo(x1, sy(v));
      ctx.stroke();
      ctx.fillStyle = SV.muted;
      ctx.textAlign = "right";
      ctx.fillText(fy2(v), x0 - 12, sy(v));
    }
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "center";
    if (xl) {
      const xlw = Math.max(...xl.map((s) => ctx.measureText(s).width)) + 28;
      const every = Math.max(1, Math.ceil(xl.length / 8), Math.ceil(xlw / ((x1 - x0) / Math.max(1, xl.length - 1))));
      xl.forEach((lab, i) => {
        if (i % every !== 0 && i !== xl.length - 1) return;
        if (i !== xl.length - 1 && xl.length - 1 - i < every && i !== 0) return;
        ctx.fillText(sFit(ctx, lab, ((x1 - x0) / Math.min(8, xl.length)) * 1.6), sx(i), bottom);
      });
    } else S_MONTHS.forEach((mn, i) => ctx.fillText(mn, sx(S_MONTH_START[i] + 15), bottom));
    // lighter / dashed lines first, main line on top
    const order = spec.lines.map((s, i) => ({ s, i })).sort((a, b) => Number(!!b.s.dashed) - Number(!!a.s.dashed));
    order.forEach(({ s }) => {
      if (!s.pts.length) return;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.dashed ? 4 : 6;
      ctx.setLineDash(s.dashed ? [12, 9] : []);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      s.pts.forEach((p, i) => (i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y))));
      ctx.stroke();
      ctx.setLineDash([]);
      const e = s.pts[s.pts.length - 1];
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx(e.x), sy(e.y), s.dashed ? 6 : 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = SV.bg;
      ctx.lineWidth = 3;
      ctx.stroke();
    });
    if (spec.marker) {
      const mk = spec.marker;
      ctx.strokeStyle = SV.axis;
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx(mk.x), sy(mk.y));
      ctx.lineTo(sx(mk.x), y1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = SV.stone;
      ctx.beginPath();
      ctx.arc(sx(mk.x), sy(mk.y), 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `700 22px ${F}`;
      ctx.textAlign = "right";
      sHalo(ctx, mk.label, sx(mk.x) - 14, sy(mk.y) - 16, SV.muted);
    }
    // end labels to the right of each line, nudged apart
    const labs = spec.lines
      .filter((s) => s.pts.length && s.label)
      .map((s) => {
        const e = s.pts[s.pts.length - 1];
        return { s, x: sx(e.x) + 16, y: sy(e.y) + 8 };
      })
      .sort((a, b) => a.y - b.y);
    for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 28) labs[i].y = labs[i - 1].y + 28;
    labs.forEach((l) => {
      ctx.font = `${l.s.dashed ? 600 : 700} 22px ${F}`;
      ctx.textAlign = "left";
      const room = R + 40 - l.x;
      sHalo(ctx, sFit(ctx, l.s.label, room), l.x, l.y, l.s.dashed ? SV.muted : l.s.color === SV.green ? SV.green : SV.ink);
    });
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("no image"))), "image/png"));
}

function ShareMenu({ spec }: { spec: () => ShareSpec }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: any) => {
      const path: any[] = e.composedPath ? e.composedPath() : [];
      if (ref.current && !path.includes(ref.current)) setOpen(false);
    };
    document.addEventListener("pointerdown", h);
    return () => document.removeEventListener("pointerdown", h);
  }, [open]);
  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(""), 2400);
  };
  const linkFor = (id: string) => window.location.origin + window.location.pathname + "?ref=share#" + id;
  async function shareImage() {
    setOpen(false);
    const sp = spec();
    try {
      const blob = await renderShare(sp);
      const file = new File([blob], `civic10ds-${sp.id}.png`, { type: "image/png" });
      const nav: any = navigator;
      if (nav.canShare && nav.canShare({ files: [file] })) {
        try {
          await nav.share({ files: [file], title: sp.headline || sp.title, text: (sp.headline || sp.title) + "\n" + linkFor(sp.id) });
        } catch (e: any) {
          if (e && e.name !== "AbortError") throw e;
        }
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      flash("Image saved");
    } catch (e) {
      flash("Sorry, the image couldn't be made");
    }
  }
  async function copyLink() {
    setOpen(false);
    const u = linkFor(spec().id);
    try {
      await navigator.clipboard.writeText(u);
      flash("Link copied");
    } catch (e) {
      window.prompt("Copy this link", u);
    }
  }
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-label="Share this"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Share2 className="h-4 w-4" />
      </button>
      {open ? (
        <div className="absolute right-0 top-10 z-30 w-52 overflow-hidden rounded-xl border bg-card py-1 text-sm normal-case tracking-normal shadow-lg">
          <button type="button" onClick={shareImage} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left font-medium hover:bg-muted">
            <ImageIcon className="h-4 w-4 shrink-0" style={{ color: GREEN }} /> Share image
          </button>
          <button type="button" onClick={copyLink} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left font-medium hover:bg-muted">
            <Link2 className="h-4 w-4 shrink-0" style={{ color: GREEN }} /> Copy link to this
          </button>
        </div>
      ) : null}
      {msg ? (
        <span role="status" className="absolute right-0 top-10 z-30 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium normal-case tracking-normal text-white shadow" style={{ backgroundColor: GREEN }}>
          {msg}
        </span>
      ) : null}
    </div>
  );
}

function Card({ lead, accent, label, big, change, vs, note, period, source, url }: { lead?: boolean; accent: string; label: string; big: string; change: number | null; vs: string; note?: string; period: string; source: string; url?: string }) {
  return (
    <div data-share-id={kebab(label)} className={"flex h-full flex-col rounded-[22px] border border-t-4 border-t-primary bg-card p-5 text-card-foreground shadow-sm" + (lead ? " c10-lead" : "")} style={{ borderTopColor: lead ? GREEN : accent }}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          <div className="-mr-2 -mt-2">
            <ShareMenu
              spec={() => ({
                id: kebab(label),
                title: `${label}, England and Wales`,
                subtitle: period,
                figure: big,
                figureNote: [change !== null ? `${pctF(change)} ${vs}.` : "", note ? note + "." : ""].filter(Boolean).join(" ") || undefined,
                foot: "Source: " + source,
              })}
            />
          </div>
        </div>
        <p className="mt-2.5 whitespace-nowrap text-[1.7rem] font-bold leading-none tracking-tight tabular-nums">{big}</p>
        {change !== null ? (
          <p className="mt-2 text-[13px] font-medium text-muted-foreground">
            <span className="text-xs">{change > 0 ? "▲" : change < 0 ? "▼" : "•"} </span>{pctF(change)}
            <span className="font-normal"> {vs}</span>
          </p>
        ) : <p className="mt-2 h-4" />}
        {note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{note}</p> : null}
      </div>
      <BrandStrip compact dark={lead}>
        <p className="order-first max-w-full">{period} · {url ? <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{source}</a> : source}</p>
      </BrandStrip>
    </div>
  );
}

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Justice and Policing in England and Wales" });
  const subtitle = useTextSetting({ name: "subtitle", label: "Section subtitle", initialValue: "Crime, police numbers, the courts, prisons and probation, from official sources. All figures are for England and Wales unless a chart says otherwise." });

  const kQ = useAll(useRecords({ from: ds.kpis, select: kpiSelect, count: 100 }));
  const csewQ = useAll(useRecords({ from: ds.csew, select: csewSelect, count: 100 }));
  const recQ = useAll(useRecords({ from: ds.rec, select: recSelect, count: 100 }));
  const polQ = useAll(useRecords({ from: ds.pol, select: polSelect, count: 100 }));
  const pollQ = useAll(useRecords({ from: ds.poll, select: pollSelect, count: 100 }));
  const courtsQ = useAll(useRecords({ from: ds.courts, select: courtsSelect, count: 100 }));
  const cctQ = useAll(useRecords({ from: ds.cct, select: cctSelect, count: 100 }));
  const ccwQ = useAll(useRecords({ from: ds.ccw, select: ccwSelect, count: 100 }));
  const ccoQ = useAll(useRecords({ from: ds.cco, select: ccoSelect, count: 100 }));
  const prisQ = useAll(useRecords({ from: ds.pris, select: prisSelect, count: 100 }));
  const prisOffQ = useAll(useRecords({ from: ds.prisoff, select: prisOffSelect, count: 100 }));
  const relQ = useAll(useRecords({ from: ds.rel, select: relSelect, count: 100 }));
  const probQ = useAll(useRecords({ from: ds.prob, select: probSelect, count: 100 }));
  const reoQ = useAll(useRecords({ from: ds.reo, select: reoSelect, count: 100 }));
  const metaQ = useAll(useRecords({ from: ds.meta, select: metaSelect, count: 100 }));
  const qs = [kQ, csewQ, recQ, polQ, pollQ, courtsQ, cctQ, ccwQ, ccoQ, prisQ, prisOffQ, relQ, probQ, reoQ, metaQ];
  const loading = !qs.every((x) => x.ready) && !qs.some((x) => x.failed);
  const failed = qs.some((x) => x.failed);

  const [recSel, setRecSel] = useState<string>("main");

  const meta = useMemo(() => { const m: Record<string, string> = {}; metaQ.rows.forEach((r) => { m[str(r.key)] = str(r.value); }); return m; }, [metaQ.rows]);
  const kp = useMemo(() => { const m: Record<string, { value: number | null; prev: number | null; period: string; source: string }> = {}; kQ.rows.forEach((r) => { m[str(r.key)] = { value: toNum(r.value), prev: toNum(r.prev), period: str(r.period), source: str(r.source) }; }); return m; }, [kQ.rows]);

  /* crime */
  const csew = useMemo(() => csewQ.rows.map((r) => ({ period: str(r.period), year: toNum(r.year) ?? 0, group: str(r.group), n: toNum(r.n) })).filter((r) => r.year > 0 && r.n !== null), [csewQ.rows]);
  const csewSeries = (group: string, name: string, color: string): Ser => ({ name, color, pts: csew.filter((r) => r.group === group).sort((a, b) => a.year - b.year).map((r) => ({ x: r.year, label: tailLabel(r.period), v: r.n as number })) });
  const rec = useMemo(() => recQ.rows.map((r) => ({ period: str(r.period), year: toNum(r.year) ?? 0, offence: str(r.offence), rate: toNum(r.rate), n: toNum(r.n) })).filter((r) => r.year > 0), [recQ.rows]);
  const recSeries = (offence: string, name: string, color: string): Ser => ({ name, color, pts: rec.filter((r) => r.offence === offence && r.rate !== null).sort((a, b) => a.year - b.year).map((r) => ({ x: r.year, label: tailLabel(r.period), v: r.rate as number })) });
  const recYear = useMemo(() => Math.max(0, ...rec.map((r) => r.year)), [rec]);
  const recRows = useMemo(() => {
    const skip = /^Total|^Fraud|Report Fraud|Victim-based|^Violence against the person$|^Theft offences$|^Robbery$|^Burglary$|^Vehicle offences$|^Sexual offences$|^Criminal damage and arson$|^Drug offences$|^Other crimes against society$|^Possession of weapons offences$|^Public order offences$|^Miscellaneous crimes against society$/;
    const latest = rec.filter((r) => r.year === recYear && r.rate !== null && !/^Total|Report Fraud|^Fraud/.test(r.offence));
    const main = latest.filter((r) => /^(Violence against the person|Theft offences|Robbery|Burglary|Vehicle offences|Sexual offences|Criminal damage and arson|Drug offences|Possession of weapons offences|Public order offences|Miscellaneous crimes against society)$/.test(r.offence));
    const detail = latest.filter((r) => !skip.test(r.offence));
    const pick = recSel === "main" ? main : detail;
    return pick.slice().sort((a, b) => (b.rate as number) - (a.rate as number)).map((r) => {
      const p = rec.find((z) => z.year === recYear - 1 && z.offence === r.offence);
      return { offence: r.offence, rate: r.rate as number, chg: p ? chg(r.rate, p.rate) : null };
    });
  }, [rec, recYear, recSel]);
  const homicide = useMemo(() => rec.filter((r) => r.offence === "Homicide" && r.n !== null).sort((a, b) => a.year - b.year), [rec]);

  /* police */
  const pol = useMemo(() => polQ.rows.map((r) => ({ year: toNum(r.year) ?? 0, work: toNum(r.work), off: toNum(r.off), con: toNum(r.con), sgt: toNum(r.sgt), insp: toNum(r.insp), staff: toNum(r.staff), pcso: toNum(r.pcso), spec: toNum(r.spec) })).filter((r) => r.year > 0).sort((a, b) => a.year - b.year), [polQ.rows]);
  const poll = useMemo(() => pollQ.rows.map((r) => ({ year: toNum(r.year) ?? 0, off: toNum(r.off), work: toNum(r.work) })).filter((r) => r.year > 0).sort((a, b) => a.year - b.year), [pollQ.rows]);
  const polNow = pol.length ? pol[pol.length - 1] : null;
  const offSeries: Ser[] = [{ name: "Police officers (full-time equivalent)", color: C.blue, pts: poll.filter((r) => r.off !== null).map((r) => ({ x: r.year, label: "31 March " + r.year, v: r.off as number })) }];
  const workSeries: Ser[] = [{ name: "Whole police workforce", color: C.slate, pts: poll.filter((r) => r.work !== null).map((r) => ({ x: r.year, label: "31 March " + r.year, v: r.work as number })) }];

  /* courts */
  const courts = useMemo(() => courtsQ.rows.map((r) => ({ period: str(r.period), mOpen: toNum(r.mOpen), ccRec: toNum(r.ccRec), ccDis: toNum(r.ccDis), ccOpen: toNum(r.ccOpen) })).filter((r) => r.period), [courtsQ.rows]);
  const cct = useMemo(() => cctQ.rows.map((r) => ({ period: str(r.period), eff: toNum(r.eff), crk: toNum(r.crk), ineff: toNum(r.ineff) })).filter((r) => r.period), [cctQ.rows]);
  const ccw = useMemo(() => ccwQ.rows.map((r) => ({ period: str(r.period), mean: toNum(r.trialMean), med: toNum(r.trialMed) })).filter((r) => r.period), [ccwQ.rows]);
  const ccoLast = useMemo(() => { const rows = ccoQ.rows.map((r) => ({ period: str(r.period), r })).filter((r) => r.period).sort((a, b) => (a.period < b.period ? -1 : a.period > b.period ? 1 : 0)); return rows.length ? rows[rows.length - 1] : null; }, [ccoQ.rows]);
  const cSeries = (rows: any[], key: string, name: string, color: string): Ser => ({ name, color, pts: rows.filter((r) => r[key] !== null).slice().sort((a, b) => (a.period < b.period ? -1 : a.period > b.period ? 1 : 0)).map((r, i) => ({ x: i, label: r.period, v: r[key] as number })) });
  const ageing = useMemo(() => {
    if (!ccoLast) return [];
    const r = ccoLast.r;
    return [["Under 4 weeks", r.u4], ["4 to 7 weeks", r.w4], ["8 to 11 weeks", r.w8], ["12 to 15 weeks", r.w12], ["16 to 19 weeks", r.w16], ["20 to 25 weeks", r.w20], ["6 months to a year", r.m6], ["1 to 2 years", r.y1], ["2 years or more", r.y2]].map(([n, v]) => ({ name: n as string, v: toNum(v) ?? 0 }));
  }, [ccoLast]);

  /* prisons */
  const pris = useMemo(() => prisQ.rows.map((r) => ({ date: str(r.date).slice(0, 10), total: toNum(r.total), remand: toNum(r.remand), sentenced: toNum(r.sentenced) })).filter((r) => /^\d{4}-\d{2}/.test(r.date)).sort((a, b) => (a.date < b.date ? -1 : 1)), [prisQ.rows]);
  const prisOff = useMemo(() => prisOffQ.rows.map((r) => ({ name: str(r.name), n: toNum(r.n) ?? 0 })).filter((r) => r.name && !/not recorded/i.test(r.name)).sort((a, b) => b.n - a.n), [prisOffQ.rows]);
  const prisOffTotal = prisOff.reduce((s, r) => s + r.n, 0);
  const prisSeries: Ser[] = [
    { name: "All people in prison", color: C.slate, pts: pris.filter((r) => r.total !== null).map((r, i) => ({ x: i, label: isoLabel(r.date), v: r.total as number })) },
    { name: "On remand", color: C.charcoal, pts: pris.filter((r) => r.remand !== null).map((r, i) => ({ x: i, label: isoLabel(r.date), v: r.remand as number })) },
  ];

  /* probation and reoffending */
  const prob = useMemo(() => probQ.rows.map((r) => ({ measure: str(r.measure), date: str(r.date), cases: toNum(r.cases), note: str(r.note) })).filter((r) => r.measure && r.cases !== null).sort((a, b) => dKey(a.date) - dKey(b.date)), [probQ.rows]);
  const probAll = prob.filter((r) => r.measure === "All supervision");
  const probDates = Array.from(new Set(prob.map((r) => r.date)));
  const probLastDate = probDates.length ? probDates[probDates.length - 1] : "";
  const probLatest = prob.filter((r) => r.date === probLastDate && r.measure !== "All supervision");
  const probMax = Math.max(...probLatest.map((r) => r.cases ?? 0), 1);
  const probSeries: Ser[] = [{ name: "All supervision", color: C.purple, pts: probAll.map((r, i) => ({ x: i, label: r.date, v: r.cases as number })) }];
  const reo = useMemo(() => reoQ.rows.map((r) => ({ period: str(r.period), group: str(r.group), pct: toNum(r.pct), per: toNum(r.per) })).filter((r) => r.period).sort((a, b) => dKey(a.period) - dKey(b.period)), [reoQ.rows]);
  const reoSeries: Ser[] = [
    { name: "Adults", color: C.red, pts: reo.filter((r) => r.group === "Adult" && r.pct !== null).map((r, i) => ({ x: i, label: r.period, v: r.pct as number })) },
    { name: "Children", color: C.charcoal, pts: reo.filter((r) => r.group === "Child" && r.pct !== null).map((r, i) => ({ x: i, label: r.period, v: r.pct as number })) },
  ];
  const probBreak = prob.some((r) => /break/i.test(r.note));

  // Open a shared link: scroll to the card and highlight it briefly
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (loading) return;
    const id = decodeURIComponent((window.location.hash || "").slice(1));
    if (!id) return;
    const t = setTimeout(() => {
      const hit = rootRef.current?.querySelector(`[data-share-id="${id}"]`) as HTMLElement | null;
      if (!hit) return;
      const el = (hit.closest(".rounded-2xl") as HTMLElement | null) || hit;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.style.transition = "box-shadow .3s";
      el.style.boxShadow = "0 0 0 3px " + GREEN;
      setTimeout(() => {
        el.style.boxShadow = "";
      }, 2800);
    }, 500);
    return () => clearTimeout(t);
  }, [loading]);

  if (failed) return <p className="py-10 text-center text-sm text-muted-foreground">Justice data is unavailable right now. Please try again shortly.</p>;
  if (loading) return <div className="container py-8"><div className="space-y-4"><Skeleton className="h-10 w-72" /><div className="grid grid-cols-3 gap-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)}</div><Skeleton className="h-96 w-full" /></div></div>;

  const k = (key: string) => kp[key];
  const src = (key: string, label: string) => (meta[key + "_page"] ? <a href={meta[key + "_page"]} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{label}</a> : <span>{label}</span>);
  const pub = (key: string) => (meta[key + "_published"] ? " (published " + meta[key + "_published"] + ")" : "");
  const ew = " · England and Wales";

  // ---------- what each breakdown panel's share image shows ----------
  const fit = (h: string) => (h.length <= 90 ? h : undefined);
  const specRec = (): ShareSpec => {
    const n = Math.min(12, recRows.length);
    const top = recRows.length ? recRows.reduce((p, r) => (r.rate > p.rate ? r : p), recRows[0]) : null;
    return {
      id: "recorded-offences",
      title: `Crimes recorded by police per 1,000 people, year to March ${recYear}`,
      headline: top ? fit(`${top.offence} has the highest recorded rate, at ${nf(2, 2).format(top.rate)} per 1,000 people`) : undefined,
      topic: "Justice and policing",
      date: `Year to March ${recYear}`,
      subtitle: `${recSel === "main" ? "Main offence groups" : "More detail"}, with the change on the year before. Fraud is not included.${recRows.length > n ? ` Top ${n} of ${recRows.length}.` : ""}`,
      bars: recRows.slice(0, n).map((r) => ({ label: r.offence, value: r.rate, text: nf(2, 2).format(r.rate) + (r.chg !== null ? ` (${pctF(r.chg)})` : "") })),
      labelW: 480,
      foot: "Source: ONS · Crime in England and Wales",
    };
  };
  const specRoles = (): ShareSpec => {
    const bars = polNow
      ? ([["Constables", polNow.con], ["Sergeants", polNow.sgt], ["Inspectors", polNow.insp], ["Police staff", polNow.staff], ["Community support officers (PCSOs)", polNow.pcso], ["Special constables (volunteers)", polNow.spec]] as [string, number | null][])
          .filter((r) => r[1] !== null)
          .map((r) => ({ label: r[0], value: r[1] as number, text: int(r[1]) }))
      : [];
    const top = bars.length ? bars.reduce((p, r) => (r.value > p.value ? r : p), bars[0]) : null;
    return {
      id: "police-roles",
      title: `Who works in policing, 31 March ${polNow ? polNow.year : ""}`,
      headline: top ? fit(`${top.label} are the largest group in policing, at ${top.text} full-time equivalent`) : undefined,
      topic: "Justice and policing",
      date: polNow ? `31 March ${polNow.year}` : undefined,
      subtitle: "Full-time equivalent, England and Wales",
      bars,
      labelW: 460,
      foot: "Source: Home Office · Police workforce",
    };
  };
  const specAgeing = (): ShareSpec => {
    const yp = k("crown_open_year_plus");
    const d = yp && yp.value !== null && yp.prev !== null ? (yp.value as number) - (yp.prev as number) : null;
    return {
      id: "crown-court-ageing",
      title: `How long Crown Court cases have been open, ${ccoLast ? ccoLast.period : ""}`,
      headline: yp && yp.value !== null ? fit(`${int(yp.value)} Crown Court cases have been open for a year or more`) : undefined,
      topic: "Justice and policing",
      date: ccoLast ? ccoLast.period : undefined,
      subtitle: "Open Crown Court cases by how long they have been waiting, England and Wales. Red: a year or more",
      change: d !== null && d !== 0 ? `${d > 0 ? "▲" : "▼"} ${int(Math.abs(d))} on a year earlier` : undefined,
      bars: ageing.map((r, i) => ({ label: r.name, value: r.v, text: int(r.v), color: i >= 6 ? C.warn : undefined })),
      labelW: 300,
      foot: "Source: HMCTS · Criminal court statistics",
    };
  };
  const specPrisOff = (): ShareSpec => {
    const n = Math.min(12, prisOff.length);
    const top = prisOff.length ? prisOff.reduce((p, r) => (r.n > p.n ? r : p), prisOff[0]) : null;
    return {
      id: "prison-offences",
      title: `Why people are in prison, ${meta["prison_latest"] || ""}`,
      headline: top ? fit(`${top.name} is the largest offence group, at ${int(top.n)} people in prison`) : undefined,
      topic: "Justice and policing",
      date: meta["prison_latest"] || undefined,
      subtitle: `People in prison by offence group, England and Wales. Offence group not recorded is left out.${prisOff.length > n ? ` Top ${n} of ${prisOff.length}.` : ""}`,
      bars: prisOff.slice(0, n).map((r) => ({ label: r.name, value: r.n, text: int(r.n) + (prisOffTotal ? ` (${nf(0, 0).format((r.n / prisOffTotal) * 100)}%)` : "") })),
      labelW: 520,
      foot: "Source: Ministry of Justice · Offender management statistics",
    };
  };

  return (
    <div ref={rootRef} className="container py-8 md:py-10">
      <div className="content space-y-12">
        <div>
          <style>{C10_CSS}</style>
          <Eyebrow>Justice and policing</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{subtitle}</p>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {k("csew_ex_fraud") ? <Card lead accent={C.red} label="Crimes people experienced" big={cntShort((k("csew_ex_fraud").value ?? 0) * 1000)} change={chg(k("csew_ex_fraud").value, k("csew_ex_fraud").prev)} vs="on previous year" note="Crime Survey estimate, excluding fraud and computer misuse" period={k("csew_ex_fraud").period} source="ONS" url={meta["ons_page"]} /> : null}
          {k("recorded_crime") ? <Card accent={C.orange} label="Crimes recorded by police" big={cntShort(k("recorded_crime").value ?? 0)} change={chg(k("recorded_crime").value, k("recorded_crime").prev)} vs="on previous year" note="Excluding fraud" period={k("recorded_crime").period} source="Home Office, via ONS" url={meta["ons_page"]} /> : null}
          {k("officers") ? <Card accent={C.blue} label="Police officers" big={int(k("officers").value)} change={chg(k("officers").value, k("officers").prev)} vs="on previous year" note="Full-time equivalent" period={k("officers").period} source="Home Office" url={meta["police_page"]} /> : null}
          {k("crown_open") ? <Card accent={C.purple} label="Cases waiting in the Crown Court" big={int(k("crown_open").value)} change={chg(k("crown_open").value, k("crown_open").prev)} vs="on a year earlier" period={k("crown_open").period} source="HMCTS / MoJ" url={meta["courts_page"]} /> : null}
          {k("prison_population") ? <Card accent={C.slate} label="People in prison" big={int(k("prison_population").value)} change={chg(k("prison_population").value, k("prison_population").prev)} vs="on a year earlier" period={k("prison_population").period} source="Ministry of Justice" url={meta["prison_page"]} /> : null}
          {k("reoffending_rate") ? <Card accent={C.teal} label="Adults who reoffend within a year" big={nf(1, 1).format(k("reoffending_rate").value ?? 0) + "%"} change={null} vs="" note="Share of adults released or given a non-custodial sentence in the quarter who reoffended within a year" period={k("reoffending_rate").period} source="Ministry of Justice" url={meta["reoffending_page"]} /> : null}
        </div>

        <Section title="How much crime is there?" intro="Two official measures tell different stories. The Crime Survey asks people what happened to them, whether or not they reported it. Police recorded crime counts what was reported to and recorded by the police.">
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard fit accent={C.red} shareSrc="Source: ONS, Crime in England and Wales" title={"Crimes people experienced (thousands)" + ew} big={k("csew_ex_fraud") ? int(k("csew_ex_fraud").value) + "k" : undefined} sub={k("csew_ex_fraud") ? k("csew_ex_fraud").period : undefined} note="Crime Survey for England and Wales, excluding fraud and computer misuse. The survey did not run in some years (early editions were less frequent and there was a break around 2020 to 2022), so lines join across the gaps. Estimates are based on a sample, so small year-to-year moves can be noise." series={[csewSeries("All CSEW crime (excluding fraud and computer misuse)", "All crime excluding fraud", C.red), csewSeries("Violence", "Violence", C.charcoal), csewSeries("Theft offences", "Theft", C.sage)]} fmtTick={(v) => cntShort(v * 1000)} fmtTip={(v) => int(v) + "k"} zero source={<>{src("ons", "ONS Crime in England and Wales")}{pub("ons")}</>} />
            <ChartCard fit accent={C.orange} shareSrc="Source: ONS, Crime in England and Wales" title={"Crimes recorded by police per 1,000 people" + ew} big={(() => { const t = rec.find((r) => /^Total recorded crime - all offences excluding/.test(r.offence) && r.year === recYear); return t && t.rate !== null ? nf(1, 1).format(t.rate) : undefined; })()} sub={"per 1,000 people, year to March " + recYear} note="Counts reported crimes that police recorded, so it moves with reporting and recording practice as well as with crime. Fraud is excluded." series={[recSeries("Total recorded crime - all offences excluding fraud and computer misuse", "All recorded crime (excluding fraud)", C.orange), recSeries("Violence against the person", "Violence against the person", C.charcoal), recSeries("Theft offences", "Theft", C.sage)]} fmtTick={(v) => nf(0, 0).format(v)} fmtTip={(v) => nf(1, 1).format(v) + " per 1,000"} zero source={<>{src("ons", "ONS Crime in England and Wales")}{pub("ons")}</>} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel fit shareId="recorded-offences" share={specRec} title={"What was recorded · year to March " + recYear + " · per 1,000 people"} foot={<span>Offences recorded by the police per 1,000 people, with the change on the year before. Fraud is not included. {src("ons", "ONS Crime in England and Wales")}.</span>}>
              <div className="mb-2 flex flex-wrap gap-2">
                <Pill on={recSel === "main"} onClick={() => setRecSel("main")}>Main offence groups</Pill>
                <Pill on={recSel === "detail"} onClick={() => setRecSel("detail")}>More detail</Pill>
              </div>
              {recRows.map((r) => <HBar key={r.offence} small color={C.orange} label={r.offence} value={r.rate} max={recRows[0] ? recRows[0].rate : 1} text={nf(2, 2).format(r.rate)} sub={r.chg !== null ? "· " + pctF(r.chg) : undefined} />)}
            </Panel>
            <ChartCard fit accent={C.slate} shareSrc="Source: ONS, Crime in England and Wales" title={"Homicides recorded by police" + ew} big={k("homicides") ? int(k("homicides").value) : undefined} sub={k("homicides") ? k("homicides").period : undefined} note={k("homicides") && k("homicides").prev !== null ? "Compared with " + int(k("homicides").prev) + " in the year before." : undefined} series={[{ name: "Homicides", color: C.slate, pts: homicide.map((r) => ({ x: r.year, label: tailLabel(r.period), v: r.n as number })) }]} fmtTick={(v) => nf(0, 0).format(v)} fmtTip={(v) => int(v) + " homicides"} zero source={<>{src("ons", "ONS Crime in England and Wales")}{pub("ons")}</>} />
          </div>
        </Section>

        <Section title="How many police are there?" intro="Officers are counted as full-time equivalents, so a part-time officer counts as less than one. The wider workforce also includes police staff and community support officers (PCSOs).">
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard fit accent={C.blue} shareSrc="Source: Home Office, Police workforce" title={"Police officers" + ew} big={k("officers") ? int(k("officers").value) : undefined} sub={k("officers") ? k("officers").period : undefined} note={k("officers_peak") && k("officers") ? "The highest since 2003 was " + int(k("officers_peak").value) + " at " + k("officers_peak").period + ". " + (k("officer_leavers") ? int(k("officer_leavers").value) + " officers left in the year to 31 March 2026" + (k("officer_leaver_rate") ? ", " + nf(1, 1).format(k("officer_leaver_rate").value ?? 0) + "% of the total" : "") + " (excluding transfers between forces)." : "") : undefined} series={offSeries} fmtTick={(v) => cntShort(v)} fmtTip={(v) => int(v) + " officers"} source={<>{src("police", "Home Office Police workforce")}{pub("police")}</>} />
            <ChartCard fit accent={C.slate} shareSrc="Source: Home Office, Police workforce" title={"Whole police workforce" + ew} big={k("police_workforce") ? int(k("police_workforce").value) : undefined} sub={k("police_workforce") ? k("police_workforce").period : undefined} note="Officers, police staff and PCSOs together, full-time equivalent." series={workSeries} fmtTick={(v) => cntShort(v)} fmtTip={(v) => int(v)} source={<>{src("police", "Home Office Police workforce")}{pub("police")}</>} />
          </div>
          {polNow ? (
            <Panel fit shareId="police-roles" share={specRoles} title={"Who works in policing · 31 March " + polNow.year} foot={<span>Full-time equivalent. {src("police", "Home Office Police workforce")}.</span>}>
              <div className="grid gap-x-10 gap-y-2.5 md:grid-cols-2">
                {[["Constables", polNow.con, C.blue], ["Sergeants", polNow.sgt, C.blue], ["Inspectors", polNow.insp, C.blue], ["Police staff", polNow.staff, C.slate], ["Community support officers (PCSOs)", polNow.pcso, C.teal], ["Special constables (volunteers)", polNow.spec, C.grey]].filter((r) => r[1] !== null).map((r) => (
                  <HBar key={r[0] as string} small color={r[2] as string} label={r[0] as string} value={r[1] as number} max={polNow.con || 1} text={int(r[1] as number)} />
                ))}
              </div>
            </Panel>
          ) : null}
          <p className="text-xs text-muted-foreground">Police funding and per-force detail will come with the council ledger page.</p>
        </Section>

        <Section closed ids={["crown-court", "court", "magistrates"]} title="Are the courts keeping up?" intro="Cases arrive faster than they are completed when the number waiting rises. The Crown Court hears the most serious cases; magistrates' courts hear most of the rest.">
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard fit accent={C.purple} shareSrc="Source: HMCTS, Criminal court statistics" title={"Cases waiting in the Crown Court" + ew} big={k("crown_open") ? int(k("crown_open").value) : undefined} sub={k("crown_open") ? k("crown_open").period : undefined} note={k("crown_receipts") && k("crown_disposals") ? "In the latest quarter " + int(k("crown_receipts").value) + " cases arrived and " + int(k("crown_disposals").value) + " were completed." : undefined} series={[cSeries(courts, "ccOpen", "Open Crown Court cases", C.purple)]} fmtTick={(v) => cntShort(v)} fmtTip={(v) => int(v) + " cases"} zero source={<>{src("courts", "HMCTS Criminal court statistics")}{pub("courts")}</>} />
            <ChartCard fit accent={C.blue} shareSrc="Source: HMCTS, Criminal court statistics" title={"Cases waiting in magistrates' courts" + ew} big={k("mags_open") ? int(k("mags_open").value) : undefined} sub={k("mags_open") ? k("mags_open").period : undefined} series={[cSeries(courts, "mOpen", "Open magistrates' court cases", C.blue)]} fmtTick={(v) => cntShort(v)} fmtTip={(v) => int(v) + " cases"} zero source={<>{src("courts", "HMCTS Criminal court statistics")}{pub("courts")}</>} />
            <ChartCard fit accent={C.red} shareSrc="Source: HMCTS, Criminal court statistics" title={"Average wait for a Crown Court trial (weeks)" + ew} big={k("crown_wait_weeks") ? nf(1, 1).format(k("crown_wait_weeks").value ?? 0) : undefined} sub={k("crown_wait_weeks") ? "weeks · " + k("crown_wait_weeks").period : undefined} note="Mean time from a case being sent to the Crown Court to its completion, for cases that went to trial." series={[cSeries(ccw, "mean", "Mean wait for trial cases", C.red)]} fmtTick={(v) => nf(0, 0).format(v)} fmtTip={(v) => nf(1, 1).format(v) + " weeks"} zero source={<>{src("courts", "HMCTS Criminal court statistics")}{pub("courts")}</>} />
            <ChartCard fit accent={C.green} shareSrc="Source: HMCTS, Criminal court statistics" title={"Crown Court trials that went ahead as planned (%)" + ew} big={k("effective_trials_pct") ? nf(0, 0).format(k("effective_trials_pct").value ?? 0) + "%" : undefined} sub={k("effective_trials_pct") ? k("effective_trials_pct").period : undefined} note="An effective trial starts on the day it was listed. The rest are cracked (settled on the day) or ineffective (postponed or not completed)." series={[cSeries(cct, "eff", "Effective trials", C.green), cSeries(cct, "ineff", "Ineffective trials", C.charcoal)]} fmtTick={(v) => nf(0, 0).format(v) + "%"} fmtTip={(v) => nf(1, 1).format(v) + "%"} zero source={<>{src("courts", "HMCTS Criminal court statistics")}{pub("courts")}</>} />
          </div>
          {ccoLast ? (
            <Panel fit shareId="crown-court-ageing" share={specAgeing} title={"How long Crown Court cases have been open · " + ccoLast.period} foot={<span>Number of open Crown Court cases by how long they have been waiting. {k("crown_open_year_plus") ? int(k("crown_open_year_plus").value) + " cases have been open for a year or more" + (k("crown_open_year_plus").prev !== null ? ", " + ((k("crown_open_year_plus").value ?? 0) >= (k("crown_open_year_plus").prev ?? 0) ? "up" : "down") + " from " + int(k("crown_open_year_plus").prev) + " a year earlier" : "") + ". " : ""}{src("courts", "HMCTS Criminal court statistics")}.</span>}>
              <div className="grid gap-x-10 gap-y-2.5 md:grid-cols-2">
                {ageing.map((r, i) => <HBar key={r.name} small color={i >= 6 ? C.warn : C.purple} label={r.name} value={r.v} max={Math.max(...ageing.map((a) => a.v), 1)} text={int(r.v)} />)}
              </div>
            </Panel>
          ) : null}
        </Section>

        <Section closed ids={["prison", "probation", "reoffending"]} title="Prisons, Probation and Reoffending" intro="Prison figures are a count on the last day of the month. Probation figures count people being supervised in the community or after release.">
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard fit accent={C.slate} shareSrc="Source: Ministry of Justice, Offender management statistics" title={"People in prison" + ew} big={k("prison_population") ? int(k("prison_population").value) : undefined} sub={k("prison_population") ? k("prison_population").period : undefined} note={(k("prison_remand") ? int(k("prison_remand").value) + " were on remand, waiting for trial or sentence. " : "") + (k("prison_peak") ? "The highest point in this series was " + int(k("prison_peak").value) + " at " + k("prison_peak").period + ". " : "") + "The series starts in June 2015. Capacity is not shown here."} series={prisSeries} fmtTick={(v) => cntShort(v)} fmtTip={(v) => int(v)} zero source={<>{src("prison", "Ministry of Justice Offender management statistics")}{pub("prison")}</>} />
            <Panel fit shareId="prison-offences" share={specPrisOff} title={"Why people are in prison · " + (meta["prison_latest"] || "")} foot={<span>People in prison by offence group. People whose offence group was not recorded are left out. {src("prison", "Ministry of Justice Offender management statistics")}.</span>}>
              {prisOff.map((r) => <HBar key={r.name} small color={C.slate} label={r.name} value={r.n} max={prisOff[0] ? prisOff[0].n : 1} text={int(r.n)} sub={prisOffTotal ? "· " + nf(0, 0).format((r.n / prisOffTotal) * 100) + "%" : undefined} />)}
            </Panel>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {k("prison_releases") ? <Card accent={C.teal} label="People released from prison" big={int(k("prison_releases").value)} change={chg(k("prison_releases").value, k("prison_releases").prev)} vs="on a year earlier" period={k("prison_releases").period} source="Ministry of Justice" url={meta["releases_page"]} /> : null}
            {k("mean_sentence_months") ? <Card accent={C.teal} label="Average sentence of those released" big={nf(0, 0).format(k("mean_sentence_months").value ?? 0) + " months"} change={null} vs="" note={k("mean_sentence_months").prev !== null ? "A year earlier: " + nf(0, 0).format(k("mean_sentence_months").prev ?? 0) + " months" : undefined} period={k("mean_sentence_months").period} source="Ministry of Justice" url={meta["releases_page"]} /> : null}
            {k("time_served_pct") ? <Card accent={C.teal} label="Share of sentence served" big={nf(0, 0).format(k("time_served_pct").value ?? 0) + "%"} change={null} vs="" note="Of the sentence handed down, for people released in the quarter" period={k("time_served_pct").period} source="Ministry of Justice" url={meta["releases_page"]} /> : null}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard fit accent={C.purple} shareSrc="Source: Ministry of Justice, Offender management statistics" title={"People supervised by probation" + ew} big={k("probation_caseload") ? int(k("probation_caseload").value) : undefined} sub={k("probation_caseload") ? k("probation_caseload").period : undefined} note={probBreak ? "The latest quarter has a break in the series, so it is not directly comparable with the quarters before it." : undefined} series={probSeries} fmtTick={(v) => cntShort(v)} fmtTip={(v) => int(v)} source={<>{src("probation", "Ministry of Justice Offender management statistics")}{pub("probation")}</>} />
            <ChartCard fit accent={C.red} shareSrc="Source: Ministry of Justice, Proven reoffending statistics" title={"Share who reoffend within a year (%)" + ew} big={k("reoffending_rate") ? nf(1, 1).format(k("reoffending_rate").value ?? 0) + "%" : undefined} sub={k("reoffending_rate") ? "adults · " + k("reoffending_rate").period : undefined} note={"Proven reoffending: people released from custody or given a non-custodial sentence who were convicted of a new offence within a year. " + (k("reoffending_rate_child") ? "Children: " + nf(1, 1).format(k("reoffending_rate_child").value ?? 0) + "%. " : "") + "These figures lag by about two years."} series={reoSeries} fmtTick={(v) => nf(0, 0).format(v) + "%"} fmtTip={(v) => nf(1, 1).format(v) + "%"} source={<>{src("reoffending", "Ministry of Justice Proven reoffending statistics")}{pub("reoffending")}</>} />
          </div>
          {false && probLatest.length ? (
            <Panel title={"Who probation supervises · " + probLastDate} foot={<span>Number of cases by type of supervision. Some people appear in more than one group. {src("probation", "Ministry of Justice Offender management statistics")}.</span>}>
              <div className="grid gap-x-10 gap-y-2.5 md:grid-cols-2">
                {probLatest.slice().sort((a, b) => (b.cases ?? 0) - (a.cases ?? 0)).map((r) => <HBar key={r.measure} small color={C.purple} label={r.measure} value={r.cases ?? 0} max={probMax} text={int(r.cases)} />)}
              </div>
            </Panel>
          ) : null}
        </Section>

        <a href="/foreign-nationals-and-crime" className="flex items-center gap-4 rounded-[22px] bg-white p-5 md:p-6 no-underline" style={{ border: "1px solid var(--c-raised)", color: "var(--c-ink)" }}>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-extrabold">Foreign Nationals and Crime</span>
            <span className="block text-sm" style={{ color: "var(--c-muted)" }}>Foreign nationals in prison, cautions and convictions, and offenders returned from the UK, with what the figures do and do not show.</span>
          </span>
          <span className="text-2xl">›</span>
        </a>

        <section className="rounded-[22px] p-5 md:p-6" style={{ background: CREAM }}>
          <h2 className="text-lg font-bold">About These Figures</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed">
          <ExpandInfo plain q="Why are there two different crime figures?">
            The Crime Survey for England and Wales asks a large sample of people what crimes they have experienced, whether or not they told the police. Police recorded crime counts what is reported to and recorded by the police. The survey is the better guide to long-term trends; police figures are better for rarer, serious crimes such as homicide and knife crime, and can rise simply because recording has improved.
          </ExpandInfo>
          <ExpandInfo plain q="What does 'full-time equivalent' mean?">
            Staff are counted by the hours they work, so two officers who each work half the normal hours count as one full-time equivalent. It gives a fairer picture of how much policing is available than a simple headcount.
          </ExpandInfo>
          <ExpandInfo plain q="What is the difference between the Crown Court and magistrates' courts?">
            Almost all criminal cases start in a magistrates' court, which deals with less serious offences itself. The most serious cases, such as murder, rape and robbery, go to the Crown Court, where a judge and jury hear the trial. A growing number of cases waiting means cases are arriving faster than the courts can complete them.
          </ExpandInfo>
          <ExpandInfo plain q="What is an 'effective' trial?">
            A trial that goes ahead on the day it was planned. Trials that don't are 'ineffective' (put back to a later date, for example because a witness, lawyer or judge was not available) or 'cracked' (no trial needed, often because of a late guilty plea).
          </ExpandInfo>
          <ExpandInfo plain q="What is probation?">
            The Probation Service supervises people serving sentences in the community and people released from prison on licence. If they break the conditions of their supervision they can be sent back to court or to prison.
          </ExpandInfo>
          <ExpandInfo plain q="Why England and Wales only?">
            Scotland and Northern Ireland have separate legal systems, police forces, courts and prisons, and publish their own statistics, so their figures are not included here.
          </ExpandInfo>
          </ul>
          <p className="pt-3 text-sm text-muted-foreground">
            See crime in your own area in the <a href="/councils" className={LINK}>Council Directory</a>, and what the government spends on public order and safety on the <a href="/spending-page" className={LINK}>Spending page</a>.
          </p>
        </section>

        <Panel fit title="Sources and how to read them">
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
            <li>{src("ons", "Crime in England and Wales")}, Office for National Statistics{pub("ons")}. Crime Survey estimates and Home Office police recorded crime, to {meta["recorded_latest"] || "the latest year"}.</li>
            <li>{src("police", "Police workforce, England and Wales")}, Home Office{pub("police")}. Counts at {meta["police_latest"] || "31 March"}.</li>
            <li>{src("courts", "Criminal court statistics quarterly")}, HMCTS and the Ministry of Justice{pub("courts")}. Latest quarter {meta["courts_latest"] || ""}.</li>
            <li>{src("prison", "Offender management statistics quarterly")}, Ministry of Justice{pub("prison")}. Prison population to {meta["prison_latest"] || "the latest month"}; releases and probation caseload from the same quarterly release.</li>
            <li>{src("reoffending", "Proven reoffending statistics")}, Ministry of Justice{pub("reoffending")}. Latest period {meta["reoffending_latest"] || ""}.</li>
          </ul>
          <p className="mt-3 text-[11px] text-muted-foreground">{meta["coverage"] || "England and Wales."} Checked {meta["checked"] || ""}. The tables refresh weekly and update when each publisher releases a new edition.</p>
          <p className="pt-2 text-sm text-muted-foreground">
            Words on this page, explained in the <a href="/glossary" className={LINK}>Glossary</a>: <a href="/glossary#recorded-crime" className={LINK}>police recorded crime</a>{" · "}<a href="/glossary#crime-survey" className={LINK}>Crime Survey</a>{" · "}<a href="/glossary#remand" className={LINK}>remand</a>{" · "}<a href="/glossary#caution" className={LINK}>caution and conviction</a>{" · "}<a href="/glossary#estimate" className={LINK}>estimates</a>{" · "}<a href="/glossary#financial-year" className={LINK}>financial year</a>.
          </p>
        </Panel>
      </div>
    </div>
  );
}
