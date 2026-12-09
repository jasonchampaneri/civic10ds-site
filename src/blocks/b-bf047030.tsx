import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Share2, Link2, Image as ImageIcon } from "lucide-react";

const ds = datasource.define({ kpis: "kpis", totals: "totals", funcs: "funcs", latest: "latest", meta: "meta" });

const kpiSelect = q.select({ id: "Metric ID", label: "Label", value: "Value", share: "Share of Total (%)", unit: "Unit", period: "Period", prior: "Prior Value", priorPeriod: "Prior Period", source: "Source", url: "Source Link" });
const totalSelect = q.select({ fy: "Financial Year", start: "Start Year", tme: "Total Managed Expenditure (£bn)", real: "TME Real Terms (£bn)", gdp: "TME Per Cent Of GDP", status: "Status" });
const latestSelect = q.select({ order: "Order", rank: "Rank", line: "Line", level: "Level", parent: "Parent", year: "Latest Year", latest: "Latest (£bn)", prevYear: "Previous Year", prev: "Previous (£bn)", chg: "Change (£bn)", chgPct: "Change (%)", share: "Share of TME (%)", realLatest: "Real Latest (£bn)", realChgPct: "Real Change (%)", gdp: "Per Cent Of GDP", baseYear: "Baseline Year", base: "Baseline (£bn)", chgBase: "Change Since Baseline (£bn)", chgBasePct: "Change Since Baseline (%)", realBase: "Real Baseline (£bn)", realChgBasePct: "Real Change Since Baseline (%)", source: "Source" });
const funcSelect = q.select({ basis: "Basis", order: "Order", line: "Line", level: "Level", parent: "Parent", unit: "Unit", y2003: "2003-04", y2004: "2004-05", y2005: "2005-06", y2006: "2006-07", y2007: "2007-08", y2008: "2008-09", y2009: "2009-10", y2010: "2010-11", y2011: "2011-12", y2012: "2012-13", y2013: "2013-14", y2014: "2014-15", y2015: "2015-16", y2016: "2016-17", y2017: "2017-18", y2018: "2018-19", y2019: "2019-20", y2020: "2020-21", y2021: "2021-22", y2022: "2022-23", y2023: "2023-24", y2024: "2024-25", y2025: "2025-26" });
const metaSelect = q.select({ key: "Key", value: "Value" });

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const fmt = (v: number) => nf(0, 0).format(v);

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}
const str = (v: unknown) => String(v ?? "").trim();
const clean = (v: unknown) => str(v).replace(/[\s,;:]+$/, "");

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
type Ser = { name: string; pts: TP[]; tone?: "primary" | "muted" | "dark"; color?: string; dash?: boolean };
const STROKE = { primary: "stroke-primary", muted: "stroke-muted-foreground", dark: "stroke-foreground" };
const FILL = { primary: "fill-primary", muted: "fill-muted-foreground", dark: "fill-foreground" };
const BG = { primary: "bg-primary", muted: "bg-muted-foreground", dark: "bg-foreground" };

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
          const tone = s.tone ?? "primary";
          const d = smoothPath(s.pts.map((p) => ({ px: x(p.x), py: y(p.v) })));
          return (
            <g key={s.name}>
              <path d={d} fill="none" className={s.color ? undefined : STROKE[tone]} stroke={s.color} strokeDasharray={s.dash ? "6 4" : undefined} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
              {!dense && s.pts.map((p) => <circle key={p.x} cx={x(p.x)} cy={y(p.v)} r={2.5} className={s.color ? undefined : FILL[tone]} fill={s.color} />)}
              {s.pts.length > 0 && <circle cx={x(s.pts[s.pts.length - 1].x)} cy={y(s.pts[s.pts.length - 1].v)} r={4.5} className={s.color ? undefined : FILL[tone]} fill={s.color} />}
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
      {series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><span className={"inline-block h-0.5 w-4 " + (s.color ? "" : BG[s.tone ?? "primary"])} style={s.color ? { backgroundColor: s.color } : undefined} />{s.name}</span>)}
    </div>
  );
}

type Lk = { t: string; h: string };
const INFO: { k: string; d: string; links: Lk[] }[] = [
  { k: "social protection", d: "Pensions and benefits for older people, people who are sick or disabled, families with children and people out of work, plus housing benefit and personal social services.", links: [{ t: "Welfare & Benefits", h: "/welfare-benefits" }] },
  { k: "health", d: "The NHS and other public health services: hospitals, GPs and community care, medicines, public health and medical research.", links: [{ t: "NHS & Adult Social Care", h: "/nhs-adult-social-care" }] },
  { k: "general public services", d: "Running central and local government, international services (including much of the UK's overseas aid) and interest on government debt.", links: [{ t: "Civil Service", h: "/civil-service-headcount-page" }] },
  { k: "education", d: "Schools, colleges, universities, student support and other education services.", links: [{ t: "Education & Schools", h: "/education-schools-page" }] },
  { k: "economic affairs", d: "Transport, support for business and enterprise, science and technology, employment schemes, and agriculture, fisheries and forestry.", links: [{ t: "Transport", h: "/transport-infrastructure-page" }, { t: "Business", h: "/business-page" }] },
  { k: "defence", d: "The armed forces, defence equipment and related spending, on the UN definition used in the Treasury tables (not the NATO definition).", links: [{ t: "Defence & Resilience", h: "/defence-resilience-page" }] },
  { k: "public order and safety", d: "Police, fire and rescue services, courts, prisons, and immigration and citizenship services.", links: [{ t: "Justice & Policing", h: "/justice-policing" }, { t: "Small Boats", h: "/small-boat-channel-crossings" }] },
  { k: "housing and community", d: "Housing development, community development, water supply and street lighting.", links: [{ t: "Council Directory", h: "/councils" }] },
  { k: "environment protection", d: "Waste collection and disposal, sewage and pollution control, and protecting nature and biodiversity.", links: [] },
  { k: "recreation, culture", d: "Sport, arts, museums, libraries, heritage and broadcasting.", links: [] },
];
const infoFor = (line: string) => { const s = line.toLowerCase(); return INFO.find((i) => s.indexOf(i.k) === 0) || null; };
const SUBNOTE: { k: string; n: string; l?: Lk }[] = [
  { k: "international services", n: "Includes much of the UK's overseas aid. Some aid, such as support for refugees in the UK, is counted in other areas.", l: { t: "UK Foreign Aid", h: "/international-aid-overseas-spend" } },
  { k: "debt interest", n: "Interest paid on government borrowing.", l: { t: "Key economic indicators", h: "/tax-fiscal-spending-key-economic-indicators-page" } },
  { k: "transport", n: "Roads, rail, buses and other transport.", l: { t: "Transport", h: "/transport-infrastructure-page" } },
];
const subNote = (line: string) => { const s = line.toLowerCase(); return SUBNOTE.find((i) => s.indexOf(i.k) >= 0) || null; };

