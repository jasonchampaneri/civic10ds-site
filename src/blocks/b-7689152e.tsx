import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Share2, Link2, Image as ImageIcon } from "lucide-react";

const ds = datasource.define({ kpis: "kpis", years: "years", taxes: "taxes", annual: "annual", monthly: "monthly", meta: "meta" });

const kpiSelect = q.select({ id: "Metric ID", label: "Label", value: "Value", share: "Share of Total (%)", unit: "Unit", period: "Period", prior: "Prior Value", priorPeriod: "Prior Period", source: "Source", url: "Source Link" });
const yearSelect = q.select({ fy: "Financial Year", start: "Start Year", total: "Total HMRC Receipts (£m)", chg: "Change on Previous Year (%)", count: "Taxes Reporting Receipts", newTaxes: "New Taxes This Year", g0: "Income Tax, NICs and Capital Gains Tax (£m)", g1: "VAT (£m)", g2: "Business taxes (£m)", g3: "Fuel duties (£m)", g4: "Alcohol and tobacco (£m)", g5: "Property, stamp and wealth taxes (£m)", g6: "Environmental taxes (£m)", g7: "Other taxes and levies (£m)" });
const taxSelect = q.select({ rank: "Rank", tax: "Tax", group: "Group", counts: "Counts As A Tax", latestYear: "Latest Year", latest: "Latest (£m)", prevYear: "Previous Year", prev: "Previous (£m)", chg: "Change (£m)", chgPct: "Change (%)", share: "Share of Total (%)", first: "First Year In Data", status: "Status" });
const annualSelect = q.select({ fy: "Financial Year", start: "Start Year", tax: "Tax", group: "Group", v: "Receipts (£m)" });
const monthSelect = q.select({ month: "Month", label: "Label", fy: "Financial Year", total: "Total HMRC Receipts (£m)", it: "Income Tax (£m)", ni: "National Insurance (£m)", vat: "VAT (£m)", ct: "Corporation Tax (£m)", fuel: "Fuel Duties (£m)", sdlt: "Stamp Duty Land Tax (£m)", cgt: "Capital Gains Tax (£m)", iht: "Inheritance Tax (£m)", r12: "Rolling 12 Months Total (£m)", prov: "Provisional" });
const metaSelect = q.select({ key: "Key", value: "Value" });

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const fmt = (v: number) => nf(0, 0).format(v);
const bn = (m: number) => "£" + nf(1, 1).format(m / 1000) + "bn";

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
const SHARE_TOPIC = "Tax";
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
    const n = Math.max(1, Math.min(spec.bars.length, Math.floor((bottom - top) / 30))); // 30px rows so up to ~8-9 bars all fit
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

function ChartCard({ title, big, sub, series, fmtTick, fmtTip, source, url, note, height, zero, accent, shareId, shareTitle, head }: { head?: (last: TP) => string | undefined; shareId?: string; shareTitle?: string; accent?: string; title: string; big?: string; sub?: string; series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; source: string; url?: string; note?: string; height?: number; zero?: boolean }) {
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
      topic: "Tax",
      date: base.length ? base[base.length - 1].label : undefined,
      headline: head && base.length ? head(base[base.length - 1]) : undefined,
      subtitle: range + (big ? ". Latest: " + big + (sub ? " (" + sub + ")" : "") : ""),
      lines: ss.map((s) => ({ pts: s.pts.map((p) => ({ x: p.x, y: p.v })), color: s.color || GREEN, dashed: s.dash, label: s.dash ? s.name : (solid > 1 ? s.name + " " : "") + fmtTip(s.pts[s.pts.length - 1].v) })),
      xTicks: ticks,
      yFmt: fmtTick,
      foot: "Source: " + source + (range ? " · " + range + ", cash amounts" : ""),
    };
  };
  return (
    <div data-share-id={shareId} className="flex h-full min-w-0 flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={{ borderTop: "4px solid " + (accent || GREEN) }}>
      <CardHead title={title} share={shareId ? spec : undefined} />
      {big ? (
        <div className="mt-2.5 flex items-end gap-3">
          <p className="text-3xl font-bold leading-none tracking-tight tabular-nums">{big}</p>
          {sub ? <p className="pb-0.5 text-[13px] text-muted-foreground">{sub}</p> : null}
        </div>
      ) : null}
      {note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{note}</p> : null}
      <div className="mt-3 min-w-0 flex-1">
        <LineChart series={series} fmtTick={fmtTick} fmtTip={fmtTip} label={title} height={height} zero={zero} />
      </div>
      {series.length > 1 ? <Legend series={series} /> : null}
      <BrandStrip>
        {url ? <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{source}</a> : source}
      </BrandStrip>
    </div>
  );
}

