import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, Share2, Link2, Image as ImageIcon } from "lucide-react";

const LINK = "font-medium text-foreground underline underline-offset-2";
const URL_CSS = "https://www.gov.uk/government/collections/civil-service-statistics";
const URL_PSE = "https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/publicsectorpersonnel";
// The small site tag on each card was removed; share images carry the brand instead.
function Brand() {
  return null;
}
function CardHead({ title, share }: { title: string; share?: () => ShareSpec }) {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="flex items-center gap-1">
        <Brand />
        {share ? <ShareMenu spec={share} /> : null}
      </div>
    </div>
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
const FOOT = "mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-t pt-2.5 text-[11px] text-muted-foreground";

const ds = datasource.define({ kpis: "kpis", trend: "trend", summary: "summary", history: "history", orgs: "orgs" });

const kpiSelect = q.select({
  metric: "Metric", group: "Group", value: "Value", unit: "Unit", prev: "Previous", changePct: "Change (%)",
  period: "Period", prevPeriod: "Previous Period", note: "Note", sort: "Sort",
});
const trendSelect = q.select({ quarter: "Quarter", year: "Year", qn: "Quarter No", hc: "Headcount (thousands)", annual: "Annual Headcount (thousands)" });
const sumSelect = q.select({
  name: "Department", hc: "Headcount", fte: "FTE", share: "Share (%)", prev: "Previous Headcount", change: "Change", changePct: "Change (%)",
  baseYear: "Base Year", baseHc: "Base Headcount", sinceBase: "Change Since Base (%)", orgCount: "Organisations", largest: "Largest Organisation",
  purpose: "Purpose", source: "Purpose Source", type: "Type", period: "Period", sort: "Sort",
});
const histSelect = q.select({ year: "Year", name: "Department", hc: "Headcount" });
const orgSelect = q.select({ year: "Year", dept: "Department", org: "Organisation", hc: "Headcount", fte: "FTE", kind: "Row Type" });

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const fmt = (v: number) => nf(0, 0).format(v);
const pct = (v: number) => (v > 0 ? "+" : "") + nf(1, 1).format(v) + "%";
const arrow = (v: number) => (v > 0 ? "▲" : v < 0 ? "▼" : "•");

const GREEN = "var(--c-ink)";
const BLUE = "var(--c-ink)";
const RED = "var(--c-ink)";
const TEAL = "var(--c-ink)";
const PURPLE = "var(--c-ink)";
const ORANGE = "var(--c-ink)";
const topBar = (c: string) => ({ borderTop: "4px solid " + c });
const BRASS = "var(--c-s3)"; // mint, the second colour (was mustard)

// ---------- The Civic 10DS card look (as on the Immigration page) ----------
const MINT = "var(--c-s3)";
const CREAM = "var(--c-card)";
const C10_CSS = ".c10-lead .c10-strip{background:var(--c-ink) !important}.c10-lead .c10-strip span[style]{color:var(--c-ink) !important}.c10-lead .c10-strip a{color:var(--c-comp) !important}.c10-strip .text-muted-foreground{color:var(--c-comp) !important}.c10-strip .text-foreground{color:var(--c-card) !important}.c10-strip svg{color:var(--c-comp)}.c10-lead [style*=\"color\"],.c10-lead [class*=\"text-red\"],.c10-lead [class*=\"text-emerald\"],.c10-lead [class*=\"text-green\"],.c10-lead [class*=\"text-amber\"]{color:var(--c-card) !important}.c10-lead [class*=\"bg-muted\"]{background:var(--c-on-ink-18) !important}.c10-lead{background:var(--c-ink) !important;border-color:var(--c-ink) !important;color:var(--c-card)}.c10-lead .text-muted-foreground{color:var(--c-raised) !important}.c10-lead .text-foreground,.c10-lead .text-card-foreground{color:var(--c-card) !important}.c10-lead button{color:var(--c-raised)}.c10-lead .bg-card.shadow-lg{color:var(--c-ink)}.c10-lead .bg-card.shadow-lg button{color:var(--c-ink) !important}.c10-lead .bg-card.shadow-lg [style*='color']{color:var(--c-ink) !important}.c10-lead .bg-card.shadow-lg [class*='bg-muted']{background:transparent !important}.c10-lead .bg-card.shadow-lg button:hover{background:var(--c-raised) !important}.c10-strip a{color:var(--c-comp);text-decoration:underline;text-underline-offset:2px}.c10-strip a:hover{color:var(--c-card)}.c10-strip p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";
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
        {compact && children ? null : <span className="whitespace-nowrap text-[12px] font-bold text-white">Civic 10 Downing Street</span>}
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
  yFmt?: (v: number) => string;
  marker?: { x: number; y: number; label: string }; // e.g. same point last year
  legend?: { label: string; color: string; dashed?: boolean }[];
  table?: { head: string[]; rows: string[][]; hi?: number; align?: ("left" | "right")[] };
  foot: string; // "Source: X · detail" (used when source/status are not given)
  source?: string;
  status?: string; // e.g. "Official statistics · as at 28 Oct 2026 · provisional"
};
const SHARE_TOPIC = "Civil Service";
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
    const rows = t.rows.slice(0, Math.max(1, Math.floor((bottom - top) / 34) - 1));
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
    const n = Math.max(1, Math.min(spec.bars.length, Math.floor((bottom - top) / 24)));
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