function ExpandInfo({ r, kids, color }: { r: LRow; kids: LRow[]; color: string }) {
  const info = infoFor(r.line);
  return (
    <div className="space-y-3 text-[13px]">
      {info ? <p className="max-w-2xl leading-relaxed text-muted-foreground"><span className="font-semibold text-foreground">What it covers: </span>{info.d}</p> : null}
      {kids.length ? (
        <div className="space-y-2 border-l-2 pl-3" style={{ borderColor: color }}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Inside {clean(r.line)}</p>
          {kids.slice().sort((a, b) => (b.latest ?? 0) - (a.latest ?? 0)).map((k) => { const sn = subNote(k.line); return (
            <div key={k.line}>
              <div className="flex items-baseline justify-between gap-3"><span className="min-w-0">{clean(k.line)}</span><span className="shrink-0 font-semibold tabular-nums">{k.latest !== null ? bnF(k.latest) : "–"}<span className="font-normal text-muted-foreground">{k.share !== null ? " · " + nf(1, 1).format(k.share) + "%" : ""}</span></span></div>
              {sn ? <p className="mt-0.5 text-xs text-muted-foreground">{sn.n}{sn.l ? <> <a href={sn.l.h} className="font-medium text-primary underline underline-offset-2">{sn.l.t} →</a></> : null}</p> : null}
            </div>
          ); })}
        </div>
      ) : <p className="text-xs text-muted-foreground">The Treasury tables we use don't break this area down further yet.</p>}
      {info && info.links.length ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {info.links.map((l) => <a key={l.h} href={l.h} className="text-xs font-semibold text-primary underline underline-offset-2">More on the {l.t} page →</a>)}
        </div>
      ) : null}
    </div>
  );
}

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
  xTicks?: { x: number; label: string }[]; // lines: pts x = any increasing number (e.g. a timestamp), labelled at these ticks
  yFmt?: (v: number) => string;
  marker?: { x: number; y: number; label: string }; // e.g. same point last year
  legend?: { label: string; color: string; dashed?: boolean }[];
  table?: { head: string[]; rows: string[][]; hi?: number; align?: ("left" | "right")[] };
  foot: string; // "Source: X · detail" (used when source/status are not given)
  source?: string;
  status?: string; // e.g. "Official statistics · as at 28 Oct 2026 · provisional"
};
const SHARE_TOPIC = "Public spending";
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
    const n = Math.max(1, Math.min(spec.bars.length, Math.floor((bottom - top) / 24))); // 24px rows minimum so up to 10 bars fit under a two-line headline
    const bars = spec.bars.slice(0, n);
    const fs = n > 8 ? 20 : 22;
    const max = Math.max(1e-9, ...bars.map((b) => Math.abs(b.value)));
    const anyHi = bars.some((b) => b.hi);
    const rowH = (bottom - top) / bars.length;
    ctx.font = `700 ${fs}px ${F}`;
    const valW = Math.max(...bars.map((b) => ctx.measureText(b.text).width)) + 18;
    const longest = Math.max(...bars.map((b) => ctx.measureText(b.label).width));
    const stack = longest > 430 && rowH >= 60;
    const lw = stack ? 0 : Math.min(430, longest + 24);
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
    const nice = sNice(Math.min(0, ...all.map((p) => p.y)), Math.max(...all.map((p) => p.y)));
    ctx.font = `500 20px ${F}`;
    let tw = 0;
    for (let v = nice.min; v <= nice.max + nice.step / 2; v += nice.step) tw = Math.max(tw, ctx.measureText(fy2(v)).width);
    ctx.font = `700 22px ${F}`;
    const endW = Math.max(...spec.lines.map((s) => ctx.measureText(s.label).width)) + 24;
    const x0 = L + tw + 14;
    const x1 = R - Math.min(260, endW);
    const y0 = top + 18;
    const y1 = bottom - 32;
    const xt = spec.xTicks && spec.xTicks.length ? spec.xTicks : null;
    const nx = xl ? Math.max(1, xl.length - 1) : 365;
    const xsAll = spec.lines.flatMap((q) => q.pts.map((p) => p.x));
    const xmin = xt ? Math.min(...xsAll) : 0;
    const xmax = xt ? Math.max(...xsAll) : nx;
    const sx = (x: number) => x0 + ((x - xmin) / (xmax - xmin || 1)) * (x1 - x0);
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
    if (xt) {
      xt.forEach((t, i) => {
        ctx.textAlign = i === 0 ? "left" : i === xt.length - 1 ? "right" : "center";
        ctx.fillText(t.label, sx(t.x), bottom);
      });
      ctx.textAlign = "center";
    } else if (xl) {
      const every = Math.max(1, Math.ceil(xl.length / 8));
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

function CardHead({ title, share }: { title: string; share?: () => ShareSpec }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      {share ? <ShareMenu spec={share} /> : null}
    </div>
  );
}

function ChartCard({ title, big, sub, series, fmtTick, fmtTip, source, url, note, height, zero, accent, fit, shareId, shareTitle, head }: { head?: (last: TP) => string | undefined; shareId?: string; shareTitle?: string; fit?: boolean; accent?: string; title: string; big?: string; sub?: string; series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; source: string; url?: string; note?: string; height?: number; zero?: boolean }) {
  // share image: the same series the chart draws
  const spec = (): ShareSpec => {
    const ss = series.filter((s) => s.pts.length);
    const base = ss.length ? ss[0].pts : [];
    const n = Math.min(5, base.length);
    const ticks = Array.from(new Set(Array.from({ length: n }, (_, i) => Math.round((i * (base.length - 1)) / (n - 1 || 1))))).map((i) => ({ x: base[i].x, label: base[i].label }));
    const solid = ss.filter((s) => !s.dash).length;
    const range = base.length ? base[0].label + " to " + base[base.length - 1].label : "";
    return {
      id: shareId as string,
      title: shareTitle || title,
      topic: "Public spending",
      date: base.length ? base[base.length - 1].label : undefined,
      headline: head && base.length ? head(base[base.length - 1]) : undefined,
      subtitle: range + (big ? ". Latest: " + big + (sub ? " (" + sub + ")" : "") : ""),
      lines: ss.map((s) => ({ pts: s.pts.map((p) => ({ x: p.x, y: p.v })), color: s.color || GREEN, dashed: s.dash, label: s.dash ? s.name : (solid > 1 ? s.name + " " : "") + fmtTip(s.pts[s.pts.length - 1].v) })),
      xTicks: ticks,
      yFmt: fmtTick,
      foot: "Source: " + source + (range ? " · " + range : ""),
    };
  };
  return (
    <div data-share-id={shareId} className={(fit ? "flex flex-col" : "flex h-full flex-col") + " rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm"} style={{ borderTop: "4px solid " + (accent || GREEN) }}>
      <CardHead title={title} share={shareId ? spec : undefined} />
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
        {url ? <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{source}</a> : source}
      </BrandStrip>
    </div>
  );
}

// A closed section shows its title and a Show button, so the page stays short. It opens when tapped,
// or when a share link points at one of its charts.
function Section({ title, intro, children, closed, ids }: { title: string; intro?: string; children: React.ReactNode; closed?: boolean; ids?: string[] }) {
  const [open, setOpen] = useState(() => !closed || (typeof window !== "undefined" && (ids || []).includes(decodeURIComponent((window.location.hash || "").slice(1)))));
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
            {open ? "Hide" : "Show"}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }}><path d="M6 9l6 6 6-6" /></svg>
          </button>
        ) : null}
      </div>
      {open ? children : null}
    </section>
  );
}