function Section({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-xl font-bold tracking-tight md:text-2xl">{title}</h3>
        {intro ? <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{intro}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Panel({ title, children, foot, fit, share, shareId }: { title: string; children: React.ReactNode; foot?: React.ReactNode; fit?: boolean; share?: () => ShareSpec; shareId?: string }) {
  return (
    <div data-share-id={shareId} className={(fit ? "flex min-w-0 flex-col" : "flex h-full min-w-0 flex-col") + " rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm"} style={{ borderTop: "4px solid " + GREEN }}>
      <CardHead title={title} share={share} />
      <div className="mt-3 flex-1 space-y-2.5">{children}</div>
      <BrandStrip>{foot}</BrandStrip>
    </div>
  );
}

function HBar({ label, value, max, text, sub, color }: { color?: string; label: string; value: number; max: number; text: string; sub?: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate">{label}</span>
        <span className="shrink-0 font-semibold tabular-nums">{text}{sub ? <span className="font-normal text-muted-foreground"> {sub}</span> : null}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-muted">
        <div className="h-2 rounded-full bg-primary" style={{ backgroundColor: color, width: Math.max(1.5, Math.min(100, (value / (max || 1)) * 100)) + "%" }} />
      </div>
    </div>
  );
}


function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>;
}
function Cite({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{children}</a>;
}


/* ---------- tax page ---------- */
const mFmt = (m: number) => (m < 0 ? "−" : "") + (Math.abs(m) >= 1000 ? "£" + nf(1, 1).format(Math.abs(m) / 1000) + "bn" : "£" + fmt(Math.abs(m)) + "m");
const bnF = (v: number) => "£" + nf(1, 1).format(v) + "bn";
const pctF = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + nf(1, 1).format(Math.abs(v)) + "%";
const fyShort = (s: string) => s.replace(/^(\d{4}) to \d{2}(\d{2})$/, "$1-$2");
const GROUPS = ["Income Tax, NICs and Capital Gains Tax", "VAT", "Business taxes", "Fuel duties", "Alcohol and tobacco", "Property, stamp and wealth taxes", "Environmental taxes", "Other taxes and levies"];

const C = { green: "var(--c-ink)", charcoal: "var(--c-ink)", sage: "var(--c-s2)", lightSage: "var(--c-comp)", stone: "var(--c-comp)", stoneDark: "var(--c-muted)", brass: "var(--c-s3)", grey: "var(--c-comp)" };
const GCOL: Record<string, string> = { "Income Tax, NICs and Capital Gains Tax": C.green, "VAT": C.green, "Business taxes": C.green, "Fuel duties": C.green, "Alcohol and tobacco": C.green, "Property, stamp and wealth taxes": C.green, "Environmental taxes": C.green, "Other taxes and levies": C.grey };
const MCOL: Record<string, string | undefined> = { total: undefined, it: C.green, ni: C.green, vat: C.green, ct: C.green };

function TaxCard({ lead, accent, label, value, prior, priorPeriod, period, note, source, url, shareId, shareTitle, shareNote, shareSubject }: { lead?: boolean; shareSubject?: string; accent?: string; label: string; value: number | null; prior: number | null; priorPeriod: string; period: string; note?: string; source: string; url: string; shareId?: string; shareTitle?: string; shareNote?: string }) {
  const c = value !== null && prior !== null ? value - prior : null;
  const p = c !== null && prior ? (c / prior) * 100 : null;
  const spec = (): ShareSpec => {
    const when = fyShort(period.replace("Financial year ", ""));
    const prevWhen = fyShort(priorPeriod.replace("Financial year ", ""));
    const delta = c !== null && p !== null ? (c > 0 ? "▲ " : c < 0 ? "▼ " : "• ") + pctF(p) + " (" + (c >= 0 ? "+" : "−") + "£" + nf(1, 1).format(Math.abs(c)) + "bn) vs " + prevWhen : "";
    // a caveated comparison (shareNote) stays in the note, next to its caveat
    const caveat = shareNote !== undefined;
    const fig = value !== null ? "£" + nf(1, 1).format(value) + "bn" : "";
    const subj = shareSubject || shareTitle || label;
    const inWhen = " in " + (/^\d+ months/.test(when) ? "the " : "") + when;
    let headline: string | undefined = fig && when ? subj + " were " + fig + inWhen : undefined;
    if (headline && !caveat && c !== null && p !== null && prevWhen) headline += c === 0 ? ", the same as " + prevWhen : ", " + (c > 0 ? "up " : "down ") + nf(1, 1).format(Math.abs(p)) + "% on " + prevWhen;
    if (headline && headline.length > 95) headline = subj + " were " + fig + inWhen;
    return {
      id: shareId as string,
      title: shareTitle || label,
      topic: "Tax",
      date: when || undefined,
      headline,
      change: !caveat && delta ? delta : undefined,
      subtitle: when,
      figure: "£" + (value !== null ? nf(1, 1).format(value) : "–") + "bn",
      figureNote: [caveat && delta ? delta + "." : "", caveat ? shareNote : note || ""].filter(Boolean).join(" "),
      foot: "Source: " + source + (when ? " · " + when + ", cash amounts" : ""),
    };
  };
  return (
    <div data-share-id={shareId} className={"flex h-full min-w-0 flex-col rounded-[22px] border border-t-4 border-t-primary bg-card p-5 text-card-foreground shadow-sm" + (lead ? " c10-lead" : "")} style={accent && !lead ? { borderTopColor: accent } : undefined}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          {shareId ? <div className="-my-2.5 -mr-2"><ShareMenu spec={spec} /></div> : null}
        </div>
        <p className="mt-2.5 text-4xl font-bold leading-none tracking-tight tabular-nums">
          £{value !== null ? nf(1, 1).format(value) : "–"}
          <span className="text-xl font-semibold text-muted-foreground">bn</span>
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

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={"rounded-full border px-3 py-1 text-xs font-medium transition-colors " + (on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground")}>{children}</button>;
}

type Lk = { t: string; h: string };
const L_JOBS: Lk = { t: "Jobs, Pay & Prices", h: "/labour-welfare-unemployment-living-standards" };
const L_CAP: Lk = { t: "Cost of Living by Capital", h: "/cost-of-living-by-capital" };
const L_BIZ: Lk = { t: "Business", h: "/business-page" };
const L_TR: Lk = { t: "Transport", h: "/transport-infrastructure-page" };
const L_ECON: Lk = { t: "Key economic indicators", h: "/tax-fiscal-spending-key-economic-indicators-page" };
const TAXINFO: Record<string, { d: string; links?: Lk[] }> = {
  "Income Tax": { d: "Tax on earnings, pensions, savings interest, dividends and rental income above the tax-free Personal Allowance.", links: [L_JOBS, L_CAP] },
  "National Insurance contributions": { d: "Paid by employees, employers and the self-employed on earnings. It builds entitlement to the State Pension and some benefits.", links: [L_JOBS, L_CAP] },
  "VAT": { d: "Added to most goods and services sold by VAT-registered businesses. Some items are charged at a reduced rate or zero rate.", links: [L_JOBS] },
  "Corporation Tax": { d: "Tax on the profits of companies.", links: [L_BIZ] },
  "Fuel duties": { d: "Duty on petrol, diesel and other road fuels, charged per litre.", links: [L_TR] },
  "Capital Gains Tax": { d: "Tax on the gain when you sell or give away assets such as shares, a second home or business assets, above a yearly tax-free allowance." },
  "Stamp Duty Land Tax": { d: "Paid when buying property or land in England and Northern Ireland above set thresholds. Scotland and Wales have their own versions, which are not included here." },
  "Insurance Premium Tax": { d: "Added to most general insurance, such as car, home and travel insurance." },
  "Inheritance Tax": { d: "Tax on the estate of someone who has died, above a tax-free threshold, and on some gifts made before death." },
  "Tobacco duties": { d: "Duty on cigarettes and other tobacco products." },
  "Customs duties": { d: "Tax on goods brought into the UK from abroad, at the rates set in the UK tariff." },
  "Stamp Duty on shares": { d: "Tax paid when buying shares in UK companies." },
  "Air Passenger Duty": { d: "Charged on passengers flying from UK airports.", links: [L_TR] },
  "Wine duties": { d: "Duty on wine, based on its alcohol content." },
  "Apprenticeship Levy": { d: "Paid by larger employers to fund apprenticeship training.", links: [L_JOBS] },
  "Spirits duties": { d: "Duty on spirits such as whisky, gin and vodka, based on alcohol content." },
  "Betting and gaming duties": { d: "Taxes on the profits of betting, gaming and lottery operators." },
  "Beer duties": { d: "Duty on beer, based on its alcohol content." },
  "Energy Profits Levy": { d: "An extra tax on the profits of UK oil and gas production.", links: [L_BIZ] },
  "Climate Change Levy": { d: "Charged on the energy that businesses and the public sector use." },
  "Bank Levy": { d: "Charged on banks' balance sheets.", links: [L_BIZ] },
  "Bank Surcharge": { d: "An extra tax on banks' profits, on top of Corporation Tax.", links: [L_BIZ] },
  "Digital Services Tax": { d: "Tax on the UK revenues of large search engines, social media platforms and online marketplaces.", links: [L_BIZ] },
  "Landfill Tax": { d: "Charged on waste sent to landfill." },
  "Diverted Profits Tax": { d: "Aimed at large multinationals that shift profits out of the UK.", links: [L_BIZ] },
  "Aggregates Levy": { d: "Charged on sand, gravel and rock dug up for building." },
  "Soft Drinks Industry Levy": { d: "Charged on soft drinks with added sugar." },
  "Cider duties": { d: "Duty on cider, based on its alcohol content." },
  "Plastic Packaging Tax": { d: "Charged on plastic packaging made with less than 30% recycled plastic." },
  "Annual Tax on Enveloped Dwellings": { d: "A yearly charge on high-value UK homes owned by companies." },
  "Residential Property Developer Tax": { d: "An extra tax on the profits of large residential property developers.", links: [L_BIZ] },
  "Electricity Generator Levy": { d: "A temporary tax on electricity generators' exceptional receipts during the energy price spike." },
  "Economic Crime Levy": { d: "Paid by larger firms that must follow anti-money-laundering rules." },
  "Petroleum Revenue Tax": { d: "An older tax on some oil and gas fields. As fields close, it now mostly pays out refunds, so the figure can be negative." },
};

const poundF = (v: number) => (v < 0 ? "−" : "") + "£" + (Math.abs(v) >= 100 ? nf(0, 0).format(Math.abs(v)) : Math.abs(v - Math.round(v)) < 0.005 ? nf(0, 0).format(Math.abs(v)) : nf(2, 2).format(Math.abs(v)));
function SplitTax({ rows, total, penalties, year, srcName, srcUrl }: { rows: { tax: string; group: string; latest: number | null }[]; total: number; penalties: number | null; year: string; srcName: string; srcUrl: string }) {
  const [raw, setRaw] = useState<string>("100");
  const [all, setAll] = useState(false);
  const amount = useMemo(() => { const n = parseFloat(raw.replace(/[^0-9.]/g, "")); return isFinite(n) && n > 0 ? Math.min(n, 1e12) : 0; }, [raw]);
  const sorted = rows.filter((r) => r.latest !== null).slice().sort((a, b) => (b.latest ?? 0) - (a.latest ?? 0));
  const list = all ? sorted : sorted.slice(0, 8);
  const max = sorted.length ? (sorted[0].latest as number) / total : 1;
  return (
    <div className="rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm">
      <div className="mb-3"><CardHead title="Split Your Own Number" /></div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0">
          <label htmlFor="tax-split-amount" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Amount in pounds</label>
          <div className="mt-1 flex items-center rounded-lg border bg-background px-3 focus-within:ring-2 focus-within:ring-primary">
            <span className="text-lg font-semibold text-muted-foreground">£</span>
            <input id="tax-split-amount" inputMode="decimal" value={raw} onChange={(e) => setRaw(e.target.value)} className="w-40 min-w-0 bg-transparent px-1.5 py-2 text-lg font-bold tabular-nums outline-none" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pb-1">
          {[100, 1000, 10000].map((p) => <Pill key={p} on={amount === p} onClick={() => setRaw(nf(0, 0).format(p))}>£{nf(0, 0).format(p)}</Pill>)}
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">See where every {amount ? poundF(amount) : "pound"} HMRC collects comes from, every tax named.</p>
      {amount > 0 ? (
        <div className="mt-4 space-y-2.5">
          {list.map((r) => { const s = (r.latest as number) / total; return <HBar key={r.tax} color={GCOL[r.group] ?? C.grey} label={r.tax} value={Math.abs(s)} max={max || 1} text={poundF(amount * s)} sub={"· " + nf(1, 1).format(s * 100) + "%"} />; })}
          {!all && sorted.length > 8 ? (() => { const rest = sorted.slice(8).reduce((a, r) => a + (r.latest as number), 0) / total; return <button type="button" onClick={() => setAll(true)} className="block w-full text-left"><HBar color={C.grey} label={"▸ " + (sorted.length - 8) + " more taxes (tap to list them all)"} value={Math.abs(rest)} max={max || 1} text={poundF(amount * rest)} sub={"· " + nf(1, 1).format(rest * 100) + "%"} /></button>; })() : null}
          {penalties !== null && penalties !== 0 ? <HBar color={C.grey} label="Penalties (not a tax)" value={Math.abs(penalties / total)} max={max || 1} text={poundF(amount * (penalties / total))} sub={"· " + nf(1, 1).format((penalties / total) * 100) + "%"} /> : null}
          {all ? <button type="button" onClick={() => setAll(false)} className="text-xs font-medium text-primary underline underline-offset-2">Show fewer</button> : null}
        </div>
      ) : <p className="mt-4 text-sm text-muted-foreground">Enter an amount above to see how it splits.</p>}
      <div className="mt-4 border-t pt-2.5 text-[11px] leading-relaxed text-muted-foreground">
        Illustrative. Your amount is split in the same proportions as all HMRC receipts in {year}, so the lines add up to your amount (allow for rounding). Council tax and business rates are collected locally and are not included. Source: {srcUrl ? <a href={srcUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{srcName}</a> : srcName}.
      </div>
    </div>
  );
}

type TaxRow = { tax: string; group: string; latest: number | null; chgPct: number | null; basePct: number | null; share: number | null; status: string; first: string };
const COLS: { key: keyof TaxRow; label: string; num: boolean; hide?: boolean }[] = [
  { key: "tax", label: "Tax", num: false },
  { key: "group", label: "Group", num: false, hide: true },
  { key: "latest", label: "Receipts", num: true },
  { key: "chgPct", label: "On last year", num: true },
  { key: "basePct", label: "Since baseline", num: true, hide: true },
  { key: "share", label: "Share of total", num: true },
];

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "What the Government Collects in Tax" });
  const subtitle = useTextSetting({ name: "subtitle", label: "Section subtitle", initialValue: "Every figure here is the money HMRC received, taken from its own published statistics. All amounts are cash amounts, not adjusted for inflation." });

  const kQ = useAll(useRecords({ from: ds.kpis, select: kpiSelect, count: 100 }));
  const yQ = useAll(useRecords({ from: ds.years, select: yearSelect, count: 100 }));
  const tQ = useAll(useRecords({ from: ds.taxes, select: taxSelect, count: 100 }));
  const aQ = useAll(useRecords({ from: ds.annual, select: annualSelect, count: 100 }));
  const mQ = useAll(useRecords({ from: ds.monthly, select: monthSelect, count: 100 }));
  const metaQ = useAll(useRecords({ from: ds.meta, select: metaSelect, count: 100 }));

  const loading = !(kQ.ready && yQ.ready && tQ.ready && aQ.ready && mQ.ready && metaQ.ready) && !(kQ.failed || yQ.failed || tQ.failed || aQ.failed || mQ.failed || metaQ.failed);
  const failed = kQ.failed || yQ.failed || tQ.failed || aQ.failed || mQ.failed || metaQ.failed;

  const meta = useMemo(() => { const m: Record<string, string> = {}; metaQ.rows.forEach((r) => { m[str(r.key)] = str(r.value); }); return m; }, [metaQ.rows]);
  const kp = useMemo(() => { const m: Record<string, any> = {}; kQ.rows.forEach((r) => { m[str(r.id)] = { label: str(r.label), value: toNum(r.value), prior: toNum(r.prior), period: str(r.period), priorPeriod: str(r.priorPeriod), source: str(r.source), url: str(r.url), share: toNum(r.share) }; }); return m; }, [kQ.rows]);

  const years = useMemo(() => yQ.rows.map((r) => ({ fy: str(r.fy), start: toNum(r.start) as number, total: toNum(r.total) as number, chg: toNum(r.chg), count: toNum(r.count), newTaxes: str(r.newTaxes), g: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => toNum(r["g" + i]) ?? 0) })).filter((r) => r.fy && r.total !== null && r.start !== null).sort((a, b) => a.start - b.start), [yQ.rows]);
  const latestY = years.length ? years[years.length - 1] : undefined;
  const prevY = years.length > 1 ? years[years.length - 2] : undefined;

  const defaultBase = meta["Baseline Year"] || "2023 to 2024";
  const [baseSel, setBaseSel] = useState<string>("");
  const base = baseSel || defaultBase;
  const baseY = years.find((y) => y.fy === base);

  const annualMap = useMemo(() => { const m: Record<string, number> = {}; aQ.rows.forEach((r) => { const v = toNum(r.v); if (v !== null) m[str(r.fy) + "|" + str(r.tax)] = v; }); return m; }, [aQ.rows]);

  const rows: TaxRow[] = useMemo(() => tQ.rows.filter((r) => str(r.counts) === "Yes" && str(r.status) === "Active").map((r) => {
    const t = str(r.tax);
    const b = annualMap[base + "|" + t];
    const lv = toNum(r.latest);
    return { tax: t, group: str(r.group), latest: lv, chgPct: toNum(r.chgPct), basePct: b !== undefined && b > 0 && lv !== null ? ((lv - b) / b) * 100 : null, share: toNum(r.share), status: str(r.status), first: str(r.first) };
  }), [tQ.rows, annualMap, base]);

  const [openTax, setOpenTax] = useState<string[]>([]);
  const toggleTax = (n: string) => setOpenTax((prev) => (prev.indexOf(n) >= 0 ? prev.filter((x) => x !== n) : prev.concat([n])));
  const penalties = useMemo(() => { const p = tQ.rows.find((r) => str(r.tax) === "Penalties"); return p ? toNum(p.latest) : null; }, [tQ.rows]);
  const [sortKey, setSortKey] = useState<keyof TaxRow>("latest");
  const [sortDir, setSortDir] = useState<1 | -1>(-1);
  const [grp, setGrp] = useState<string>("All");
  const [find, setFind] = useState<string>("");
  const shown = useMemo(() => {
    const f = find.trim().toLowerCase();
    const out = rows.filter((r) => (grp === "All" || r.group === grp) && (!f || r.tax.toLowerCase().indexOf(f) >= 0));
    out.sort((a, b) => {
      const x = a[sortKey], y = b[sortKey];
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return (typeof x === "string" ? (x as string).localeCompare(y as string) : (x as number) - (y as number)) * sortDir;
    });
    return out;
  }, [rows, grp, find, sortKey, sortDir]);
  const onSort = (k: keyof TaxRow) => { if (k === sortKey) setSortDir(sortDir === 1 ? -1 : 1); else { setSortKey(k); setSortDir(k === "tax" || k === "group" ? 1 : -1); } };

  const months = useMemo(() => mQ.rows.map((r) => ({ ts: Date.parse(str(r.month)), label: str(r.label), total: toNum(r.total), it: toNum(r.it), ni: toNum(r.ni), vat: toNum(r.vat), ct: toNum(r.ct), r12: toNum(r.r12), prov: str(r.prov) })).filter((r) => r.label).sort((a, b) => (isNaN(a.ts) || isNaN(b.ts) ? 0 : a.ts - b.ts)), [mQ.rows]);
  const MSER: { key: "total" | "it" | "ni" | "vat" | "ct"; label: string }[] = [{ key: "total", label: "All taxes" }, { key: "it", label: "Income Tax" }, { key: "ni", label: "National Insurance" }, { key: "vat", label: "VAT" }, { key: "ct", label: "Corporation Tax" }];
  const [mKey, setMKey] = useState<"total" | "it" | "ni" | "vat" | "ct">("total");
  const monthPts = (key: "total" | "it" | "ni" | "vat" | "ct" | "r12"): TP[] => months.map((m, i) => ({ x: i, label: m.label, v: (m[key] as number | null) })).filter((p) => p.v !== null).map((p) => ({ x: p.x, label: p.label, v: (p.v as number) / 1000 }));
  const monthWin = (pts: TP[]) => pts.slice(-60);

  const yPts = (): TP[] => years.map((y) => ({ x: y.start, label: fyShort(y.fy), v: y.total / 1000 }));
  const kTotal = kp["tax_total"], kIt = kp["tax_income_tax"], kNi = kp["tax_nics"], kVat = kp["tax_vat"], kCt = kp["tax_corp"], kCount = kp["tax_count"], kYtd = kp["tax_ytd"], kMon = kp["tax_latest_month"], kR12 = kp["tax_rolling12"];
  const srcName = (kTotal && kTotal.source) || "HMRC tax receipts and NICs for the UK";
  const srcUrl = (kTotal && kTotal.url) || meta["Source Link"] || "https://www.gov.uk/government/statistics/hmrc-tax-and-nics-receipts-for-the-uk";
  const countPts: TP[] = years.filter((y) => y.count !== null).map((y) => ({ x: y.start, label: fyShort(y.fy), v: y.count as number }));
  const newByYear = years.filter((y) => y.newTaxes && y.newTaxes !== "-").slice().reverse();
  const groupNow = latestY ? GROUPS.map((g, i) => ({ g, v: latestY.g[i] })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v) : [];
  const groupBase = baseY && latestY ? GROUPS.map((g, i) => ({ g, d: latestY.g[i] - baseY.g[i], b: baseY.g[i] })).filter((r) => r.d !== 0 || r.b !== 0).sort((a, b) => b.d - a.d) : [];
  const maxD = groupBase.length ? Math.max(...groupBase.map((r) => Math.abs(r.d))) : 1;
  const totalChgBase = baseY && latestY ? latestY.total - baseY.total : null;
  const totalChgBasePct = baseY && latestY && baseY.total ? ((latestY.total - baseY.total) / baseY.total) * 100 : null;
  const latestLabel = latestY ? fyShort(latestY.fy) : "";
  const baseLabel = fyShort(base);
  const nominal = "Cash amounts, not adjusted for inflation.";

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
          <Eyebrow>Tax</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}</div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        )}
        {!loading && failed && <p className="rounded-[22px] border p-6 text-sm text-muted-foreground">The tax figures could not be loaded just now. Please try again shortly.</p>}

        {!loading && !failed && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {kTotal && <TaxCard lead shareId="total-receipts" shareTitle="Total UK tax receipts" label="Total tax receipts" value={kTotal.value} prior={kTotal.prior} priorPeriod={kTotal.priorPeriod} period={kTotal.period} note="Everything HMRC collected in the financial year." source={kTotal.source} url={kTotal.url} />}
              {kIt && <TaxCard shareId="income-tax" shareTitle="Income Tax receipts" accent={C.green} label="Income Tax" value={kIt.value} prior={kIt.prior} priorPeriod={kIt.priorPeriod} period={kIt.period} note={kIt.share !== null ? nf(1, 1).format(kIt.share) + "% of all receipts." : undefined} source={kIt.source} url={kIt.url} />}
              {kNi && <TaxCard shareId="national-insurance" shareTitle="National Insurance receipts" accent={C.green} label="National Insurance" value={kNi.value} prior={kNi.prior} priorPeriod={kNi.priorPeriod} period={kNi.period} note={kNi.share !== null ? nf(1, 1).format(kNi.share) + "% of all receipts." : undefined} source={kNi.source} url={kNi.url} />}
              {kVat && <TaxCard shareId="vat" shareTitle="VAT receipts" accent={C.green} label="VAT" value={kVat.value} prior={kVat.prior} priorPeriod={kVat.priorPeriod} period={kVat.period} note={kVat.share !== null ? nf(1, 1).format(kVat.share) + "% of all receipts." : undefined} source={kVat.source} url={kVat.url} />}
              {kCt && <TaxCard shareId="corporation-tax" shareTitle="Corporation Tax receipts" accent={C.green} label="Corporation Tax" value={kCt.value} prior={kCt.prior} priorPeriod={kCt.priorPeriod} period={kCt.period} note={kCt.share !== null ? nf(1, 1).format(kCt.share) + "% of all receipts." : undefined} source={kCt.source} url={kCt.url} />}
            </div>

            <Section title="How Tax Receipts Have Changed Over Time" intro={"Total tax and National Insurance received by HMRC each financial year since 2006-07. " + nominal}>
              <div className="flex flex-wrap items-center gap-3 rounded-[22px] border bg-card p-4 text-sm shadow-sm">
                <label htmlFor="tax-base" className="font-medium">Compare with</label>
                <select id="tax-base" value={base} onChange={(e) => setBaseSel(e.target.value)} className="min-w-0 max-w-full rounded-lg border bg-background px-3 py-1.5 text-sm">
                  {years.slice().reverse().map((y) => <option key={y.fy} value={y.fy}>{fyShort(y.fy)}{y.fy === defaultBase ? " (pre-election baseline)" : ""}</option>)}
                </select>
                {base === defaultBase ? <span className="text-xs text-muted-foreground">{baseLabel} was the last full financial year before the July 2024 general election.</span> : null}
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="md:col-span-2">
                  <ChartCard shareId="receipts-over-time" shareTitle="Total HMRC tax receipts by financial year" title="Total HMRC receipts" big={latestY ? bnF(latestY.total / 1000) : undefined} sub={latestLabel} series={[{ name: "Total receipts", pts: yPts() }, { name: baseLabel + " level", pts: baseY ? years.map((y) => ({ x: y.start, label: fyShort(y.fy), v: baseY.total / 1000 })) : [], color: C.stoneDark, dash: true }]} fmtTick={(v) => "£" + fmt(v) + "bn"} fmtTip={(v) => bnF(v)} source={srcName} url={srcUrl} note={nominal} head={(p) => "HMRC tax receipts were " + bnF(p.v) + " in " + p.label + (totalChgBasePct !== null && baseLabel && baseLabel !== p.label ? ", " + (totalChgBasePct >= 0 ? "up " : "down ") + nf(1, 1).format(Math.abs(totalChgBasePct)) + "% on " + baseLabel : "")} />
                </div>
                <Panel shareId="compared-with-baseline" share={baseY && latestY ? () => ({ id: "compared-with-baseline", title: "HMRC tax receipts: " + latestLabel + " compared with " + baseLabel, topic: "Tax", date: latestLabel, headline: totalChgBasePct !== null ? "HMRC tax receipts were " + bnF(latestY!.total / 1000) + " in " + latestLabel + ", " + (totalChgBasePct >= 0 ? "up " : "down ") + nf(1, 1).format(Math.abs(totalChgBasePct)) + "% on " + baseLabel : undefined, change: totalChgBase !== null && totalChgBasePct !== null ? (totalChgBase >= 0 ? "▲ +" : "▼ −") + bnF(Math.abs(totalChgBase) / 1000) + " (" + pctF(totalChgBasePct) + ") since " + baseLabel : undefined, subtitle: (totalChgBase !== null && totalChgBasePct !== null ? "Change: " + (totalChgBase >= 0 ? "+" : "−") + bnF(Math.abs(totalChgBase) / 1000) + " (" + pctF(totalChgBasePct) + "). " : "") + nominal, bars: [{ label: baseLabel, value: baseY!.total, text: bnF(baseY!.total / 1000) }, { label: latestLabel, value: latestY!.total, text: bnF(latestY!.total / 1000), hi: true }], foot: "Source: " + srcName + " · cash amounts, not adjusted for inflation" }) : undefined} title={"Compared with " + baseLabel} foot={<span>{srcName}. {nominal}</span>}>
                  {baseY && latestY ? (
                    <>
                      <div><p className="text-xs text-muted-foreground">{baseLabel}</p><p className="text-2xl font-bold tabular-nums">{bnF(baseY.total / 1000)}</p></div>
                      <div><p className="text-xs text-muted-foreground">{latestLabel}</p><p className="text-2xl font-bold tabular-nums">{bnF(latestY.total / 1000)}</p></div>
                      {totalChgBase !== null && totalChgBasePct !== null ? <div><p className="text-xs text-muted-foreground">Change</p><p className="text-2xl font-bold tabular-nums">{totalChgBase >= 0 ? "+" : "−"}{bnF(Math.abs(totalChgBase) / 1000)} <span className="text-base font-semibold text-muted-foreground">({pctF(totalChgBasePct)})</span></p></div> : null}
                      {prevY && latestY.chg !== null ? <Note>Receipts rose {nf(1, 1).format(latestY.chg)}% on {fyShort(prevY.fy)}.</Note> : null}
                    </>
                  ) : <Note>Choose a year to compare.</Note>}
                </Panel>
              </div>
            </Section>

            <Section title="Where the Money Comes From" intro={"Share of total receipts by type of tax, " + latestLabel + ", and how each group has changed since " + baseLabel + "."}>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Panel shareId="share-of-receipts" share={latestY ? () => ({ id: "share-of-receipts", title: "Where UK tax receipts come from, " + latestLabel, topic: "Tax", date: latestLabel, headline: groupNow.length ? groupNow[0].g + " brought in the most, at " + bnF(groupNow[0].v / 1000) : undefined, subtitle: "Total HMRC receipts " + bnF(latestY!.total / 1000) + ". Groups follow HMRC's definitions.", bars: groupNow.map((r, i) => ({ label: r.g, value: r.v, text: bnF(r.v / 1000), hi: i === 0 })), foot: "Source: " + srcName + " · " + latestLabel + ", HMRC tax groups" }) : undefined} title={"Share of receipts, " + latestLabel} foot={<span>{srcName}. Groups follow HMRC's definitions.</span>}>
                  {groupNow.map((r) => <HBar key={r.g} color={GCOL[r.g]} label={r.g} value={r.v} max={groupNow[0] ? groupNow[0].v : 1} text={bnF(r.v / 1000)} sub={latestY ? "· " + nf(1, 1).format((r.v / latestY.total) * 100) + "%" : undefined} />)}
                </Panel>
                <Panel shareId="change-since-baseline" share={() => ({ id: "change-since-baseline", title: "Change in UK tax receipts since " + baseLabel, topic: "Tax", date: baseLabel + " to " + latestLabel, headline: groupBase.length && groupBase[0].d > 0 ? groupBase[0].g + " rose the most since " + baseLabel + ", up " + bnF(groupBase[0].d / 1000) : undefined, subtitle: "Cash terms, " + baseLabel + " to " + latestLabel + ", by HMRC tax group. Falls in grey.", bars: groupBase.map((r, i) => ({ label: r.g, value: Math.abs(r.d), text: (r.d >= 0 ? "+" : "−") + bnF(Math.abs(r.d) / 1000), hi: i === 0 && r.d > 0, color: r.d < 0 ? SV.stone : undefined })), foot: "Source: " + srcName + " · cash amounts, not adjusted for inflation" })} title={"Change since " + baseLabel} foot={<span>Cash terms, {baseLabel} to {latestLabel}.</span>}>
                  {groupBase.map((r) => <HBar key={r.g} color={GCOL[r.g]} label={r.g} value={Math.abs(r.d)} max={maxD || 1} text={(r.d >= 0 ? "+" : "−") + bnF(Math.abs(r.d) / 1000)} sub={r.b > 0 ? "(" + pctF((r.d / r.b) * 100) + ")" : undefined} />)}
                </Panel>
              </div>
            </Section>

            {latestY && rows.length ? (() => {
              const top = rows.filter((r) => r.latest !== null).slice().sort((a, b) => (b.latest ?? 0) - (a.latest ?? 0)).slice(0, 3);
              const topSum = top.reduce((a, r) => a + (r.latest as number), 0);
              return (
                <div data-share-id="three-taxes" className="flex items-start gap-2 rounded-[22px] border border-l-4 bg-card p-4 text-sm shadow-sm" style={{ borderLeftColor: C.green }}>
                  <p className="min-w-0 flex-1"><span className="font-semibold">Three taxes do most of the work:</span> {top.map((r) => r.tax.replace(" contributions", "")).join(", ").replace(/, ([^,]*)$/, " and $1")} raised {bnF(topSum / 1000)} in {latestLabel}, which is {nf(0, 0).format((topSum / latestY.total) * 100)}p of every £1 HMRC collected. <a href="/spending-page" className="font-semibold text-primary underline underline-offset-2">See where the money goes on the Spending page →</a></p>
                  <div className="-my-2 -mr-2 shrink-0"><ShareMenu spec={() => ({ id: "three-taxes", title: "Three taxes do most of the work", subtitle: "UK tax receipts, " + latestLabel, figure: bnF(topSum / 1000), figureNote: top.map((r) => r.tax.replace(" contributions", "")).join(", ").replace(/, ([^,]*)$/, " and $1") + " raised this in " + latestLabel + ", which is " + nf(0, 0).format((topSum / latestY!.total) * 100) + "p of every £1 HMRC collected.", foot: "Source: " + srcName })} /></div>
                </div>
              );
            })() : null}

            <div className="flex items-start gap-2 rounded-[22px] border bg-card p-4 text-sm shadow-sm">
              <p className="min-w-0 flex-1"><span className="font-semibold">Council tax is set locally.</span> See how much your council raised it this year, and how rises compare by the party running each council. <a href="/councils#council-tax-by-party" className="font-semibold text-primary underline underline-offset-2">Council tax rises by party →</a></p>
            </div>

            {latestY && rows.length ? (
              <Section title="Split Your Own Number" intro={"Type an amount and see it split the way HMRC's receipts split in " + latestLabel + ", every tax named and nothing left as “other”."}>
                <SplitTax rows={rows} total={latestY.total} penalties={penalties} year={latestLabel} srcName={srcName} srcUrl={srcUrl} />
              </Section>
            ) : null}

            <Section title="How many taxes are there?" intro="HMRC reports receipts for each tax and duty separately. A tax is counted in a year when it reported receipts. Penalties and miscellaneous receipts are not counted. Council tax and business rates are collected locally and are not included.">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="md:col-span-2">
                  <ChartCard shareId="number-of-taxes" shareTitle="UK taxes and duties reporting receipts" accent={C.green} title="Taxes and duties reporting receipts" big={kCount && kCount.value !== null ? fmt(kCount.value) : undefined} sub={latestLabel} series={[{ name: "Taxes reporting receipts", pts: countPts, color: C.green }]} fmtTick={(v) => fmt(v)} fmtTip={(v) => fmt(v) + " taxes"} source={srcName} url={srcUrl} head={(p) => fmt(p.v) + " different taxes and duties brought in money in " + p.label} />
                </div>
                <Panel title="New taxes, by year they first reported" foot={<span>{srcName}. Years in which a tax first reported receipts.</span>}>
                  <ul className="space-y-2 text-sm leading-relaxed">
                    {newByYear.map((y) => <li key={y.fy}><span className="font-semibold tabular-nums">{fyShort(y.fy)}</span> <span className="text-muted-foreground">{y.newTaxes}</span></li>)}
                  </ul>
                </Panel>
              </div>
            </Section>

            <Section title="Every Tax, Ranked" intro={"Each tax HMRC reports, with " + latestLabel + " receipts, the change on the year before and the change since " + baseLabel + ". Click a heading to sort, or click a tax to see what it is. " + nominal}>
              <div className="flex flex-wrap items-center gap-3">
                <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search taxes" className="rounded-lg border bg-background px-3 py-1.5 text-sm" aria-label="Search taxes" />
                <select value={grp} onChange={(e) => setGrp(e.target.value)} className="min-w-0 max-w-full rounded-lg border bg-background px-3 py-1.5 text-sm" aria-label="Filter by group">
                  <option value="All">All groups</option>
                  {GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
                <span className="text-xs text-muted-foreground">{shown.length} of {rows.length} taxes</span>
              </div>
              <div className="overflow-x-auto rounded-[22px] border bg-card shadow-sm">
                <div className="border-b px-4 py-2.5"><CardHead title={"Every Tax, Ranked, " + latestLabel} /></div>
                <style>{"@media (max-width: 767px){.tax-tbl th,.tax-tbl td{padding-left:5px !important;padding-right:5px !important;font-size:12.5px}.tax-tbl th{font-size:10px;letter-spacing:0.02em}.tax-tbl td:first-child,.tax-tbl th:first-child{padding-left:10px !important}.tax-tbl td:first-child{overflow-wrap:anywhere}}"}</style>
                <table className="tax-tbl w-full text-sm md:min-w-[760px]">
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
                      <Fragment key={r.tax}>
                      <tr className="border-b last:border-0">
                        <td className="px-4 py-2.5 font-medium"><div className="flex items-start gap-2"><span className="mt-[5px] inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: GCOL[r.group] ?? C.grey }} />{TAXINFO[r.tax] ? <button type="button" onClick={() => toggleTax(r.tax)} aria-expanded={openTax.indexOf(r.tax) >= 0} className="min-w-0 text-left font-medium underline-offset-2 hover:underline"><span className="mr-1 text-xs text-muted-foreground">{openTax.indexOf(r.tax) >= 0 ? "▾" : "▸"}</span>{r.tax}</button> : <span className="min-w-0">{r.tax}</span>}</div></td>
                        <td className="hidden px-4 py-2.5 text-muted-foreground md:table-cell">{r.group}</td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{r.latest !== null ? mFmt(r.latest) : "–"}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{r.chgPct !== null ? pctF(r.chgPct) : "–"}</td>
                        <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{r.basePct !== null ? pctF(r.basePct) : "–"}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{r.share !== null ? nf(1, 1).format(r.share) + "%" : "–"}</td>
                      </tr>
                      {openTax.indexOf(r.tax) >= 0 && TAXINFO[r.tax] ? (
                        <tr className="border-b bg-muted/40">
                          <td colSpan={6} className="px-4 py-3">
                            <div className="space-y-2 text-[13px]">
                              <p className="max-w-2xl leading-relaxed text-muted-foreground"><span className="font-semibold text-foreground">What it is: </span>{TAXINFO[r.tax].d}</p>
                              <p className="text-xs text-muted-foreground">Group: {r.group}. In HMRC's figures since {fyShort(r.first)}.</p>
                              {TAXINFO[r.tax].links && (TAXINFO[r.tax].links as Lk[]).length ? <div className="flex flex-wrap gap-x-4 gap-y-1">{(TAXINFO[r.tax].links as Lk[]).map((l) => <a key={l.h} href={l.h} className="text-xs font-semibold text-primary underline underline-offset-2">More on the {l.t} page →</a>)}</div> : null}
                            </div>
                          </td>
                        </tr>
                      ) : null}
                      </Fragment>
                    ))}
                  </tbody>
                  {grp === "All" && !find.trim() && latestY ? (
                    <tfoot>
                      {penalties !== null ? (
                        <tr className="border-t text-muted-foreground">
                          <td className="px-4 py-2.5"><div className="flex items-start gap-2"><span className="mt-[5px] inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: C.grey }} /><span className="min-w-0">Penalties<span className="block text-xs font-normal">Collected by HMRC, not a tax</span></span></div></td>
                          <td className="hidden px-4 py-2.5 md:table-cell">Other taxes and levies</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{mFmt(penalties)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">–</td>
                          <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">–</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{nf(1, 1).format((penalties / latestY.total) * 100)}%</td>
                        </tr>
                      ) : null}
                      <tr className="border-t-2 font-semibold">
                        <td className="px-4 py-2.5">Total HMRC receipts</td>
                        <td className="hidden px-4 py-2.5 md:table-cell"></td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{mFmt(latestY.total)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{latestY.chg !== null ? pctF(latestY.chg) : "–"}</td>
                        <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{totalChgBasePct !== null ? pctF(totalChgBasePct) : "–"}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">100%</td>
                      </tr>
                    </tfoot>
                  ) : null}
                </table>
              </div>
              <Note>On a phone the table shows receipts, the change on last year and the share; the group and the change since {baseLabel} appear on wider screens. A dash means there is no figure to compare with, for example a tax that did not exist in {baseLabel}. Every tax plus penalties adds up to total HMRC receipts (allow for rounding). {srcName}.</Note>
            </Section>

            <Section title="Month by Month" intro="Monthly receipts, from HMRC's monthly statistics. Figures from April 2026 are provisional.">
              <div className="grid gap-4 md:grid-cols-3">
                {kMon && <TaxCard shareId="latest-month" shareSubject="HMRC tax receipts" shareTitle="HMRC tax receipts, latest month" accent={C.green} label="Latest month" value={kMon.value} prior={kMon.prior} priorPeriod={kMon.priorPeriod} period={kMon.period} note="Total receipts in the latest month, against the same month a year earlier." source={kMon.source} url={kMon.url} />}
                {kYtd && <TaxCard shareId="year-to-date" shareSubject="HMRC tax receipts" shareTitle="HMRC tax receipts, financial year to date" shareNote="Provisional. Not a like-for-like comparison with last year." accent={C.green} label="Financial year to date" value={kYtd.value} prior={kYtd.prior} priorPeriod={kYtd.priorPeriod} period={kYtd.period} note="Provisional. Not a like-for-like comparison, see the note below." source={kYtd.source} url={kYtd.url} />}
                {kR12 && <TaxCard shareId="last-12-months" shareSubject="HMRC tax receipts" shareTitle="HMRC tax receipts, last 12 months" accent={C.green} label="Last 12 months" value={kR12.value} prior={kR12.prior} priorPeriod={kR12.priorPeriod} period={kR12.period} note="Total receipts over the latest 12 months, against the 12 months before." source={kR12.source} url={kR12.url} />}
              </div>
              <div className="flex flex-wrap gap-2">
                {MSER.map((s) => <Pill key={s.key} on={mKey === s.key} onClick={() => setMKey(s.key)}>{s.label}</Pill>)}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <ChartCard shareId="monthly-receipts" accent={MCOL[mKey]} title={"Monthly receipts: " + MSER.filter((s) => s.key === mKey)[0].label} series={[{ name: MSER.filter((s) => s.key === mKey)[0].label, pts: monthWin(monthPts(mKey)), color: MCOL[mKey] }]} fmtTick={(v) => "£" + nf(0, 1).format(v) + "bn"} fmtTip={(v) => bnF(v)} source={srcName} url={srcUrl} note="Last five years. Monthly figures swing with payment dates, for example Self Assessment in January and July." head={(p) => MSER.filter((s) => s.key === mKey)[0].label + " receipts were " + bnF(p.v) + " in " + p.label} />
                <ChartCard shareId="rolling-12-months" shareTitle="HMRC tax receipts, rolling 12-month total" accent={C.green} title="Total over the last 12 months" series={[{ name: "Rolling 12 months", pts: monthWin(monthPts("r12")), color: C.green }]} fmtTick={(v) => "£" + fmt(v) + "bn"} fmtTip={(v) => bnF(v)} source={srcName} url={srcUrl} note="Each point adds up the 12 months to that date, which smooths out the monthly swings." head={(p) => "HMRC tax receipts were " + bnF(p.v) + " in the 12 months to " + p.label} />
              </div>
              <Panel fit title="A note on comparing with last year" foot={<span>{srcName}</span>}>
                <Note>From August 2026, HMRC aligned monthly Income Tax, National Insurance and VAT receipts to its accounting data, applied back to April 2026. HMRC says that because this is the first year, year-on-year and year-to-date comparisons should be read with caution. {meta["Provisional Note"] || ""}</Note>
              </Panel>
            </Section>

            <section className="space-y-2 rounded-[22px] p-5 text-sm leading-relaxed md:p-6" style={{ background: CREAM }}>
              <h2 className="text-lg font-bold">About These Figures</h2>
              <p>Source: <a href={srcUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{meta["Source"] || srcName}</a>. {meta["Published"] ? "Published " + meta["Published"] + ". " : ""}{meta["Next Update"] ? "Next update " + meta["Next Update"] + "." : ""}</p>
              <p>All amounts are cash amounts and are not adjusted for inflation. {meta["Local Taxes Note"] || ""}</p>
              <p>{meta["Counting Note"] || ""} {meta["Groups Note"] || ""}</p>
              <p>{meta["Provisional Note"] || ""}</p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