const KPI_COL: Record<string, string> = { cs_headcount: GREEN, cs_fte: BLUE, cs_latest_quarter: TEAL, cs_since_base: ORANGE, cs_since_2016: PURPLE, cs_top5: RED };

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}

function useAll(query: any): { rows: any[]; ready: boolean; failed: boolean } {
  const { data, status, hasNextPage, fetchNextPage, isFetching } = query;
  useEffect(() => {
    if (hasNextPage && !isFetching) fetchNextPage();
  }, [hasNextPage, isFetching]);
  const rows = useMemo(() => (data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any), [data]);
  return { rows, ready: status === "success" && !hasNextPage, failed: status === "error" };
}

const cleanOrg = (s: string) => s.replace(/\s*\(excl\.? agencies\)/i, " (core department)");

/* ---------- national line chart ---------- */
type Pt = { label: string; year: number; qn: number; hc: number; annual: number | null };

function TrendChart({ pts }: { pts: Pt[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 760, H = 320, L = 52, R = 16, T = 16, B = 34;
  if (pts.length < 2) return null;
  const vals = pts.map((p) => p.hc);
  const lo = Math.floor((Math.min(...vals) - 10) / 50) * 50;
  const hi = Math.ceil((Math.max(...vals) + 5) / 50) * 50;
  const x = (i: number) => L + (i / (pts.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const path = pts.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.hc).toFixed(1)).join(" ");
  const yTicks: number[] = [];
  for (let v = lo; v <= hi; v += 50) yTicks.push(v);
  const span = pts[pts.length - 1].year - pts[0].year;
  const step = span > 14 ? 5 : span > 8 ? 2 : 1;
  const xTicks = pts.map((p, i) => ({ p, i })).filter(({ p }) => p.qn === 1 && p.year % step === 0);
  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - L) / (W - L - R)) * (pts.length - 1));
    setHover(Math.max(0, Math.min(pts.length - 1, i)));
  };
  const hp = hover !== null ? pts[hover] : null;
  const last = pts[pts.length - 1];
  return (
    <div className="relative">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label="Civil Service headcount over time">
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth={1} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground" fontSize={11}>{v}k</text>
          </g>
        ))}
        {xTicks.map(({ p, i }) => (
          <text key={p.label} x={x(i)} y={H - 10} textAnchor="middle" className="fill-muted-foreground" fontSize={11}>{p.year}</text>
        ))}
        <path d={path} fill="none" stroke={BLUE} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => (p.annual !== null ? <circle key={p.label} cx={x(i)} cy={y(p.hc)} r={3.5} className="fill-background" stroke={BLUE} strokeWidth={2} /> : null))}
        <circle cx={x(pts.length - 1)} cy={y(last.hc)} r={4.5} fill={BLUE} />
        {hp && (
          <g>
            <line x1={x(hover as number)} x2={x(hover as number)} y1={T} y2={H - B} className="stroke-muted-foreground" strokeDasharray="3 3" />
            <circle cx={x(hover as number)} cy={y(hp.hc)} r={5} fill={BLUE} />
          </g>
        )}
      </svg>
      {hp && (
        <div
          className="pointer-events-none absolute top-2 rounded-lg border bg-background px-3 py-2 text-sm shadow-md"
          style={{ left: Math.min(Math.max((x(hover as number) / W) * 100, 12), 78) + "%", transform: "translateX(-50%)" }}
        >
          <p className="font-semibold">{hp.label}</p>
          <p className="tabular-nums">{fmt(hp.hc * 1000)} civil servants</p>
          {hp.annual !== null ? <p className="text-xs text-muted-foreground">Annual count (31 March): {fmt(Math.round(hp.annual * 1000))}</p> : null}
        </div>
      )}
    </div>
  );
}