function Panel({ title, children, foot, fit, share, shareId }: { title: string; children: React.ReactNode; foot?: React.ReactNode; fit?: boolean; share?: () => ShareSpec; shareId?: string }) {
  return (
    <div data-share-id={shareId} className={(fit ? "flex flex-col" : "flex h-full flex-col") + " rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm"} style={{ borderTop: "4px solid " + GREEN }}>
      <CardHead title={title} share={share} />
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

function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>;
}

function Pill({ on, onClick, children, color }: { on: boolean; onClick: () => void; children: React.ReactNode; color?: string }) {
  return (
    <button type="button" onClick={onClick} className={"rounded-full border px-3 py-1 text-xs font-medium transition-colors " + (on ? (color ? "text-white" : "border-primary bg-primary text-primary-foreground") : "bg-card text-muted-foreground hover:text-foreground")} style={on && color ? { backgroundColor: color, borderColor: color } : undefined}>{children}</button>
  );
}

/* ---------- spending page ---------- */
const bnF = (v: number) => (v < 0 ? "−" : "") + "£" + nf(1, 1).format(Math.abs(v)) + "bn";
const pctF = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + nf(1, 1).format(Math.abs(v)) + "%";
const fyShort = (s: string) => s.replace(/^(\d{4}) to \d{2}(\d{2})$/, "$1-$2");

const C = { green: "var(--c-ink)", charcoal: "var(--c-ink)", sage: "var(--c-s2)", lightSage: "var(--c-comp)", stone: "var(--c-comp)", stoneDark: "var(--c-muted)", brass: "var(--c-s3)", grey: "var(--c-comp)" };
const PALETTE = [C.green, C.charcoal, C.sage, C.lightSage, C.stoneDark];
const YEARS = ["2003-04", "2004-05", "2005-06", "2006-07", "2007-08", "2008-09", "2009-10", "2010-11", "2011-12", "2012-13", "2013-14", "2014-15", "2015-16", "2016-17", "2017-18", "2018-19", "2019-20", "2020-21", "2021-22", "2022-23", "2023-24", "2024-25", "2025-26"];
const YKEYS = YEARS.map((y) => "y" + y.slice(0, 4));

type Basis = "cash" | "real" | "gdp";
const BASIS_NAME: Record<Basis, string> = { cash: "Cash terms", real: "Real terms", gdp: "Per cent of GDP" };
const BASIS_LABEL: Record<Basis, string> = { cash: "Cash", real: "Today's prices", gdp: "Share of GDP" };

function SpendCard({ lead, accent, label, value, prior, priorPeriod, period, note, source, url, shareId, shareTitle, shareNote }: { lead?: boolean; accent?: string; label: string; value: number | null; prior: number | null; priorPeriod: string; period: string; note?: string; source: string; url: string; shareId?: string; shareTitle?: string; shareNote?: string }) {
  const c = value !== null && prior !== null ? value - prior : null;
  const p = c !== null && prior ? (c / prior) * 100 : null;
  const spec = (): ShareSpec => {
    const when = fyShort(period.replace("Financial year ", ""));
    const prevWhen = fyShort(priorPeriod.replace("Financial year ", ""));
    const fig = value !== null ? "£" + nf(1, 1).format(value) + "bn" : "";
    let headline: string | undefined = fig && when ? (shareTitle || label) + " was " + fig + " in " + when : undefined;
    if (headline && c !== null && p !== null && prevWhen) headline += c === 0 ? ", the same as " + prevWhen : ", " + (c > 0 ? "up " : "down ") + nf(1, 1).format(Math.abs(p)) + "% on " + prevWhen;
    if (headline && headline.length > 95) headline = (shareTitle || label) + " was " + fig + " in " + when;
    return {
      id: shareId as string,
      title: shareTitle || label,
      topic: "Public spending",
      date: when || undefined,
      headline,
      change: c !== null && p !== null ? (c > 0 ? "▲ " : c < 0 ? "▼ " : "• ") + pctF(p) + " (" + (c >= 0 ? "+" : "−") + "£" + nf(1, 1).format(Math.abs(c)) + "bn) vs " + prevWhen : undefined,
      subtitle: when,
      figure: "£" + (value !== null ? nf(1, 1).format(value) : "–") + "bn",
      figureNote: shareNote !== undefined ? shareNote : note || "",
      foot: "Source: " + source + (when ? " · " + when + ", cash amounts" : ""),
    };
  };
  return (
    <div data-share-id={shareId} className={"flex h-full flex-col rounded-[22px] border border-t-4 border-t-primary bg-card p-5 text-card-foreground shadow-sm" + (lead ? " c10-lead" : "")} style={accent && !lead ? { borderTopColor: accent } : undefined}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          {shareId ? <div className="-my-2.5 -mr-2"><ShareMenu spec={spec} /></div> : null}
        </div>
        <p className="mt-2.5 whitespace-nowrap text-[1.7rem] font-bold leading-none tracking-tight tabular-nums">
          £{value !== null ? nf(1, 1).format(value) : "–"}
          <span className="text-base font-semibold text-muted-foreground">bn</span>
        </p>
        {c !== null && p !== null ? (
          <p className="mt-2 text-[13px] font-medium text-muted-foreground">
            <span className="text-xs">{c > 0 ? "▲" : c < 0 ? "▼" : "•"} </span>
            {pctF(p)} ({c >= 0 ? "+" : "−"}£{nf(1, 1).format(Math.abs(c))}bn)
            <span className="font-normal"> vs {fyShort(priorPeriod.replace("Financial year ", ""))}</span>
          </p>
        ) : <p className="mt-2 h-4" />}
        {note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{note}</p> : null}
      </div>
      <BrandStrip compact dark={lead}>
        <p>{fyShort(period.replace("Financial year ", ""))} · {url ? <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{source}</a> : source}</p>
      </BrandStrip>
    </div>
  );
}

type LRow = { order: number; line: string; level: string; parent: string; latest: number | null; prev: number | null; chgPct: number | null; share: number | null; realChgPct: number | null; gdp: number | null; base: number | null; chgBase: number | null; chgBasePct: number | null; realBase: number | null; realLatest: number | null; realChgBasePct: number | null; year: string; baseYear: string };
const COLS: { key: keyof LRow; label: string; num: boolean; hide?: boolean }[] = [
  { key: "line", label: "Spending", num: false },
  { key: "latest", label: "Latest", num: true },
  { key: "chgPct", label: "On last year", num: true },
  { key: "chgBasePct", label: "Since baseline", num: true, hide: true },
  { key: "realChgBasePct", label: "Since baseline, today's prices", num: true, hide: true },
  { key: "share", label: "Share of total", num: true },
];

function FuncRow({ r, kids, color, max }: { r: LRow; kids: LRow[]; color: string; max: number }) {
  const [open, setOpen] = useState(false);
  const label = clean(r.line);
  return (
    <div>
      {kids.length ? (
        <button type="button" onClick={() => setOpen(!open)} className="block w-full text-left" aria-expanded={open}>
          <HBar color={color} label={<span><span className="mr-1 text-xs text-muted-foreground">{open ? "▾" : "▸"}</span>{label}</span>} value={r.latest ?? 0} max={max} text={bnF(r.latest ?? 0)} sub={r.share !== null ? "· " + nf(1, 1).format(r.share) + "%" : undefined} />
        </button>
      ) : (
        <HBar color={color} label={label} value={r.latest ?? 0} max={max} text={bnF(r.latest ?? 0)} sub={r.share !== null ? "· " + nf(1, 1).format(r.share) + "%" : undefined} />
      )}
      {open && kids.length ? (
        <div className="mt-2 space-y-2 border-l-2 pl-3" style={{ borderColor: color }}>
          {kids.map((k) => <HBar key={k.line} small color={color} label={clean(k.line)} value={k.latest ?? 0} max={Math.max(...kids.map((z) => Math.abs(z.latest ?? 0)), 1)} text={bnF(k.latest ?? 0)} sub={k.chgPct !== null ? "· " + pctF(k.chgPct) : undefined} />)}
        </div>
      ) : null}
    </div>
  );
}

const poundF = (v: number) => "£" + (Math.abs(v) >= 100 ? nf(0, 0).format(v) : Math.abs(v - Math.round(v)) < 0.005 ? nf(0, 0).format(v) : nf(2, 2).format(v));
const PRESETS = [1000, 10000, 30000];

function SplitNumber({ rows, total, adj, debt, colorOf, year, srcName, srcUrl }: { rows: LRow[]; total: number; adj: number | null; debt: { value: number | null; share: number | null } | null; colorOf: Record<string, string>; year: string; srcName: string; srcUrl: string }) {
  const [raw, setRaw] = useState<string>("10,000");
  const amount = useMemo(() => { const n = parseFloat(raw.replace(/[^0-9.]/g, "")); return isFinite(n) && n > 0 ? Math.min(n, 1e12) : 0; }, [raw]);
  const shareOf = (r: LRow) => (total ? (r.latest ?? 0) / total : r.share !== null ? r.share / 100 : 0);
  const debtShare = debt ? (debt.value !== null && total ? debt.value / total : debt.share !== null ? debt.share / 100 : null) : null;
  const max = rows.length ? Math.max(...rows.map((r) => shareOf(r))) : 1;
  const hasAdj = rows.some((r) => /accounting/i.test(r.line));
  const rest = hasAdj ? 0 : adj !== null && total ? adj / total : 1 - rows.reduce((a, r) => a + shareOf(r), 0);
  return (
    <div className="rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm">
      <div className="mb-3"><CardHead title="Split Your Own Number" /></div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0">
          <label htmlFor="split-amount" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Amount in pounds</label>
          <div className="mt-1 flex items-center rounded-lg border bg-background px-3 focus-within:ring-2 focus-within:ring-primary">
            <span className="text-lg font-semibold text-muted-foreground">£</span>
            <input id="split-amount" inputMode="decimal" value={raw} onChange={(e) => setRaw(e.target.value)} className="w-40 min-w-0 bg-transparent px-1.5 py-2 text-lg font-bold tabular-nums outline-none" aria-describedby="split-help" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pb-1">
          {PRESETS.map((p) => <Pill key={p} on={amount === p} onClick={() => setRaw(nf(0, 0).format(p))}>£{nf(0, 0).format(p)}</Pill>)}
        </div>
      </div>
      <p id="split-help" className="mt-2 text-xs text-muted-foreground">Type what you paid in tax, or any number you like.</p>
      {amount > 0 ? (
        <div className="mt-4 space-y-2.5">
          {rows.map((r) => {
            const s = shareOf(r);
            const isGps = /^general public/i.test(r.line);
            return (
              <div key={r.line}>
                <HBar color={colorOf[r.line] || C.grey} label={clean(r.line)} value={s} max={max || 1} text={poundF(amount * s)} sub={"· " + nf(1, 1).format(s * 100) + "%"} />
                {/accounting/i.test(r.line) ? <p className="mt-0.5 text-[11px] text-muted-foreground">The Treasury's own line, which makes the functions add up to the total.</p> : null}
                {isGps && debtShare !== null ? (
                  <div className="mt-1.5 border-l-2 pl-3" style={{ borderColor: C.brass }}>
                    <HBar small color={C.brass} label="of which debt interest" value={debtShare} max={max || 1} text={poundF(amount * debtShare)} sub={"· " + nf(1, 1).format(debtShare * 100) + "%"} />
                  </div>
                ) : null}
              </div>
            );
          })}
          {rest > 0.0005 ? (
            <div>
              <HBar color={C.grey} label="Accounting adjustments" value={rest} max={max || 1} text={poundF(amount * rest)} sub={"· " + nf(1, 1).format(rest * 100) + "%"} />
              <p className="mt-0.5 text-[11px] text-muted-foreground">The Treasury's own line, which makes the functions add up to the total.</p>
            </div>
          ) : null}
        </div>
      ) : <p className="mt-4 text-sm text-muted-foreground">Enter an amount above to see how it splits.</p>}
      <div className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
        Illustrative. Your amount is split in the same proportions as all public spending in {year}, so the lines add up to your amount (allow for rounding). Taxes are not tied to particular spending, and part of spending is paid for by borrowing. Debt interest sits inside General public services, as the Treasury reports it. Source: {srcUrl ? <a href={srcUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{srcName}</a> : srcName}.
      </div>
    </div>
  );
}

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Where the Government's Money Goes" });
  const subtitle = useTextSetting({ name: "subtitle", label: "Section subtitle", initialValue: "Every figure here comes from the Treasury's Public Expenditure Statistical Analyses. Amounts are cash amounts unless you choose today's prices or share of GDP." });

  const kQ = useAll(useRecords({ from: ds.kpis, select: kpiSelect, count: 100 }));
  const tQ = useAll(useRecords({ from: ds.totals, select: totalSelect, count: 100 }));
  const lQ = useAll(useRecords({ from: ds.latest, select: latestSelect, count: 100 }));
  const fQ = useAll(useRecords({ from: ds.funcs, select: funcSelect, count: 100 }));
  const metaQ = useAll(useRecords({ from: ds.meta, select: metaSelect, count: 100 }));

  const loading = !(kQ.ready && tQ.ready && lQ.ready && fQ.ready && metaQ.ready) && !(kQ.failed || tQ.failed || lQ.failed || fQ.failed || metaQ.failed);
  const failed = kQ.failed || tQ.failed || lQ.failed || fQ.failed || metaQ.failed;

  const meta = useMemo(() => { const m: Record<string, string> = {}; metaQ.rows.forEach((r) => { m[str(r.key)] = str(r.value); }); return m; }, [metaQ.rows]);
  const kp = useMemo(() => { const m: Record<string, any> = {}; kQ.rows.forEach((r) => { m[str(r.id)] = { label: str(r.label), value: toNum(r.value), prior: toNum(r.prior), period: str(r.period), priorPeriod: str(r.priorPeriod), source: str(r.source), url: str(r.url), share: toNum(r.share), unit: str(r.unit) }; }); return m; }, [kQ.rows]);

  const totals = useMemo(() => tQ.rows.map((r) => ({ fy: str(r.fy), start: toNum(r.start), tme: toNum(r.tme), real: toNum(r.real), gdp: toNum(r.gdp), status: str(r.status) })).filter((r) => r.fy && r.start !== null).sort((a, b) => (a.start as number) - (b.start as number)), [tQ.rows]);

  const lrows: LRow[] = useMemo(() => lQ.rows.map((r) => ({ order: toNum(r.order) ?? 999, line: str(r.line), level: str(r.level), parent: str(r.parent), latest: toNum(r.latest), prev: toNum(r.prev), chgPct: toNum(r.chgPct), share: toNum(r.share), realChgPct: toNum(r.realChgPct), gdp: toNum(r.gdp), base: toNum(r.base), chgBase: toNum(r.chgBase), chgBasePct: toNum(r.chgBasePct), realBase: toNum(r.realBase), realLatest: toNum(r.realLatest), realChgBasePct: toNum(r.realChgBasePct), year: str(r.year), baseYear: str(r.baseYear) })).filter((r) => r.line), [lQ.rows]);
  const funcsL = useMemo(() => lrows.filter((r) => r.level === "Function").sort((a, b) => (b.latest ?? 0) - (a.latest ?? 0)), [lrows]);
  const colorOf = useMemo(() => { const m: Record<string, string> = {}; lrows.filter((r) => r.level === "Function").sort((a, b) => a.order - b.order).forEach((r, i) => { const s = r.line.toLowerCase(); m[r.line] = s.indexOf("accounting") === 0 ? C.grey : C.green; }); return m; }, [lrows]);
  const totalRow = useMemo(() => lrows.filter((r) => r.level === "Total").find((r) => /managed/i.test(r.line)) || lrows.filter((r) => r.level === "Total")[0], [lrows]);
  const adjRow = useMemo(() => lrows.find((r) => r.level === "Total" && /accounting adjust/i.test(r.line)) || null, [lrows]);
  const [openLines, setOpenLines] = useState<string[]>([]);
  const toggleLine = (n: string) => setOpenLines((prev) => (prev.indexOf(n) >= 0 ? prev.filter((x) => x !== n) : prev.concat([n])));
  const debtRow = useMemo(() => lrows.find((r) => r.level === "Sub-function" && /debt interest/i.test(r.line)) || null, [lrows]);
  const latestYear = (totalRow && totalRow.year) || meta["Latest Outturn Year"] || "";
  const baseYear = (totalRow && totalRow.baseYear) || meta["Baseline Year"] || "2023-24";

  const [basis, setBasis] = useState<Basis>("cash");
  const [sel, setSel] = useState<string[]>(["Social protection", "Health", "Education", "Defence"]);
  const [subPick, setSubPick] = useState<string>("");

  const fRows = useMemo(() => fQ.rows.map((r) => ({ basis: str(r.basis), order: toNum(r.order) ?? 999, line: str(r.line), level: str(r.level), parent: str(r.parent), vals: YKEYS.map((k) => toNum(r[k])) })), [fQ.rows]);
  const funcNames = useMemo(() => Array.from(new Set(fRows.filter((r) => r.basis === "Cash terms" && r.level === "Function").sort((a, b) => a.order - b.order).map((r) => r.line))), [fRows]);
  const subRows = useMemo(() => fRows.filter((r) => r.basis === "Cash terms" && r.level === "Sub-function").sort((a, b) => a.order - b.order), [fRows]);
  const findRow = (name: string) => fRows.find((r) => r.basis === BASIS_NAME[basis] && r.line === name);
  const toggle = (n: string) => setSel(sel.indexOf(n) >= 0 ? sel.filter((s) => s !== n) : sel.concat([n]));
  const trendSeries: Ser[] = sel.map((n, i) => {
    const r = findRow(n);
    const pts: TP[] = r ? r.vals.map((v, j) => ({ x: j, label: YEARS[j], v: v as number })).filter((p) => p.v !== null && p.v !== undefined) : [];
    return { name: clean(n), pts, color: PALETTE[i % PALETTE.length] };
  }).filter((s) => s.pts.length > 1);

  const unitTick = (v: number) => (basis === "gdp" ? nf(0, 1).format(v) + "%" : "£" + fmt(v) + "bn");
  const unitTip = (v: number) => (basis === "gdp" ? nf(1, 1).format(v) + "% of GDP" : bnF(v));

  const outturn = totals.filter((t) => t.status === "Outturn");
  const forecast = totals.filter((t) => t.status !== "Outturn");
  const valOf = (t: { tme: number | null; real: number | null; gdp: number | null }) => (basis === "cash" ? t.tme : basis === "real" ? t.real : t.gdp);
  const tPts = (arr: typeof totals): TP[] => arr.map((t) => ({ x: t.start as number, label: t.fy, v: valOf(t) as number })).filter((p) => p.v !== null && p.v !== undefined);
  const outPts = tPts(outturn);
  const fcPts = forecast.length && outPts.length ? [outPts[outPts.length - 1]].concat(tPts(forecast)) : [];
  const totalSeries: Ser[] = [{ name: "Outturn", pts: outPts }].concat(fcPts.length > 1 ? [{ name: "Treasury forecast", pts: fcPts, dash: true, color: C.stoneDark } as Ser] : []);

  const srcName = (kp["spend_tme"] && kp["spend_tme"].source) || "HM Treasury, Public Expenditure Statistical Analyses";
  const srcUrl = (kp["spend_tme"] && kp["spend_tme"].url) || meta["Source Link"] || "https://www.gov.uk/government/collections/public-expenditure-statistical-analyses-pesa";
  const kTme = kp["spend_tme"], kGdp = kp["spend_tme_gdp"], kSoc = kp["spend_social"], kHea = kp["spend_health"], kEdu = kp["spend_education"], kDef = kp["spend_defence"], kDebt = kp["spend_debt"];

  const maxFunc = funcsL.length ? Math.max(...funcsL.map((r) => Math.abs(r.latest ?? 0))) : 1;
  const baseList = funcsL.filter((r) => r.chgBase !== null).slice().sort((a, b) => (b.chgBase ?? 0) - (a.chgBase ?? 0));
  const maxBase = baseList.length ? Math.max(...baseList.map((r) => Math.abs(r.chgBase ?? 0))) : 1;
  const chosenSub = subRows.find((r) => r.parent + "|" + r.line === subPick);

  const [sortKey, setSortKey] = useState<keyof LRow>("latest");
  const [sortDir, setSortDir] = useState<1 | -1>(-1);
  const [lvl, setLvl] = useState<string>("Function");
  const [find, setFind] = useState<string>("");
  const shown = useMemo(() => {
    const f = find.trim().toLowerCase();
    const out = lrows.filter((r) => (r.level === "Function" || r.level === "Sub-function") && (lvl === "All" || r.level === lvl) && (!f || r.line.toLowerCase().indexOf(f) >= 0));
    out.sort((a, b) => {
      const x = a[sortKey], y = b[sortKey];
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return (typeof x === "string" ? (x as string).localeCompare(y as string) : (x as number) - (y as number)) * sortDir;
    });
    return out;
  }, [lrows, lvl, find, sortKey, sortDir]);
  const onSort = (k: keyof LRow) => { if (k === sortKey) setSortDir(sortDir === 1 ? -1 : 1); else { setSortKey(k); setSortDir(k === "line" ? 1 : -1); } };

  const notes = useMemo(() => Object.keys(meta).filter((k) => /^Table 4\.\d note/i.test(k)).map((k) => k + ": " + meta[k]), [meta]);
  const latestLabel = latestYear;
  const baseLabel = baseYear;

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

  return (
    <div ref={rootRef} className="container py-8 md:py-10">
      <div className="content space-y-12">
        <div>
          <style>{C10_CSS}</style>
          <Eyebrow>Spending</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}</div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        )}
        {!loading && failed && <p className="rounded-[22px] border p-6 text-sm text-muted-foreground">The spending figures could not be loaded just now. Please try again shortly.</p>}

        {!loading && !failed && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {kTme && <SpendCard lead shareId="total-spending-kpi" shareTitle="Total UK public spending" label="Total spending" value={kTme.value} prior={kTme.prior} priorPeriod={kTme.priorPeriod} period={kTme.period} note={kGdp && kGdp.value !== null ? nf(1, 1).format(kGdp.value) + "% of GDP. Total managed expenditure: everything the public sector spends." : "Total managed expenditure: everything the public sector spends."} source={kTme.source} url={kTme.url} />}
              {kSoc && <SpendCard shareId="social-protection" shareTitle="UK public spending on social protection" accent={C.green} label="Social protection" value={kSoc.value} prior={kSoc.prior} priorPeriod={kSoc.priorPeriod} period={kSoc.period} note={kSoc.share !== null ? nf(1, 1).format(kSoc.share) + "% of the total." : undefined} source={kSoc.source} url={kSoc.url} />}
              {kHea && <SpendCard shareId="health" shareTitle="UK public spending on health" accent={C.green} label="Health" value={kHea.value} prior={kHea.prior} priorPeriod={kHea.priorPeriod} period={kHea.period} note={kHea.share !== null ? nf(1, 1).format(kHea.share) + "% of the total." : undefined} source={kHea.source} url={kHea.url} />}
              {kEdu && <SpendCard shareId="education" shareTitle="UK public spending on education" accent={C.green} label="Education" value={kEdu.value} prior={kEdu.prior} priorPeriod={kEdu.priorPeriod} period={kEdu.period} note={kEdu.share !== null ? nf(1, 1).format(kEdu.share) + "% of the total." : undefined} source={kEdu.source} url={kEdu.url} />}
              {kDef && <SpendCard shareId="defence" shareTitle="UK public spending on defence" shareNote={kDef.share !== null ? nf(1, 1).format(kDef.share) + "% of the total. UN (COFOG) definition, not the NATO one." : "UN (COFOG) definition, not the NATO one."} accent={C.green} label="Defence" value={kDef.value} prior={kDef.prior} priorPeriod={kDef.priorPeriod} period={kDef.period} note={kDef.share !== null ? nf(1, 1).format(kDef.share) + "% of the total. UN definition, see the notes." : undefined} source={kDef.source} url={kDef.url} />}
            </div>

            <Section closed ids={["total-spending", "compared-with-baseline"]} title="Total Spending Over Time" intro={"Total managed expenditure each financial year since 1985-86. Choose cash amounts, today's prices (adjusted for inflation to 2025-26 price levels) or spending as a share of the economy. Dashed line is the Treasury's forecast."}>
              <div className="flex flex-wrap items-center gap-2 rounded-[22px] border bg-card p-4 text-sm shadow-sm">
                <span className="mr-1 font-medium">Show</span>
                {(["cash", "real", "gdp"] as Basis[]).map((b) => <Pill key={b} on={basis === b} onClick={() => setBasis(b)}>{BASIS_LABEL[b]}</Pill>)}
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="md:col-span-2">
                  <ChartCard shareId="total-spending" shareTitle={"UK public spending (total managed expenditure), " + BASIS_LABEL[basis].toLowerCase()} zero head={(p) => "UK public spending was " + unitTip(p.v) + " in " + p.label + (basis === "real" ? ", in today's prices" : "")} title={"Total managed expenditure, " + BASIS_LABEL[basis].toLowerCase()} big={outPts.length ? unitTip(outPts[outPts.length - 1].v) : undefined} sub={latestLabel} series={totalSeries} fmtTick={unitTick} fmtTip={unitTip} source={srcName} url={srcUrl} note={basis === "real" ? "Adjusted to 2025-26 prices using ONS GDP deflators." : basis === "cash" ? "Cash amounts, not adjusted for inflation." : "Spending as a share of gross domestic product."} />
                </div>
                <Panel shareId="compared-with-baseline" share={totalRow && totalRow.latest !== null && totalRow.base !== null ? () => ({ id: "compared-with-baseline", title: "UK public spending: " + latestLabel + " compared with " + baseLabel, topic: "Public spending", date: latestLabel, headline: totalRow.chgBasePct !== null ? "UK public spending was " + bnF(totalRow.latest as number) + " in " + latestLabel + ", " + (totalRow.chgBasePct >= 0 ? "up " : "down ") + nf(1, 1).format(Math.abs(totalRow.chgBasePct)) + "% on " + baseLabel + " in cash terms" : undefined, change: totalRow.chgBase !== null && totalRow.chgBasePct !== null ? (totalRow.chgBase >= 0 ? "▲ +" : "▼ −") + bnF(Math.abs(totalRow.chgBase)) + " (" + pctF(totalRow.chgBasePct) + ") since " + baseLabel + ", cash" : undefined, subtitle: (totalRow.chgBase !== null && totalRow.chgBasePct !== null ? "Change, cash terms: " + (totalRow.chgBase >= 0 ? "+" : "−") + bnF(Math.abs(totalRow.chgBase)) + " (" + pctF(totalRow.chgBasePct) + ")." : "") + (totalRow.realChgBasePct !== null ? " In today's prices the change is " + pctF(totalRow.realChgBasePct) + "." : ""), bars: [{ label: baseLabel, value: totalRow.base as number, text: bnF(totalRow.base as number) }, { label: latestLabel, value: totalRow.latest as number, text: bnF(totalRow.latest as number), hi: true }], foot: "Source: " + srcName + " · cash amounts, not adjusted for inflation" }) : undefined} title={"Compared with " + baseLabel} foot={<span>{srcName}. {baseLabel} was the last full financial year before the July 2024 general election.</span>}>
                  {totalRow && totalRow.latest !== null && totalRow.base !== null ? (
                    <>
                      <div><p className="text-xs text-muted-foreground">{baseLabel}</p><p className="text-2xl font-bold tabular-nums">{bnF(totalRow.base)}</p></div>
                      <div><p className="text-xs text-muted-foreground">{latestLabel}</p><p className="text-2xl font-bold tabular-nums">{bnF(totalRow.latest)}</p></div>
                      {totalRow.chgBase !== null && totalRow.chgBasePct !== null ? <div><p className="text-xs text-muted-foreground">Change, cash terms</p><p className="text-2xl font-bold tabular-nums">{totalRow.chgBase >= 0 ? "+" : "−"}{bnF(Math.abs(totalRow.chgBase))} <span className="text-base font-semibold text-muted-foreground">({pctF(totalRow.chgBasePct)})</span></p></div> : null}
                      {totalRow.realChgBasePct !== null ? <Note>In today's prices the change is {pctF(totalRow.realChgBasePct)}.</Note> : null}
                    </>
                  ) : <Note>Comparison not available.</Note>}
                </Panel>
              </div>
            </Section>

            <Section title="Where the Money Goes" intro={"Spending by function of government, " + latestLabel + ", largest first, and how each has changed since " + baseLabel + ". Click a function with an arrow to see what is inside it."}>
              <div className="grid gap-4 md:grid-cols-2">
                <Panel shareId="by-function" share={() => ({ id: "by-function", title: "Where UK public money goes, " + latestLabel, topic: "Public spending", date: latestLabel, headline: funcsL.length && funcsL[0].latest ? clean(funcsL[0].line) + " is the biggest area of UK public spending, at " + bnF(funcsL[0].latest) : undefined, subtitle: (totalRow && totalRow.latest !== null ? "Total managed expenditure " + bnF(totalRow.latest) + ". " : "") + "Cash amounts, by function of government." + (funcsL.length > 10 ? " Largest 10 of " + funcsL.length + "." : ""), bars: funcsL.slice(0, 10).map((r, i) => ({ label: clean(r.line), value: r.latest ?? 0, text: bnF(r.latest ?? 0), hi: i === 0 })), foot: "Source: " + srcName + " · " + latestLabel + ", cash amounts" + (funcsL.length > 10 ? ", largest 10 of " + funcsL.length + " areas" : "") })} title={"Spending by function, " + latestLabel} foot={<span>{srcName}. Cash amounts. Accounting adjustments are the Treasury's own line and make the functions add up to the total.</span>}>
                  {funcsL.map((r) => <FuncRow key={r.line} r={r} kids={lrows.filter((k) => k.level === "Sub-function" && k.parent === r.line)} color={colorOf[r.line] || C.grey} max={maxFunc} />)}
                  {adjRow && adjRow.latest !== null ? (
                    <div>
                      <HBar color={C.grey} label="Accounting adjustments" value={adjRow.latest} max={maxFunc} text={bnF(adjRow.latest)} sub={adjRow.share !== null ? "· " + nf(1, 1).format(adjRow.share) + "%" : undefined} />
                      <p className="mt-0.5 text-[11px] text-muted-foreground">The Treasury's own line, which makes the functions add up to the total.</p>
                    </div>
                  ) : null}
                  {totalRow && totalRow.latest !== null ? (
                    <div className="flex items-baseline justify-between gap-3 border-t pt-2.5 text-sm font-semibold">
                      <span>Total managed expenditure</span>
                      <span className="tabular-nums">{bnF(totalRow.latest)} <span className="font-normal text-muted-foreground">· 100%</span></span>
                    </div>
                  ) : null}
                </Panel>
                <Panel shareId="change-since-baseline" share={() => ({ id: "change-since-baseline", title: "Change in UK public spending since " + baseLabel, topic: "Public spending", date: baseLabel + " to " + latestLabel, headline: baseList.length && (baseList[0].chgBase ?? 0) > 0 ? clean(baseList[0].line) + " rose the most since " + baseLabel + ", up " + bnF(baseList[0].chgBase ?? 0) : undefined, subtitle: "Cash terms, " + baseLabel + " to " + latestLabel + ", by function of government." + (baseList.length > 10 ? " 10 largest rises shown." : ""), bars: baseList.slice(0, 10).map((r, i) => ({ label: clean(r.line), value: Math.abs(r.chgBase ?? 0), text: (r.chgBase ?? 0) >= 0 ? "+" + bnF(r.chgBase ?? 0) : bnF(r.chgBase ?? 0), hi: i === 0 && (r.chgBase ?? 0) > 0, color: (r.chgBase ?? 0) < 0 ? SV.stone : undefined })), foot: "Source: " + srcName + " · cash amounts" + (baseList.length > 10 ? ", 10 largest rises of " + baseList.length + " areas" : "") })} title={"Change since " + baseLabel} foot={<span>Cash terms, {baseLabel} to {latestLabel}. Percentages in brackets are the cash change.</span>}>
                  {baseList.map((r) => <HBar key={r.line} color={colorOf[r.line] || C.grey} label={clean(r.line)} value={r.chgBase ?? 0} max={maxBase || 1} text={(r.chgBase ?? 0) >= 0 ? "+" + bnF(r.chgBase ?? 0) : bnF(r.chgBase ?? 0)} sub={r.chgBasePct !== null ? "(" + pctF(r.chgBasePct) + ")" : undefined} />)}
                </Panel>
              </div>
              {kDebt && kDebt.value !== null ? (
                <div data-share-id="debt-interest" className="flex items-start gap-2 rounded-[22px] border border-l-4 bg-card p-4 text-sm shadow-sm" style={{ borderLeftColor: C.brass }}>
                  <p className="min-w-0 flex-1"><span className="font-semibold">Debt interest:</span> the public sector paid {bnF(kDebt.value)} in interest on its debt in {fyShort((kDebt.period || "").replace("Financial year ", ""))}{kDebt.prior !== null ? ", compared with " + bnF(kDebt.prior) + " the year before" : ""}. It sits inside General public services{kDebt.share !== null ? " and is " + nf(1, 1).format(kDebt.share) + "% of total spending" : ""}.</p>
                  <div className="-my-2 -mr-2 shrink-0"><ShareMenu spec={() => ({ id: "debt-interest", title: "UK debt interest, " + fyShort((kDebt.period || "").replace("Financial year ", "")), subtitle: "Interest the public sector paid on its debt", figure: bnF(kDebt.value), figureNote: (kDebt.prior !== null ? "Compared with " + bnF(kDebt.prior) + " the year before." : "") + (kDebt.share !== null ? " " + nf(1, 1).format(kDebt.share) + "% of total spending. It sits inside General public services." : ""), foot: "Source: " + srcName })} /></div>
                </div>
              ) : null}
            </Section>

            {funcsL.length && totalRow && totalRow.latest ? (
              <Section closed title="Split Your Own Number" intro={"Type an amount and see it split the way the Treasury splits all public spending in " + latestLabel + ", every line named and nothing left as “other”."}>
                <SplitNumber rows={funcsL} total={totalRow.latest} adj={adjRow ? adjRow.latest : null} debt={kDebt ? { value: kDebt.value, share: kDebt.share } : null} colorOf={colorOf} year={latestLabel} srcName={srcName} srcUrl={srcUrl} />
              </Section>
            ) : null}

            <Section closed ids={["by-area"]} title="How Each Area Has Changed Since 2003-04" intro="Pick one or more areas to compare. You can also add a sub-function such as debt interest. Use the buttons above to switch between cash amounts, today's prices and share of GDP.">
              <div className="flex flex-wrap items-center gap-2 rounded-[22px] border bg-card p-4 text-sm shadow-sm">
                <span className="mr-1 font-medium">Show</span>
                {(["cash", "real", "gdp"] as Basis[]).map((b) => <Pill key={b} on={basis === b} onClick={() => setBasis(b)}>{BASIS_LABEL[b]}</Pill>)}
              </div>
              <div className="flex flex-wrap gap-2">
                {funcNames.map((n) => <Pill key={n} on={sel.indexOf(n) >= 0} onClick={() => toggle(n)} color={sel.indexOf(n) >= 0 ? PALETTE[sel.indexOf(n) % PALETTE.length] : C.green}>{clean(n)}</Pill>)}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label htmlFor="spend-sub" className="font-medium">Add a sub-function</label>
                <select id="spend-sub" value={subPick} onChange={(e) => { const v = e.target.value; setSubPick(v); const row = subRows.find((r) => r.parent + "|" + r.line === v); if (row && sel.indexOf(row.line) < 0) setSel(sel.concat([row.line])); }} className="min-w-0 max-w-full rounded-lg border bg-background px-3 py-1.5 text-sm">
                  <option value="">Choose one</option>
                  {subRows.map((r) => <option key={r.parent + "|" + r.line} value={r.parent + "|" + r.line}>{clean(r.line)} ({clean(r.parent)})</option>)}
                </select>
                {chosenSub ? <span className="text-xs text-muted-foreground">Added {clean(chosenSub.line)}.</span> : null}
                {sel.length ? <button type="button" onClick={() => { setSel([]); setSubPick(""); }} className="text-xs underline underline-offset-2 text-muted-foreground hover:text-foreground">Clear All</button> : null}
              </div>
              {trendSeries.length ? (
                <ChartCard shareId="by-area" shareTitle={"UK public spending by area, " + BASIS_LABEL[basis].toLowerCase()} fit title={"Spending by area, " + BASIS_LABEL[basis].toLowerCase()} series={trendSeries} fmtTick={unitTick} fmtTip={unitTip} source={srcName} url={srcUrl} height={260} note={basis === "real" ? "Adjusted to 2025-26 prices using ONS GDP deflators." : basis === "cash" ? "Cash amounts, not adjusted for inflation." : "Each area as a share of gross domestic product."} />
              ) : <p className="rounded-[22px] border p-6 text-sm text-muted-foreground">Choose at least one area above to draw the chart.</p>}
            </Section>

            <Section closed title="Every Line, Ranked" intro={"Each function and sub-function the Treasury reports, with " + latestLabel + " spending, the change on the year before and the change since " + baseLabel + ". Click a heading to sort, or click an area to see what it covers."}>
              <div className="flex flex-wrap items-center gap-3">
                <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search" className="min-w-0 max-w-full rounded-lg border bg-background px-3 py-1.5 text-sm" aria-label="Search spending lines" />
                <select value={lvl} onChange={(e) => setLvl(e.target.value)} className="min-w-0 max-w-full rounded-lg border bg-background px-3 py-1.5 text-sm" aria-label="Level">
                  <option value="Function">Functions</option>
                  <option value="Sub-function">Sub-functions</option>
                  <option value="All">All</option>
                </select>
                <span className="text-xs text-muted-foreground">{shown.length} lines</span>
              </div>
              <div className="overflow-x-auto rounded-[22px] border bg-card shadow-sm">
                <div className="border-b px-4 py-2.5"><CardHead title={"Every Line, Ranked, " + latestLabel} /></div>
                <style>{"@media (max-width: 767px){.spend-tbl th,.spend-tbl td{padding-left:6px !important;padding-right:6px !important;font-size:13px}.spend-tbl th{letter-spacing:0.02em}.spend-tbl td:first-child,.spend-tbl th:first-child{padding-left:12px !important}}"}</style>
                <table className="spend-tbl w-full text-sm md:min-w-[760px]">
                  <thead>
                    <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                      {COLS.map((c) => (
                        <th key={c.key} className={"px-4 py-3 font-semibold " + (c.num ? "text-right" : "") + (c.hide ? " hidden md:table-cell" : "")}>
                          <button type="button" onClick={() => onSort(c.key)} className="uppercase tracking-wider hover:text-foreground">{c.label}{sortKey === c.key ? (sortDir === 1 ? " ▲" : " ▼") : ""}</button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <Fragment key={r.level + r.parent + r.line}>
                      <tr className="border-b last:border-0">
                        <td className="px-4 py-2.5 font-medium"><div className="flex items-start gap-2"><span className="mt-[5px] inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: colorOf[r.level === "Function" ? r.line : r.parent] ?? C.grey }} />{r.level === "Function" && infoFor(r.line) ? (
                          <button type="button" onClick={() => toggleLine(r.line)} aria-expanded={openLines.indexOf(r.line) >= 0} className="min-w-0 text-left font-medium hover:underline underline-offset-2"><span className="mr-1 text-xs text-muted-foreground">{openLines.indexOf(r.line) >= 0 ? "▾" : "▸"}</span>{clean(r.line)}</button>
                        ) : (
                          <span className="min-w-0">{clean(r.line)}{r.level === "Sub-function" ? <span className="ml-2 text-xs font-normal text-muted-foreground">in {clean(r.parent)}</span> : null}</span>
                        )}</div></td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{r.latest !== null ? bnF(r.latest) : "–"}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{r.chgPct !== null ? pctF(r.chgPct) : "–"}</td>
                        <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{r.chgBasePct !== null ? pctF(r.chgBasePct) : "–"}</td>
                        <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{r.realChgBasePct !== null ? pctF(r.realChgBasePct) : "–"}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{r.share !== null ? nf(1, 1).format(r.share) + "%" : "–"}</td>
                      </tr>
                      {lvl === "Function" && debtRow && /^general public/i.test(r.line) ? (
                        <tr className="border-b bg-primary/5 text-primary">
                          <td className="py-2 pl-10 pr-4 text-[13px]">of which debt interest</td>
                          <td className="px-4 py-2 text-right text-[13px] font-semibold tabular-nums">{debtRow.latest !== null ? bnF(debtRow.latest) : "–"}</td>
                          <td className="px-4 py-2 text-right text-[13px] tabular-nums">{debtRow.prev !== null ? "from " + bnF(debtRow.prev) : debtRow.chgPct !== null ? pctF(debtRow.chgPct) : "–"}</td>
                          <td className="hidden px-4 py-2 text-right text-[13px] tabular-nums md:table-cell">{debtRow.chgBasePct !== null ? pctF(debtRow.chgBasePct) : "–"}</td>
                          <td className="hidden px-4 py-2 text-right text-[13px] tabular-nums md:table-cell">{debtRow.realChgBasePct !== null ? pctF(debtRow.realChgBasePct) : "–"}</td>
                          <td className="px-4 py-2 text-right text-[13px] tabular-nums">{debtRow.share !== null ? nf(1, 1).format(debtRow.share) + "%" : "–"}</td>
                        </tr>
                      ) : null}
                      {r.level === "Function" && openLines.indexOf(r.line) >= 0 ? (
                        <tr className="border-b bg-muted/40">
                          <td colSpan={6} className="px-4 py-3"><ExpandInfo r={r} kids={lrows.filter((k) => k.level === "Sub-function" && k.parent === r.line)} color={colorOf[r.line] || C.grey} /></td>
                        </tr>
                      ) : null}
                      </Fragment>
                    ))}
                  </tbody>
                  {lvl !== "Sub-function" && !find.trim() ? (
                    <tfoot>
                      {adjRow ? (
                        <tr className="border-t text-muted-foreground">
                          <td className="px-4 py-2.5"><div className="flex items-start gap-2"><span className="mt-[5px] inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: C.grey }} /><span className="min-w-0">Accounting adjustments<span className="block text-xs font-normal">Treasury's own line</span></span></div></td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{adjRow.latest !== null ? bnF(adjRow.latest) : "–"}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{adjRow.chgPct !== null ? pctF(adjRow.chgPct) : "–"}</td>
                          <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{adjRow.chgBasePct !== null ? pctF(adjRow.chgBasePct) : "–"}</td>
                          <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{adjRow.realChgBasePct !== null ? pctF(adjRow.realChgBasePct) : "–"}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{adjRow.share !== null ? nf(1, 1).format(adjRow.share) + "%" : "–"}</td>
                        </tr>
                      ) : null}
                      {totalRow ? (
                        <tr className="border-t-2 font-semibold">
                          <td className="px-4 py-2.5">Total managed expenditure</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{totalRow.latest !== null ? bnF(totalRow.latest) : "–"}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{totalRow.chgPct !== null ? pctF(totalRow.chgPct) : "–"}</td>
                          <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{totalRow.chgBasePct !== null ? pctF(totalRow.chgBasePct) : "–"}</td>
                          <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{totalRow.realChgBasePct !== null ? pctF(totalRow.realChgBasePct) : "–"}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">100%{totalRow.gdp !== null ? <span className="block text-xs font-normal text-muted-foreground">{nf(1, 1).format(totalRow.gdp)}% of GDP</span> : null}</td>
                        </tr>
                      ) : null}
                    </tfoot>
                  ) : null}
                </table>
              </div>
              <Note>On a phone the table shows the latest figure, the change on last year and the share; the changes since {baseLabel} appear on wider screens. A dash means there is no figure to compare with. Functions plus the Treasury's accounting adjustments add up to total managed expenditure (allow for rounding). {srcName}.</Note>
            </Section>

            <section className="space-y-2 rounded-[22px] p-5 text-sm leading-relaxed md:p-6" style={{ background: CREAM }}>
              <h2 className="text-lg font-bold">About These Figures</h2>
              <p>Source: <a href={srcUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{meta["Source"] || srcName}</a>. {meta["Published"] ? "Published " + meta["Published"] + ". " : ""}Latest outturn year {latestLabel}.</p>
              <p>Real-terms figures adjust cash amounts to 2025-26 price levels using ONS GDP deflators, as set out in the Treasury's notes. Total managed expenditure is all public sector spending, current and capital.</p>
              <p>Defence here follows the UN classification of the functions of government (COFOG) used in the Treasury tables, not the NATO definition, so it will differ from NATO-basis figures.</p>
              {meta["Scope Note"] ? <p>{meta["Scope Note"]}</p> : null}
              {notes.length ? (
                <details className="pt-1">
                  <summary className="cursor-pointer font-medium text-foreground">Treasury table notes</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {notes.map((n) => <li key={n}>{n}</li>)}
                  </ul>
                </details>
              ) : null}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