function Spark({ pts, w = 84, h = 26 }: { pts: { year: number; hc: number }[]; w?: number; h?: number }) {
  if (pts.length < 2) return <span className="text-xs text-muted-foreground">New</span>;
  const lo = Math.min(...pts.map((p) => p.hc)), hi = Math.max(...pts.map((p) => p.hc));
  const rng = hi - lo || 1;
  const x = (i: number) => 2 + (i / (pts.length - 1)) * (w - 4);
  const y = (v: number) => 3 + (1 - (v - lo) / rng) * (h - 6);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <path d={pts.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.hc).toFixed(1)).join(" ")} fill="none" stroke={BLUE} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(pts.length - 1)} cy={y(pts[pts.length - 1].hc)} r={2.5} fill={BLUE} />
    </svg>
  );
}

function Delta({ v }: { v: number | null }) {
  if (v === null) return <span className="text-muted-foreground">–</span>;
  return (
    <span className="tabular-nums">
      <span className="text-xs text-muted-foreground">{arrow(v)} </span>
      {pct(v)}
    </span>
  );
}

type Dept = {
  name: string; hc: number; fte: number | null; share: number | null; prev: number | null; changePct: number | null;
  baseYear: number | null; sinceBase: number | null; orgCount: number; purpose: string; source: string; type: string; sort: number;
};

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "The Size of the Civil Service" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Section subtitle",
    initialValue: "How many people work in the Civil Service, how that has changed, and which departments they work in. Official figures from the Cabinet Office and the Office for National Statistics.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Sources: Cabinet Office, Civil Service Statistics (annual, headcount at 31 March; Table 11); Office for National Statistics, Public sector employment (quarterly, seasonally adjusted, rounded to the nearest thousand). Descriptions are each organisation's own wording on GOV.UK. Headcount counts people; full-time equivalent (FTE) counts working time. Departments are shown as structured today: earlier years move each organisation into the department it belongs to now, matched by name. Where a department was created, merged or heavily reorganised, its history starts from the first year that is comparable, so reorganisations are not shown as job gains or losses. Civil servants working for the Scottish and Welsh Governments are included in the official Civil Service total. Annual figures are rounded to the nearest 5.",
  });

  const kQ = useAll(useRecords({ from: ds.kpis, select: kpiSelect, count: 100 }));
  const tQ = useAll(useRecords({ from: ds.trend, select: trendSelect, count: 100 }));
  const sQ = useAll(useRecords({ from: ds.summary, select: sumSelect, count: 100 }));
  const hQ = useAll(useRecords({ from: ds.history, select: histSelect, count: 100 }));
  const oQ = useAll(useRecords({ from: ds.orgs, select: orgSelect, count: 100 }));

  const [from, setFrom] = useState<number>(2010);
  const [sortBy, setSortBy] = useState<string>("size");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const loading = ![kQ, tQ, sQ, hQ, oQ].every((x) => x.ready || x.failed);
  const failed = kQ.failed || sQ.failed;

  const kpis = useMemo(
    () =>
      kQ.rows
        .map((f) => ({
          metric: String(f.metric ?? "").trim(), value: toNum(f.value), unit: String(f.unit ?? "").trim(), prev: toNum(f.prev),
          changePct: toNum(f.changePct), period: String(f.period ?? "").trim(), prevPeriod: String(f.prevPeriod ?? "").trim(),
          note: String(f.note ?? "").trim(), sort: toNum(f.sort) ?? 0,
        }))
        .filter((k) => k.metric && k.value !== null)
        .sort((a, b) => a.sort - b.sort),
    [kQ.rows]
  );
  const kp = (id: string) => kpis.find((k) => k.metric === id);

  const pts: Pt[] = useMemo(
    () =>
      tQ.rows
        .map((f) => ({ label: String(f.quarter ?? "").trim(), year: toNum(f.year) ?? 0, qn: toNum(f.qn) ?? 0, hc: toNum(f.hc) as number, annual: toNum(f.annual) }))
        .filter((p) => p.label && p.hc !== null && p.year)
        .sort((a, b) => a.year - b.year || a.qn - b.qn),
    [tQ.rows]
  );
  const shown = pts.filter((p) => p.year >= from);

  const depts: Dept[] = useMemo(
    () =>
      sQ.rows
        .map((f) => ({
          name: String(f.name ?? "").trim(), hc: toNum(f.hc) as number, fte: toNum(f.fte), share: toNum(f.share), prev: toNum(f.prev),
          changePct: toNum(f.changePct), baseYear: toNum(f.baseYear), sinceBase: toNum(f.sinceBase), orgCount: toNum(f.orgCount) ?? 0,
          purpose: String(f.purpose ?? "").trim(), source: String(f.source ?? "").trim(), type: String(f.type ?? "").trim(), sort: toNum(f.sort) ?? 0,
        }))
        .filter((d) => d.name && d.hc !== null),
    [sQ.rows]
  );

  const history = useMemo(() => {
    const m: Record<string, { year: number; hc: number }[]> = {};
    hQ.rows.forEach((f) => {
      const n = String(f.name ?? "").trim(), y = toNum(f.year), v = toNum(f.hc);
      if (n && y !== null && v !== null) (m[n] = m[n] || []).push({ year: y, hc: v });
    });
    Object.values(m).forEach((a) => a.sort((p, r) => p.year - r.year));
    return m;
  }, [hQ.rows]);

  const orgsByDept = useMemo(() => {
    const cur: Record<string, { org: string; hc: number | null; prev: number | null }[]> = {};
    const prevMap: Record<string, number> = {};
    const rows = oQ.rows.map((f) => ({ year: toNum(f.year) ?? 0, dept: String(f.dept ?? "").trim(), org: String(f.org ?? "").trim(), hc: toNum(f.hc), kind: String(f.kind ?? "").trim() }));
    const years = Array.from(new Set(rows.map((r) => r.year))).sort((a, b) => a - b);
    const L = years[years.length - 1];
    const P = years.length > 1 ? years[years.length - 2] : null;
    rows.filter((r) => r.year === P && r.kind !== "Total" && r.kind !== "Department total").forEach((r) => (prevMap[r.org] = r.hc ?? 0));
    rows
      .filter((r) => r.year === L && r.kind !== "Total" && r.kind !== "Department total")
      .forEach((r) => {
        (cur[r.dept] = cur[r.dept] || []).push({ org: r.org, hc: r.hc, prev: prevMap[r.org] !== undefined ? prevMap[r.org] : null });
      });
    Object.values(cur).forEach((a) => a.sort((x, y) => (y.hc ?? 0) - (x.hc ?? 0)));
    return cur;
  }, [oQ.rows]);

  const list = useMemo(() => {
    const qy = query.trim().toLowerCase();
    let a = depts.filter((d) => !qy || d.name.toLowerCase().includes(qy) || d.purpose.toLowerCase().includes(qy));
    if (sortBy === "size") a = [...a].sort((x, y) => y.hc - x.hc);
    else if (sortBy === "grow") a = [...a].filter((d) => d.changePct !== null).sort((x, y) => (y.changePct as number) - (x.changePct as number));
    else if (sortBy === "shrink") a = [...a].filter((d) => d.changePct !== null).sort((x, y) => (x.changePct as number) - (y.changePct as number));
    else if (sortBy === "name") a = [...a].sort((x, y) => x.name.localeCompare(y.name));
    return a;
  }, [depts, sortBy, query]);
  const visible = showAll || query ? list : list.slice(0, 15);
  const maxHc = Math.max(...depts.map((d) => d.hc), 1);

  const hc = kp("cs_headcount");
  const period = hc?.period ?? "";

  const specTrend = (): ShareSpec => {
    const last = shown[shown.length - 1];
    const first = shown[0];
    const d = first && last ? (last.hc - first.hc) * 1000 : null;
    return {
      id: "headcount-trend",
      title: "UK Civil Service Size Over Time",
      topic: "Civil Service",
      date: last ? last.label : undefined,
      headline: last && first && d !== null && first !== last ? `Civil Service headcount is ${fmt(last.hc * 1000)}, ${d >= 0 ? "up" : "down"} ${fmt(Math.abs(d))} since ${first.label}` : undefined,
      change: last && first && first.hc && first !== last ? `${arrow(last.hc - first.hc)} ${pct(((last.hc - first.hc) / first.hc) * 100)} since ${first.label}` : undefined,
      subtitle: "Civil servants, quarterly, " + (shown[0] ? shown[0].label : "") + " to " + (last ? last.label : ""),
      xLabels: shown.map((p) => p.label),
      yFmt: (v) => fmt(v) + "k",
      lines: [{ pts: shown.map((p, i) => ({ x: i, y: p.hc })), color: GREEN, label: last ? "Civil servants: " + fmt(last.hc * 1000) : "Civil servants" }],
      foot: "Source: ONS · Public sector employment, quarterly, seasonally adjusted",
    };
  };
  const specDepts = (): ShareSpec => {
    const byChange = sortBy === "grow" || sortBy === "shrink";
    const top = list.slice(0, 10);
    const t0 = top[0];
    const headline = !t0
      ? undefined
      : sortBy === "size"
      ? `${t0.name} is the largest department, with ${fmt(t0.hc)} civil servants`
      : sortBy === "grow" && t0.changePct !== null && t0.changePct > 0
      ? `${t0.name} grew the most, ${pct(t0.changePct)} on the year before`
      : sortBy === "shrink" && t0.changePct !== null && t0.changePct < 0
      ? `${t0.name} shrank the most, ${pct(t0.changePct)} on the year before`
      : undefined;
    return {
      topic: "Civil Service",
      date: period || undefined,
      headline,
      id: "departments",
      title: "UK Civil Service by department" + (sortBy === "grow" ? ": fastest growing" : sortBy === "shrink" ? ": fastest shrinking" : sortBy === "name" ? "" : ": largest"),
      subtitle: (byChange ? "Change in headcount on the year before, at " : "Headcount at ") + period + (list.length > top.length ? ". " + top.length + " of " + list.length + " departments shown" : ""),
      bars: top.map((d) => (byChange ? { label: d.name, value: Math.abs(d.changePct as number), text: pct(d.changePct as number) + " (" + fmt(d.hc) + ")" } : { label: d.name, value: d.hc, text: fmt(d.hc) })),
      foot: "Source: Cabinet Office · Civil Service Statistics, Table 11",
    };
  };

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
      <div className="content space-y-8">
        <div>
          <style>{C10_CSS}</style>
          <Eyebrow>Civil service</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-36 rounded-2xl" />
            ))}
          </div>
        )}
        {failed && <p className="rounded-xl border p-6 text-center text-muted-foreground">The latest figures couldn't be loaded. Please refresh the page.</p>}

        {!loading && !failed && (
          <>
            {kpis.length > 0 && (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {["cs_headcount", "cs_fte", "cs_latest_quarter", "cs_since_base", "cs_since_2016", "cs_top5"].map((id, c10i) => {
                  const k = kp(id);
                  if (!k) return null;
                  const labels: Record<string, string> = {
                    cs_headcount: "Civil servants (headcount)", cs_fte: "Full-time equivalent", cs_latest_quarter: "Latest quarterly estimate (ONS)",
                    cs_since_base: "Change since " + (k.prevPeriod || ""), cs_since_2016: "Change since " + (k.prevPeriod || ""), cs_top5: "In the five largest departments",
                  };
                  const isPct = k.unit === "%";
                  const big = id === "cs_latest_quarter" ? fmt((k.value as number) * 1000) : isPct ? (id === "cs_top5" ? nf(1, 1).format(k.value as number) + "%" : pct(k.value as number)) : fmt(k.value as number);
                  return (
                    <div key={id} data-share-id={id.replace(/_/g, "-")} className={"flex flex-col rounded-[22px] border bg-card p-4 shadow-sm md:p-5" + (c10i === 0 ? " c10-lead" : "")} style={topBar(KPI_COL[id] ?? GREEN)}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 text-sm font-semibold leading-snug">{labels[id]}</p>
                        <div className="-my-2 -mr-2 shrink-0">
                          <ShareMenu
                            spec={(): ShareSpec => {
                              const hasCh = k.prev !== null && k.changePct !== null;
                              const ch = hasCh ? `, ${(k.changePct as number) >= 0 ? "up" : "down"} ${nf(1, 1).format(Math.abs(k.changePct as number))}% on ${k.prevPeriod}` : "";
                              const v = k.value as number;
                              const headline =
                                id === "cs_headcount"
                                  ? `Civil Service headcount is ${big}${ch}`
                                  : id === "cs_fte"
                                  ? `The Civil Service is ${big} full-time equivalent staff${ch}`
                                  : id === "cs_latest_quarter"
                                  ? `The latest ONS estimate is ${big} civil servants${ch}`
                                  : (id === "cs_since_base" || id === "cs_since_2016") && k.prevPeriod
                                  ? `Civil Service headcount is ${v >= 0 ? "up" : "down"} ${nf(1, 1).format(Math.abs(v))}% since ${k.prevPeriod}`
                                  : id === "cs_top5"
                                  ? `${nf(1, 1).format(v)}% of civil servants work in the five largest departments`
                                  : undefined;
                              const annual = pts.filter((p) => p.annual !== null);
                              const spark =
                                id === "cs_headcount" && annual.length > 2
                                  ? annual.map((p) => ({ x: p.year, y: (p.annual as number) * 1000 }))
                                  : id === "cs_latest_quarter" && pts.length > 2
                                  ? pts.map((p) => ({ x: p.year + (p.qn - 1) / 4, y: p.hc * 1000 }))
                                  : undefined;
                              return {
                                id: id.replace(/_/g, "-"),
                                title: "UK Civil Service: " + labels[id].charAt(0).toLowerCase() + labels[id].slice(1),
                                topic: "Civil Service",
                                date: k.period || undefined,
                                headline,
                                figure: big,
                                change: hasCh ? `${arrow(k.changePct as number)} ${pct(k.changePct as number)} on ${k.prevPeriod}` : undefined,
                                figureNote:
                                  [!isPct ? (id === "cs_fte" ? "Full-time equivalent." : "People.") : "", id === "cs_top5" && k.prev !== null ? nf(1, 1).format(k.prev) + "% in " + k.prevPeriod + "." : "", k.note]
                                    .filter(Boolean)
                                    .join(" ") || undefined,
                                spark,
                                sparkLabel: spark ? (id === "cs_headcount" ? "Headcount, annual count" : "Quarterly estimate") : undefined,
                                sparkXFmt: spark ? (x: number) => String(Math.floor(x)) : undefined,
                                foot: id === "cs_latest_quarter" ? "Source: ONS · Public sector employment, quarterly, seasonally adjusted" : "Source: Cabinet Office · Civil Service Statistics",
                              };
                            }}
                          />
                        </div>
                      </div>
                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-3xl font-bold tabular-nums tracking-tight">{big}</span>
                        {!isPct ? <span className="text-sm text-muted-foreground">{id === "cs_fte" ? "FTE" : "people"}</span> : null}
                      </div>
                      {k.prev !== null && k.changePct !== null ? (
                        <p className="mt-1 text-sm tabular-nums text-muted-foreground">
                          {arrow(k.changePct)} {pct(k.changePct)} on {k.prevPeriod}
                        </p>
                      ) : null}
                      {id === "cs_top5" && k.prev !== null ? <p className="mt-1 text-sm tabular-nums text-muted-foreground">{nf(1, 1).format(k.prev)}% in {k.prevPeriod}</p> : null}
                      <p className="mt-auto pt-3 text-xs leading-snug text-muted-foreground">
                        {k.period ? <span className="font-medium">{k.period}. </span> : null}
                        {k.note}
                      </p>
                      <BrandStrip pad="p4" compact><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
                        <a href={id === "cs_latest_quarter" ? URL_PSE : URL_CSS} target="_blank" rel="noopener noreferrer" className="max-w-full underline underline-offset-2 hover:text-foreground">{id === "cs_latest_quarter" ? "ONS public sector employment" : "Cabinet Office Civil Service Statistics"}</a>
                      </div></BrandStrip>
                    </div>
                  );
                })}
              </div>
            )}

            {pts.length > 1 && (
              <div data-share-id="headcount-trend" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(BLUE)}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardHead title="UK Civil Service headcount" share={specTrend} />
                    <h3 className="text-lg font-semibold tracking-tight">UK Civil Service Size Over Time</h3>
                    <p className="text-sm text-muted-foreground">Civil servants, quarterly (thousands). Circles mark the Cabinet Office annual count at 31 March.</p>
                  </div>
                  <div className="flex flex-wrap gap-1 rounded-lg border p-1 text-sm font-medium">
                    {[{ y: 1999, l: "All" }, { y: 2010, l: "Since 2010" }, { y: 2016, l: "Since 2016" }, { y: 2020, l: "Since 2020" }].map((o) => (
                      <button key={o.y} onClick={() => setFrom(o.y)} className={"rounded-md px-3 py-1.5 transition-colors " + (from === o.y ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                        {o.l}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-4">
                  <TrendChart pts={shown} />
                </div>
                <p className="mt-3 text-xs text-muted-foreground">Source: <a href={URL_PSE} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">ONS public sector employment</a> (quarterly) and <a href={URL_CSS} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">Cabinet Office Civil Service Statistics</a> (31 March).</p>
                <BrandStrip pad="p5" />
              </div>
            )}

            <div data-share-id="departments" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(ORANGE)}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <CardHead title="UK Civil Service by department" share={specDepts} />
                  <h3 className="text-lg font-semibold tracking-tight">Every Department</h3>
                  <p className="text-sm text-muted-foreground">
                    {depts.length} departments and what they do, at {period}. Select one to see its purpose, the organisations inside it and how it has changed.
                  </p>
                </div>
                <div className="flex w-full flex-wrap gap-2 md:w-auto">
                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search departments"
                      className="h-11 w-full rounded-xl border-2 bg-background pl-9 pr-3 text-base shadow-sm outline-none focus:border-primary sm:text-sm"
                      aria-label="Search departments"
                    />
                  </div>
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="h-11 w-full rounded-xl border bg-background px-3 text-sm font-medium sm:w-auto" aria-label="Sort departments">
                    <option value="size">Largest first</option>
                    <option value="grow">Fastest growing (last year)</option>
                    <option value="shrink">Fastest shrinking (last year)</option>
                    <option value="name">A to Z</option>
                  </select>
                </div>
              </div>

              <div className="mt-5 hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_5rem_6rem_6.5rem] gap-x-4 px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid">
                <span>Department</span>
                <span>Headcount</span>
                <span className="text-right">Share</span>
                <span className="text-right">Last year</span>
                <span className="text-right">Trend</span>
              </div>
              <ul className="divide-y">
                {visible.map((d) => {
                  const isOpen = open === d.name;
                  const h = history[d.name] || [];
                  const orgs = orgsByDept[d.name] || [];
                  return (
                    <li key={d.name}>
                      <button
                        onClick={() => setOpen(isOpen ? null : d.name)}
                        aria-expanded={isOpen}
                        className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 text-left transition-colors hover:bg-muted/50 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_5rem_6rem_6.5rem]"
                      >
                        <span className="min-w-0">
                          <span className="block font-semibold leading-snug">{d.name}</span>
                          {d.type && d.type !== "Other" ? <span className="text-xs text-muted-foreground">{d.type}</span> : null}
                        </span>
                        <span className="flex items-center gap-3 md:contents">
                          <span className="flex min-w-0 items-center gap-3">
                            <span className="hidden h-2.5 flex-1 rounded-full bg-muted/60 md:block">
                              <span className="block h-full rounded-full" style={{ width: Math.max(1.5, (d.hc / maxHc) * 100) + "%", backgroundColor: BLUE }} />
                            </span>
                            <span className="text-right font-semibold tabular-nums md:w-16">{fmt(d.hc)}</span>
                          </span>
                          <span className="hidden text-right text-sm tabular-nums md:block">{d.share !== null ? nf(1, 1).format(d.share) + "%" : "–"}</span>
                          <span className="hidden text-right text-sm md:block"><Delta v={d.changePct} /></span>
                          <span className="hidden justify-self-end md:block"><Spark pts={h} /></span>
                        </span>
                      </button>
                      {isOpen && (
                        <div className="mb-3 grid gap-6 rounded-xl bg-muted/30 p-4 md:grid-cols-2 md:p-5">
                          <div className="space-y-3">
                            <p className="text-sm font-semibold">What it does</p>
                            {d.purpose ? (
                              <p className="text-sm leading-relaxed">{d.purpose}</p>
                            ) : (
                              <p className="text-sm text-muted-foreground">No description of this body is published on GOV.UK under this name.</p>
                            )}
                            {d.source ? (
                              <a href={d.source} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-medium text-primary underline underline-offset-2">
                                Read more on GOV.UK
                              </a>
                            ) : null}
                            <dl className="grid grid-cols-2 gap-3 pt-2 text-sm">
                              <div>
                                <dt className="text-xs text-muted-foreground">Headcount</dt>
                                <dd className="font-semibold tabular-nums">{fmt(d.hc)}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-muted-foreground">Full-time equivalent</dt>
                                <dd className="font-semibold tabular-nums">{d.fte !== null ? fmt(d.fte) : "–"}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-muted-foreground">Change on last year</dt>
                                <dd className="font-semibold"><Delta v={d.changePct} />{d.prev !== null ? <span className="block text-xs font-normal text-muted-foreground">from {fmt(d.prev)}</span> : null}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-muted-foreground">{d.baseYear ? "Since 31 March " + d.baseYear : "Longer-term change"}</dt>
                                <dd className="font-semibold"><Delta v={d.sinceBase} /></dd>
                              </div>
                            </dl>
                          </div>
                          <div className="space-y-5">
                            {h.length > 1 && (
                              <div>
                                <p className="mb-2 text-sm font-semibold">Headcount at 31 March</p>
                                <div className="flex h-28 items-end gap-2">
                                  {(() => {
                                    const lo = Math.min(...h.map((p) => p.hc)), hi = Math.max(...h.map((p) => p.hc));
                                    return h.map((p) => (
                                      <div key={p.year} className="flex flex-1 flex-col items-center justify-end gap-1">
                                        <span className="text-[10px] tabular-nums text-muted-foreground">{p.hc >= 10000 ? nf(0, 0).format(Math.round(p.hc / 1000)) + "k" : fmt(p.hc)}</span>
                                        <div className="w-full rounded-t" style={{ backgroundColor: BLUE, height: 8 + ((p.hc - lo * 0.9) / (hi - lo * 0.9 || 1)) * 70 + "px" }} />
                                        <span className="text-[10px] text-muted-foreground">{"’" + String(p.year).slice(2)}</span>
                                      </div>
                                    ));
                                  })()}
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">Bars start part-way up, so compare the labels, not the heights.</p>
                              </div>
                            )}
                            {orgs.length > 0 && (
                              <div>
                                <p className="mb-2 text-sm font-semibold">Organisations inside it ({orgs.length})</p>
                                <ul className="space-y-1.5 text-sm">
                                  {orgs.map((o) => (
                                    <li key={o.org} className="flex items-baseline justify-between gap-3">
                                      <span className="leading-snug">{cleanOrg(o.org)}</span>
                                      <span className="shrink-0 tabular-nums">
                                        <span className="font-semibold">{o.hc !== null ? fmt(o.hc) : "–"}</span>
                                        {o.prev !== null && o.hc !== null && o.prev > 0 ? (
                                          <span className="ml-2 text-xs text-muted-foreground">{arrow(o.hc - o.prev)} {pct(((o.hc - o.prev) / o.prev) * 100)}</span>
                                        ) : null}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
                {visible.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No departments match your search.</li>}
              </ul>
              {!query && list.length > 15 && (
                <button onClick={() => setShowAll(!showAll)} className="mt-4 w-full rounded-lg border py-2.5 text-sm font-medium transition-colors hover:bg-muted">
                  {showAll ? "Show fewer" : "Show all " + list.length + " departments"}
                </button>
              )}
              <div className={FOOT + " mt-4"}>
                <a href={URL_CSS} target="_blank" rel="noopener noreferrer" className="max-w-full underline underline-offset-2 hover:text-foreground">Cabinet Office Civil Service Statistics, Table 11</a>
                <Brand />
              </div>
              <BrandStrip pad="p5" />
            </div>

            <section className="rounded-[22px] p-5 md:p-6" style={{ background: CREAM }}>
  <h2 className="text-lg font-bold">About These Figures</h2>
  <ul className="mt-3 space-y-2 text-sm leading-relaxed">
              <ExpandInfo plain q="Who counts as a civil servant?">
                People who work for central government departments and their agencies, such as HMRC, the Department for Work and Pensions, the Prison Service and the Home Office. Most public sector workers are not civil servants: NHS staff, teachers, police officers, council staff and the armed forces are counted separately.
              </ExpandInfo>
              <ExpandInfo plain q="What is the difference between headcount and full-time equivalent?">
                Headcount counts every person once. Full-time equivalent (FTE) counts working hours, so two people working half time count as one FTE. FTE is lower than headcount because many civil servants work part time.
              </ExpandInfo>
              <ExpandInfo plain q="Why are there two different totals?">
                The Cabinet Office counts everyone on 31 March each year, department by department. The ONS publishes a quicker quarterly estimate, seasonally adjusted and rounded to the nearest thousand. They are close but not identical.
              </ExpandInfo>
              <ExpandInfo plain q="Why do some departments' histories start later?">
                Departments are often merged, split or renamed. To avoid showing a reorganisation as jobs created or lost, each department's history only goes back to the first year it can be compared like for like.
              </ExpandInfo>
  </ul>
              <p className="pt-3 text-sm text-muted-foreground">
                See what each department spends on the <a href="/spending-page" className={LINK}>Spending page</a>, the government's big projects in <a href="/major-capital-projects" className={LINK}>Major Government Projects</a>, and the armed forces on the <a href="/defence-resilience-page" className={LINK}>Defence page</a>.
              </p>
            </section>

            <p className="text-xs leading-relaxed text-muted-foreground">{footnote}</p>
          </>
        )}
      </div>
    </div>
  );
}
