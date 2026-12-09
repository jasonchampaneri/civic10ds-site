import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowDown, ArrowUp, Minus, ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const ds = datasource.define({ kpis: "kpis", regions: "regions", trend: "trend", pay: "pay", ages: "ages", paye: "paye" });

// Payrolled employees from HMRC PAYE Real Time Information (added 24 Nov 2026 at the ONS Labour Market team's suggestion)
const payeSelect = q.select({ month: "Month", value: "Payrolled Employees", mChg: "Change on Month", yChg: "Change on Year", key: "Sort Key", note: "Note", source: "Source", link: "Source Link" });

const ageSelect = q.select({
  age: "Age Group",
  emp: "Employment Rate (%)",
  un: "Unemployment Rate (%)",
  ina: "Inactivity Rate (%)",
  empD: "Employment Change (pts)",
  unD: "Unemployment Change (pts)",
  inaD: "Inactivity Change (pts)",
  period: "Period",
});

const kpiSelect = q.select({
  metric: "Metric",
  value: "Value",
  unit: "Unit",
  yearAgo: "Year Ago",
  change: "Change",
  changeUnit: "Change Unit",
  period: "Period",
  source: "Source",
  note: "Note",
});
const regionSelect = q.select({
  region: "Region",
  type: "Type",
  emp: "Employment Rate (%)",
  un: "Unemployment Rate (%)",
  ina: "Inactivity Rate (%)",
  period: "Period",
  cc: "Claimant Rate (%)",
  ccPeriod: "Claimant Period",
});
const trendSelect = q.select({
  quarter: "Quarter",
  emp: "Employment Rate (%)",
  un: "Unemployment Rate (%)",
  ina: "Inactivity Rate (%)",
  key: "Sort Key",
});
const paySelect = q.select({
  month: "Month",
  pay: "Weekly Pay (£)",
  real: "Real Weekly Pay (£)",
  growth: "Pay Growth (%)",
  realGrowth: "Real Pay Growth (%)",
  cpi: "CPI Inflation (%)",
  key: "Sort Key",
});

const nf = (min: number, max: number) =>
  new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const GREEN = "var(--c-ink)";
const STONE = "var(--c-comp)";
const PAL = [GREEN];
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
const SHARE_TOPIC = "Jobs and pay";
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
const AGE_COL: Record<string, string> = { emp: GREEN, un: GREEN, ina: GREEN };
const ONS_LM = "https://www.ons.gov.uk/employmentandlabourmarket";
const LINK = "font-medium text-foreground underline underline-offset-2";
function Brand() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium normal-case tracking-normal text-muted-foreground" aria-label="Civic 10DS">
      <span className="inline-grid h-4 w-4 place-items-center rounded-[4px] text-[8px] font-bold leading-none text-white" style={{ backgroundColor: "var(--c-ink)" }} aria-hidden="true">10</span>
      <span aria-hidden="true">civic10ds.co.uk</span>
    </span>
  );
}
function CardHead({ title, share, id }: { title: string; share?: () => ShareSpec; id?: string }) {
  return (
    <div data-share-id={id} className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="flex items-center gap-1">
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
function Src() {
  return (
    <p className="mt-3 text-xs text-muted-foreground">
      Source: <a href={ONS_LM} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">Office for National Statistics, labour market statistics</a>.
    </p>
  );
}
function PayCheck({ cpi, month }: { cpi: number; month: string }) {
  const [rise, setRise] = useState("4");
  const r = parseFloat(rise);
  const real = !isNaN(r) ? ((1 + r / 100) / (1 + cpi / 100) - 1) * 100 : null;
  return (
    <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(GREEN)}>
      <CardHead title="Check your pay rise" />
      <h3 className="text-lg font-semibold tracking-tight">Is your pay rise beating inflation?</h3>
      <p className="text-sm text-muted-foreground">Enter how much your pay went up over the last year. We compare it with UK inflation (CPI) of {nf(1, 1).format(cpi)}% in {month}.</p>
      <label className="mt-4 flex items-center gap-3 text-sm font-medium">
        My pay rise
        <span className="relative">
          <input value={rise} onChange={(e) => setRise(e.target.value.replace(/[^0-9.\-]/g, ""))} inputMode="decimal" className="h-11 w-24 rounded-xl border bg-background pl-3 pr-7 text-base tabular-nums outline-none focus:ring-2 focus:ring-primary/30" aria-label="Your pay rise in per cent" />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">%</span>
        </span>
      </label>
      {real !== null ? (
        <p className={"mt-4 rounded-xl px-4 py-3 text-sm " + (real >= -0.05 ? "bg-[var(--c-raised)] text-[var(--c-ink)]" : "bg-[var(--c-raised)] text-[var(--c-signal-text)]")}>
          {real >= 0.05 ? (
            <>Your pay is <span className="font-semibold">up about {nf(1, 1).format(real)}%</span> after inflation, so it buys a little more than a year ago.</>
          ) : real <= -0.05 ? (
            <>Your pay is <span className="font-semibold">down about {nf(1, 1).format(Math.abs(real))}%</span> after inflation, so it buys less than it did a year ago.</>
          ) : (
            <>Your pay has roughly kept pace with inflation.</>
          )}
        </p>
      ) : null}
      <p className="mt-3 text-xs text-muted-foreground">A rough guide: everyone's own inflation depends on what they spend money on, and tax changes are not included. Source: ONS Consumer Prices Index.</p>
      <BrandStrip pad="p5" />
    </div>
  );
}

// ONS labels a rolling three-month Labour Force Survey figure by its middle month
function fmtPeriod(p: string, rolling: boolean): string {
  const s = String(p ?? "").trim();
  let m = s.match(/^(\d{4})\s+Q([1-4])$/i);
  if (m) {
    const a = (Number(m[2]) - 1) * 3;
    return `${MON[a]} to ${MON[a + 2]} ${m[1]}`;
  }
  m = s.match(/^(\d{4})\s+([A-Za-z]{3})$/);
  if (m) {
    const y = Number(m[1]);
    const i = MON.findIndex((x) => x.toLowerCase() === m![2].toLowerCase());
    if (i < 0) return s;
    if (!rolling) return `${MON[i]} ${y}`;
    const a = (i + 11) % 12;
    const b = (i + 1) % 12;
    const yStart = i === 0 ? y - 1 : y;
    const yEnd = i === 11 ? y + 1 : y;
    return yStart === yEnd ? `${MON[a]} to ${MON[b]} ${yEnd}` : `${MON[a]} ${yStart} to ${MON[b]} ${yEnd}`;
  }
  return s;
}

const MONTH_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function fmtMonth(p: string): string {
  const m = String(p ?? "").trim().match(/^(\d{4})\s+([A-Za-z]{3})/);
  if (!m) return String(p ?? "");
  const i = MON.findIndex((x) => x.toLowerCase() === m[2].toLowerCase());
  return i < 0 ? String(p) : MONTH_FULL[i] + " " + m[1];
}

function Card({ label, sub, children, foot, accent, share, shareId, lead }: { label: string; sub?: string; children: React.ReactNode; foot?: string; accent?: string; share?: () => ShareSpec; shareId?: string; lead?: boolean }) {
  return (
    <div data-share-id={shareId} className={"flex h-full flex-col justify-between rounded-[22px] border bg-card p-4 shadow-sm md:p-5" + (lead ? " c10-lead" : "")} style={accent ? topBar(accent) : undefined}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          {share ? (
            <div className="-mr-2 -mt-2">
              <ShareMenu spec={share} />
            </div>
          ) : null}
        </div>
        {sub ? <p className="text-[11px] text-muted-foreground">{sub}</p> : null}
        {children}
      </div>
      <BrandStrip pad="p4" compact><div className="flex items-center justify-between gap-2 min-w-0">
        <a href={ONS_LM} target="_blank" rel="noopener noreferrer" className="min-w-0 underline underline-offset-2 hover:text-foreground">{foot || "ONS"}</a>
      </div></BrandStrip>
    </div>
  );
}

function MiniLine({ points, labels, unit, color }: { points: number[]; labels: string[]; unit: string; color: string }) {
  const W = 360;
  const H = 130;
  const L = 8;
  const R = 8;
  const T = 14;
  const B = 22;
  if (points.length < 2) return null;
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const pad = Math.max((hi - lo) * 0.2, 0.3);
  const min = lo - pad;
  const max = hi + pad;
  const sx = (i: number) => L + (i / (points.length - 1)) * (W - L - R);
  const sy = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const d = points.map((v, i) => (i === 0 ? "M" : "L") + sx(i).toFixed(1) + " " + sy(v).toFixed(1)).join(" ");
  const last = points.length - 1;
  const hiI = points.indexOf(hi);
  const loI = points.indexOf(lo);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Trend since 2019">
      <path d={d} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {[hiI, loI].map((i, k) => (
        <g key={k}>
          <circle cx={sx(i)} cy={sy(points[i])} r={3} className="fill-muted-foreground" />
          <text x={Math.min(Math.max(sx(i), 22), W - 22)} y={sy(points[i]) + (k === 0 ? -7 : 14)} textAnchor="middle" fontSize={10} className="fill-muted-foreground">
            {nf(1, 1).format(points[i])}
            {unit}
          </text>
        </g>
      ))}
      <circle cx={sx(last)} cy={sy(points[last])} r={4.5} fill={color} />
      <text x={L} y={H - 6} fontSize={10} className="fill-muted-foreground">
        {labels[0]}
      </text>
      <text x={W - R} y={H - 6} fontSize={10} textAnchor="end" className="fill-muted-foreground">
        {labels[last]}
      </text>
    </svg>
  );
}

type PayRow = { month: string; key: number; growth: number | null; cpi: number | null; real: number | null };

function PayChart({ rows }: { rows: PayRow[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 800;
  const H = 300;
  const L = 44;
  const R = 16;
  const T = 16;
  const B = 28;
  const vals = rows.flatMap((r) => [r.growth, r.cpi]).filter((v): v is number => v !== null);
  if (rows.length < 2 || vals.length < 2) return null;
  const maxRaw = Math.max(...vals, 1);
  const minRaw = Math.min(...vals, 0);
  const step = maxRaw - minRaw > 12 ? 4 : maxRaw - minRaw > 6 ? 2 : 1;
  const max = Math.ceil(maxRaw / step) * step;
  const min = Math.floor(minRaw / step) * step;
  const sx = (i: number) => L + (i / (rows.length - 1)) * (W - L - R);
  const sy = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const path = (get: (r: PayRow) => number | null) => {
    let out = "";
    let pen = false;
    rows.forEach((r, i) => {
      const v = get(r);
      if (v === null) {
        pen = false;
        return;
      }
      out += (pen ? "L" : "M") + sx(i).toFixed(1) + " " + sy(v).toFixed(1) + " ";
      pen = true;
    });
    return out;
  };
  const ticks: number[] = [];
  for (let v = min; v <= max; v += step) ticks.push(v);
  const years = rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.key % 100 === 1)
    .map(({ r, i }) => ({ i, y: String(Math.floor(r.key / 100)) }));
  const h = hover !== null ? rows[hover] : null;
  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label="Pay growth compared with inflation"
        onMouseMove={(e) => {
          const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * W;
          const i = Math.round(((x - L) / (W - L - R)) * (rows.length - 1));
          setHover(Math.max(0, Math.min(rows.length - 1, i)));
        }}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke="currentColor" className={v === 0 ? "text-foreground/40" : "text-border"} strokeWidth={v === 0 ? 1.5 : 1} />
            <text x={L - 8} y={sy(v) + 4} textAnchor="end" fontSize={11} className="fill-muted-foreground">
              {v}%
            </text>
          </g>
        ))}
        {years.map(({ i, y }) => (
          <text key={y} x={sx(i)} y={H - 8} textAnchor="middle" fontSize={11} className="fill-muted-foreground">
            {y}
          </text>
        ))}
        <path d={path((r) => r.cpi)} fill="none" stroke="currentColor" className="text-muted-foreground" strokeWidth={2.5} strokeDasharray="6 5" strokeLinejoin="round" />
        <path d={path((r) => r.growth)} fill="none" stroke={GREEN} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
        {hover !== null ? <line x1={sx(hover)} x2={sx(hover)} y1={T} y2={H - B} stroke="currentColor" className="text-foreground/30" strokeWidth={1} /> : null}
        {h && h.growth !== null ? <circle cx={sx(hover!)} cy={sy(h.growth)} r={4.5} fill={GREEN} /> : null}
        {h && h.cpi !== null ? <circle cx={sx(hover!)} cy={sy(h.cpi)} r={4.5} className="fill-muted-foreground" /> : null}
      </svg>
      <p className="mt-2 min-h-[1.25rem] text-sm text-muted-foreground">
        {h ? (
          <>
            <span className="font-semibold text-foreground">{fmtMonth(h.month)}</span>: pay growth {h.growth !== null ? nf(1, 1).format(h.growth) + "%" : "n/a"} · inflation (CPI){" "}
            {h.cpi !== null ? nf(1, 1).format(h.cpi) + "%" : "n/a"}
            {h.real !== null ? ` · pay after inflation ${h.real > 0 ? "+" : ""}${nf(1, 1).format(h.real)}%` : ""}
          </>
        ) : (
          "Move over the chart to read a month."
        )}
      </p>
    </div>
  );
}

type Metric = "emp" | "un" | "ina" | "cc";
const METRICS: { id: Metric; label: string; long: string }[] = [
  { id: "emp", label: "Employment", long: "Employment rate, aged 16 to 64" },
  { id: "un", label: "Unemployment", long: "Unemployment rate, aged 16 and over" },
  { id: "ina", label: "Inactivity", long: "Economic inactivity rate, aged 16 to 64" },
  { id: "cc", label: "Claimants", long: "Claimant count rate, the share of the workforce claiming unemployment-related benefits" },
];

const AGE_CARDS: { key: "emp" | "un" | "ina"; d: "empD" | "unD" | "inaD"; label: string; sub: string }[] = [
  { key: "emp", d: "empD", label: "Employment rate", sub: "Share of each age group in work" },
  { key: "un", d: "unD", label: "Unemployment rate", sub: "Unemployed people as a share of everyone in work or looking for work" },
  { key: "ina", d: "inaD", label: "Economic inactivity", sub: "Share neither working nor looking" },
];

// More detail: secondary charts start closed so the page stays short. Opens when tapped, or when a share link points inside it.
function Fold({ title, sub, ids, children }: { title: string; sub?: string; ids?: string[]; children: any }) {
  const [open, setOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    const h = decodeURIComponent((window.location.hash || "").slice(1));
    return !!h && (ids || []).some((p) => h.startsWith(p));
  });
  return (
    <div className="space-y-6">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-4 rounded-[22px] border bg-card px-5 py-4 text-left shadow-sm transition-colors hover:bg-muted/40 md:px-6">
        <span>
          <span className="block text-base font-bold">{title}</span>
          {sub ? <span className="block text-sm text-muted-foreground">{sub}</span> : null}
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--c-ink)" }}>
          {open ? "Hide" : "Show"}
          <ChevronDown className={"h-4 w-4 transition-transform " + (open ? "rotate-180" : "")} />
        </span>
      </button>
      {open ? children : null}
    </div>
  );
}

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Jobs, pay and prices" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Section subtitle",
    initialValue: "Official Office for National Statistics figures on work, earnings and inflation, updated automatically.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Source: Office for National Statistics (Labour Force Survey, claimant count, Average Weekly Earnings and Consumer Price Index). Employment, unemployment and inactivity (including by age) are seasonally adjusted estimates for a rolling three-month period from a survey, so small differences between areas, age groups or months are within the margin of error. The claimant count is an administrative count, not a survey. Average weekly pay is whole-economy total pay excluding arrears. Pay growth after inflation is calculated from the ONS real-terms pay series.",
  });

  const kQ = useRecords({ from: ds.kpis, select: kpiSelect, count: 20 });
  const rQ = useRecords({ from: ds.regions, select: regionSelect, count: 30 });
  const tQ = useRecords({ from: ds.trend, select: trendSelect, count: 100 });
  const pQ = useRecords({ from: ds.pay, select: paySelect, count: 100 });
  const aQ = useRecords({ from: ds.ages, select: ageSelect, count: 20 });
  const yQ = useRecords({ from: ds.paye, select: payeSelect, count: 200 });

  const [metric, setMetric] = useState<Metric>("emp");

  const loading = [kQ, rQ, tQ, pQ, aQ].some((x) => x.status === "pending");
  const failed = [kQ, rQ, tQ, pQ].some((x) => x.status === "error");
  const items = (r: any): any[] => (r.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);

  const kpis = items(kQ).map((f) => ({
    metric: String(f.metric ?? "").trim(),
    value: toNum(f.value),
    unit: String(f.unit ?? "").trim(),
    change: toNum(f.change),
    changeUnit: String(f.changeUnit ?? "").trim(),
    period: String(f.period ?? "").trim(),
    source: String(f.source ?? "").trim(),
    note: String(f.note ?? "").trim(),
  }));
  const kpi = (start: string) => kpis.find((k) => k.metric.toLowerCase().startsWith(start.toLowerCase()));

  const regionRows = items(rQ).map((f) => ({
    region: String(f.region ?? "").trim(),
    type: String(f.type ?? "").trim(),
    emp: toNum(f.emp),
    un: toNum(f.un),
    ina: toNum(f.ina),
    cc: toNum(f.cc),
    ccPeriod: String(f.ccPeriod ?? "").trim(),
    period: String(f.period ?? "").trim(),
  }));
  const ageRows = items(aQ)
    .map((f) => ({
      age: String(f.age ?? "").trim(),
      emp: toNum(f.emp),
      un: toNum(f.un),
      ina: toNum(f.ina),
      empD: toNum(f.empD),
      unD: toNum(f.unD),
      inaD: toNum(f.inaD),
      period: String(f.period ?? "").trim(),
    }))
    .filter((r) => r.age && r.emp !== null)
    .sort((a, b) => (parseInt(a.age, 10) || 0) - (parseInt(b.age, 10) || 0));
  const agePeriod = ageRows[0] ? fmtPeriod(ageRows[0].period, true) : "";
  const uk = regionRows.find((r) => r.type === "UK");
  const areas = regionRows.filter((r) => r.type !== "UK" && r.region);

  const trend = useMemo(
    () =>
      items(tQ)
        .map((f) => ({ q: String(f.quarter ?? "").trim(), key: toNum(f.key) ?? 0, emp: toNum(f.emp), un: toNum(f.un), ina: toNum(f.ina) }))
        .filter((r) => r.q && r.emp !== null && r.un !== null && r.ina !== null)
        .sort((a, b) => a.key - b.key),
    [tQ.data]
  );

  const payRows: PayRow[] = useMemo(
    () =>
      items(pQ)
        .map((f) => ({
          month: String(f.month ?? "").trim(),
          key: toNum(f.key) ?? 0,
          growth: toNum(f.growth),
          cpi: toNum(f.cpi),
          real: toNum(f.realGrowth),
        }))
        .filter((r) => r.month && r.key)
        .sort((a, b) => a.key - b.key),
    [pQ.data]
  );
  const payShown = payRows.filter((r) => r.growth !== null || r.cpi !== null);
  const payLatest = [...payRows].reverse().find((r) => r.growth !== null && r.cpi !== null) ?? null;
  const cpiLatest = [...payRows].reverse().find((r) => r.cpi !== null) ?? null;

  const cards: { start: string; label: string; sub: string }[] = [
    { start: "Employment rate", label: "Employment rate", sub: "Aged 16 to 64" },
    { start: "Unemployment rate", label: "Unemployment rate", sub: "Aged 16 and over" },
    { start: "Economic inactivity", label: "Economic inactivity", sub: "Aged 16 to 64, not working or looking" },
    { start: "Claimant count", label: "Claimant count rate", sub: "Share of the workforce claiming" },
    { start: "Average weekly pay", label: "Average weekly pay", sub: "Whole economy, total pay. Growth: three months on a year earlier" },
    { start: "Pay growth after inflation", label: "Pay after inflation", sub: "Three months on a year earlier, adjusted using CPIH" },
  ];

  const metricInfo = METRICS.find((m) => m.id === metric)!;
  const ukVal = uk ? uk[metric] : null;
  const diffs = areas.filter((a) => a[metric] !== null).map((a) => ({ ...a, v: a[metric] as number, d: ukVal !== null ? (a[metric] as number) - ukVal : 0 }));
  diffs.sort((a, b) => b.v - a.v);
  const maxAbs = Math.max(0.5, ...diffs.map((d) => Math.abs(d.d)));
  const regionPeriod = uk ? (metric === "cc" ? fmtPeriod(uk.ccPeriod, false) : fmtPeriod(uk.period, true)) : "";

  const firstQ = trend[0];
  const lastQ = trend[trend.length - 1];

  // ---------- what each card's share image shows ----------
  const pct1 = (v: number) => nf(1, 1).format(v) + "%";
  const lc1 = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  const fit = (h: string) => (h.length <= 90 ? h : undefined);
  const KPI_TREND: Record<string, (r: any) => number | null> = { "Employment rate": (r) => r.emp, "Unemployment rate": (r) => r.un, "Economic inactivity": (r) => r.ina };
  const specKpi = (c: { label: string; sub: string }, k: (typeof kpis)[number], big: string, rolling: boolean) => (): ShareSpec => {
    const per = fmtPeriod(k.period, rolling);
    const chg = k.change !== null && k.change !== 0 ? `${nf(1, 1).format(Math.abs(k.change))}${k.changeUnit === "pts" ? " pts" : "%"}` : "";
    const getT = KPI_TREND[c.label];
    const hist = getT ? trend.map((r, i) => ({ x: i, y: getT(r) })).filter((p): p is { x: number; y: number } => p.y !== null) : [];
    return {
      id: kebab(c.label),
      title: `UK ${lc1(c.label)}`,
      headline:
        k.change !== null
          ? fit(`UK ${lc1(c.label)} is ${big}, ${k.change === 0 ? "unchanged on a year earlier" : `${k.change < 0 ? "down" : "up"} ${chg} on a year earlier`}`)
          : fit(`UK ${lc1(c.label)}: ${big} over 12 months`),
      topic: "Jobs and pay",
      date: per || undefined,
      subtitle: c.sub,
      figure: big,
      figureNote:
        k.change !== null
          ? undefined
          : (k.value as number) > 0
            ? "Pay is rising faster than prices."
            : (k.value as number) < 0
              ? "Prices are rising faster than pay."
              : "Pay and prices rising at the same rate.",
      change: k.change !== null ? (k.change === 0 ? "Unchanged on a year earlier" : `${k.change < 0 ? "▼" : "▲"} ${chg} on a year earlier`) : undefined,
      spark: hist.length > 2 ? hist : undefined,
      sparkLabel: hist.length > 2 ? "By quarter" : undefined,
      sparkFmt: pct1,
      sparkXFmt: (x: number) => (trend[x] ? trend[x].q : ""),
      foot: `Source: ${k.source || "ONS"} · ${per}`,
    };
  };
  const specTrend = (c: { label: string; get: (r: any) => number }) => (): ShareSpec => ({
    id: "trend-" + kebab(c.label),
    title: `UK ${lc1(c.label)} since ${firstQ ? firstQ.q.slice(0, 4) : "2019"}`,
    headline: firstQ && lastQ && firstQ !== lastQ ? fit(`UK ${lc1(c.label)}: ${pct1(c.get(lastQ))} in ${lastQ.q}, from ${pct1(c.get(firstQ))} in ${firstQ.q}`) : undefined,
    topic: "Jobs and pay",
    date: firstQ && lastQ ? `${firstQ.q} to ${lastQ.q}` : undefined,
    subtitle: "By quarter, axis does not start at zero",
    lines: [{ pts: trend.map((r, i) => ({ x: i, y: c.get(r) })), color: GREEN, label: lastQ ? `${lastQ.q}: ${pct1(c.get(lastQ))}` : "" }],
    xLabels: trend.map((r) => r.q),
    yFmt: pct1,
    yAuto: true,
    foot: "Source: ONS · Labour Force Survey",
  });
  const specPay = (): ShareSpec => {
    const g = payShown.map((r, i) => ({ x: i, y: r.growth })).filter((p): p is { x: number; y: number } => p.y !== null);
    const cp = payShown.map((r, i) => ({ x: i, y: r.cpi })).filter((p): p is { x: number; y: number } => p.y !== null);
    const lg = g[g.length - 1];
    const lcp = cp[cp.length - 1];
    return {
      id: "pay-vs-inflation",
      title: "UK Pay Growth Against Inflation",
      headline: payLatest ? fit(`Average pay is up ${nf(1, 1).format(payLatest.growth as number)}% on a year earlier; prices are up ${nf(1, 1).format(payLatest.cpi as number)}%`) : undefined,
      topic: "Jobs and pay",
      date: payLatest ? fmtMonth(payLatest.month) : undefined,
      subtitle:
        payLatest && payLatest.real !== null
          ? `Annual growth, %. Pay after inflation changed by ${payLatest.real > 0 ? "+" : ""}${nf(1, 1).format(payLatest.real)}%`
          : "Annual growth in average weekly pay compared with inflation",
      lines: [
        { pts: cp, color: "var(--c-comp)", dashed: true, label: lcp ? `CPI inflation ${pct1(lcp.y)}` : "CPI inflation" },
        { pts: g, color: GREEN, label: lg ? `Pay growth ${pct1(lg.y)}` : "Pay growth" },
      ],
      xLabels: payShown.map((r) => fmtPeriod(r.month, false)),
      yFmt: (v) => nf(0, 1).format(v) + "%",
      foot: "Source: ONS · Average Weekly Earnings and Consumer Prices Index",
    };
  };
  const specAge = (c: (typeof AGE_CARDS)[number]) => (): ShareSpec => {
    const rows = ageRows.filter((r) => r[c.key] !== null);
    const top = rows.length ? rows.reduce((a, r) => ((r[c.key] as number) > (a[c.key] as number) ? r : a), rows[0]) : null;
    return {
      id: "age-" + c.key,
      title: `UK ${lc1(c.label)} by age`,
      headline: top ? fit(`${c.label} is highest for those aged ${top.age}, at ${pct1(top[c.key] as number)}`) : undefined,
      topic: "Jobs and pay",
      date: agePeriod || undefined,
      subtitle: `${c.sub}, with the change on a year earlier`,
      bars: rows.map((r) => {
        const v = r[c.key] as number;
        const d = r[c.d] as number | null;
        return { label: r.age, value: v, text: pct1(v) + (d !== null ? ` (${d > 0 ? "+" : ""}${nf(1, 1).format(d)} pts)` : "") };
      }),
      foot: "Source: ONS · Labour Force Survey",
    };
  };
  const RATE_NAME: Record<Metric, string> = { emp: "employment rate", un: "unemployment rate", ina: "inactivity rate", cc: "claimant count rate" };
  const specRegions = (): ShareSpec => ({
    id: "regions",
    title: `${metricInfo.label}: how the UK's regions compare`,
    headline: diffs.length ? fit(`${diffs[0].region} has the highest ${RATE_NAME[metric]}, at ${pct1(diffs[0].v)}`) : undefined,
    topic: "Jobs and pay",
    date: regionPeriod || undefined,
    subtitle: `${metricInfo.long}${ukVal !== null ? `. UK: ${pct1(ukVal)}` : ""}`,
    bars: diffs.map((d) => ({ label: d.region, value: d.v, text: `${pct1(d.v)} (${d.d > 0 ? "+" : ""}${nf(1, 1).format(d.d)} pts)` })),
    foot: metric === "cc" ? "Source: ONS · claimant count" : "Source: ONS · Labour Force Survey",
  });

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
          <Eyebrow>Jobs, pay and prices</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-36 rounded-2xl" />
            ))}
          </div>
        )}

        {failed && (
          <p className="rounded-xl border p-6 text-center text-muted-foreground">The latest figures couldn't be loaded. Please refresh the page.</p>
        )}

        {!loading && !failed && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map((c, ci) => {
                const k = kpi(c.start);
                if (!k || k.value === null) return null;
                const isGbp = k.unit === "£";
                const rolling = /labour force/i.test(k.source);
                const big = isGbp ? "£" + nf(0, 0).format(k.value) : nf(1, 1).format(k.value) + "%";
                return (
                  <Card lead={ci === 0} key={c.start} shareId={kebab(c.label)} share={specKpi(c, k, big, rolling)} accent={PAL[ci % PAL.length]} label={c.label} sub={c.sub} foot={`${fmtPeriod(k.period, rolling)} · ${k.source}`}>
                    <p className="mt-2.5 text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">{big}</p>
                    {k.change !== null ? (
                      <div className="mt-2.5 text-[13px] text-muted-foreground">
                        <p className="flex items-center gap-1 font-medium">
                          {k.change > 0 ? <ArrowUp className="h-3.5 w-3.5 shrink-0" /> : k.change < 0 ? <ArrowDown className="h-3.5 w-3.5 shrink-0" /> : <Minus className="h-3.5 w-3.5 shrink-0" />}
                          <span>
                            {nf(1, 1).format(Math.abs(k.change))}
                            {k.changeUnit === "pts" ? " pts" : "%"} {k.change < 0 ? "lower" : k.change > 0 ? "higher" : "unchanged"}
                          </span>
                        </p>
                        <p>than a year earlier</p>
                      </div>
                    ) : (
                      <p className="mt-2.5 text-[13px] text-muted-foreground">{k.value > 0 ? "Pay is rising faster than prices" : k.value < 0 ? "Prices are rising faster than pay" : "Pay and prices rising at the same rate"}</p>
                    )}
                  </Card>
                );
              })}
            </div>

            {trend.length > 1 && (
              <div>
                <CardHead title="UK labour market" />
                <h3 className="text-lg font-semibold tracking-tight">UK Jobs Since {firstQ ? firstQ.q.slice(0, 4) : "2019"}</h3>
                <p className="mb-3 text-sm text-muted-foreground">UK rates by quarter. Each chart has its own scale so the shape of the change is easy to see.</p>
                <div className="grid gap-4 md:grid-cols-3">
                  {[
                    { label: "Employment rate", color: GREEN, get: (r: any) => r.emp as number },
                    { label: "Unemployment rate", color: GREEN, get: (r: any) => r.un as number },
                    { label: "Economic inactivity rate", color: GREEN, get: (r: any) => r.ina as number },
                  ].map((c) => (
                    <div key={c.label} data-share-id={"trend-" + kebab(c.label)} className="flex flex-col rounded-[22px] border bg-card p-4 shadow-sm md:p-5" style={topBar(c.color)}>
                      <div className="flex items-baseline justify-between">
                        <p className="text-sm font-semibold">{c.label}</p>
                        <div className="flex items-center gap-0.5">
                          <p className="text-lg font-bold tabular-nums">{lastQ ? nf(1, 1).format(c.get(lastQ)) + "%" : ""}</p>
                          <div className="-my-2 -mr-2">
                            <ShareMenu spec={specTrend(c)} />
                          </div>
                        </div>
                      </div>
                      <MiniLine points={trend.map(c.get)} labels={trend.map((r) => r.q)} unit="%" color={c.color} />
                      <BrandStrip pad="p4" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Fold title="Payrolled employees" sub="Jobs counted from HMRC payroll records, month by month" ids={["payrolled-employees"]}>
            {(() => {
              const pr = items(yQ)
                .map((f) => ({ month: String(f.month ?? "").trim(), v: toNum(f.value), y: toNum(f.yChg), key: toNum(f.key) ?? 0, note: String(f.note ?? "").trim(), link: String(f.link ?? "").trim() }))
                .filter((r) => r.month && r.v !== null)
                .sort((a, b) => a.key - b.key);
              if (pr.length < 2) return null;
              const L = pr[pr.length - 1];
              const mil = (v: number) => nf(2, 2).format(v / 1e6) + " million";
              return (
                <div data-share-id="payrolled-employees" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(GREEN)}>
                  <CardHead title="UK payroll records" />
                  <h3 className="text-lg font-semibold tracking-tight">Payrolled Employees (HMRC Payroll Data)</h3>
                  <p className="text-sm text-muted-foreground">
                    A count of people paid through employers' payrolls, from HMRC's Pay As You Earn records rather than a survey. The ONS recommends reading the survey figures above alongside it.
                  </p>
                  <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:items-center">
                    <div>
                      <p className="text-3xl font-bold tabular-nums">{mil(L.v as number)}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{L.month}{L.note ? " (" + L.note.toLowerCase() + ")" : ""}</p>
                      {L.y !== null && (
                        <p className="mt-1 text-sm">
                          {L.y === 0 ? "No change on a year earlier" : `About ${nf(0, 0).format(Math.round(Math.abs(L.y) / 1000) * 1000)} ${L.y > 0 ? "more" : "fewer"} than a year earlier`}
                        </p>
                      )}
                    </div>
                    <div className="w-full md:max-w-[440px] md:justify-self-end">
                      <MiniLine points={pr.map((r) => (r.v as number) / 1e6)} labels={pr.map((r) => r.month)} unit="m" color={GREEN} />
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Seasonally adjusted, UK, monthly since {pr[0].month}. The newest month is an early estimate and is often revised the following month. People on paid leave count; self-employed people do not.{" "}
                    Source:{" "}
                    {L.link ? (
                      <a href={L.link} className="underline underline-offset-2" target="_blank" rel="noreferrer">
                        ONS and HMRC, PAYE Real Time Information
                      </a>
                    ) : (
                      "ONS and HMRC, PAYE Real Time Information"
                    )}
                    .
                  </p>
                  <BrandStrip pad="p5" />
                </div>
              );
            })()}
            </Fold>

            {payShown.length > 1 && (
              <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(GREEN)}>
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <CardHead title="UK pay and prices" id="pay-vs-inflation" share={specPay} />
                    <h3 className="text-lg font-semibold tracking-tight">UK Pay Growth Against Inflation</h3>
                    <p className="text-sm text-muted-foreground">
                      {payLatest
                        ? `In the three months to ${fmtMonth(payLatest.month)}, average pay was up ${nf(1, 1).format(payLatest.growth as number)}% on a year earlier. Prices (CPI) were up ${nf(1, 1).format(payLatest.cpi as number)}% in the year to ${fmtMonth(payLatest.month)}.${
                            payLatest.real !== null ? ` After inflation (the ONS measure, which uses CPIH), pay ${payLatest.real === 0 ? "was unchanged" : `${payLatest.real > 0 ? "rose" : "fell"} by ${nf(1, 1).format(Math.abs(payLatest.real))}%`}.` : ""
                          }`
                        : "Annual growth in average weekly pay compared with inflation."}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-1 w-5 rounded" style={{ backgroundColor: GREEN }} /> Average pay growth
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block w-5 border-t-2 border-dashed border-muted-foreground" /> CPI inflation
                    </span>
                  </div>
                </div>
                <PayChart rows={payShown} />
                <Src />
                <BrandStrip pad="p5" />
              </div>
            )}

            {cpiLatest && cpiLatest.cpi !== null ? <PayCheck cpi={cpiLatest.cpi} month={fmtMonth(cpiLatest.month)} /> : null}

            <Fold title="More detail" sub="Work by age group, and how the UK's regions compare" ids={["age-", "regions", "emp", "un", "ina", "cc"]}>
            {ageRows.length > 0 && (
              <div>
                <CardHead title="UK labour market by age" />
                <h3 className="text-lg font-semibold tracking-tight">UK Work by Age</h3>
                <p className="mb-3 text-sm text-muted-foreground">
                  UK rates for each age group, {agePeriod}, with the change since a year earlier. Many 16 to 24 year olds are in full-time education, which counts as economically inactive.
                </p>
                <div className="grid gap-4 md:grid-cols-3">
                  {AGE_CARDS.map((c) => {
                    const max = Math.max(1, ...ageRows.map((r) => (r[c.key] as number) ?? 0));
                    return (
                      <div key={c.key} data-share-id={"age-" + c.key} className="flex flex-col rounded-[22px] border bg-card p-4 shadow-sm md:p-5" style={topBar(AGE_COL[c.key])}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold">{c.label}</p>
                          <div className="-mr-2 -mt-2">
                            <ShareMenu spec={specAge(c)} />
                          </div>
                        </div>
                        <p className="mb-3 text-[11px] text-muted-foreground">{c.sub}</p>
                        <ol className="space-y-3">
                          {ageRows.map((r) => {
                            const v = r[c.key] as number | null;
                            const d = r[c.d] as number | null;
                            if (v === null) return null;
                            return (
                              <li key={r.age}>
                                <div className="flex items-baseline justify-between text-sm">
                                  <span className="font-medium">{r.age}</span>
                                  <span className="font-bold tabular-nums">{nf(1, 1).format(v)}%</span>
                                </div>
                                <div className="mt-1 h-2.5 rounded-full bg-muted/60">
                                  <div className="h-full rounded-full" style={{ width: Math.max(2, (v / max) * 100) + "%", backgroundColor: AGE_COL[c.key] }} />
                                </div>
                                {d !== null ? (
                                  <p className="mt-0.5 text-right text-[11px] tabular-nums text-muted-foreground">
                                    {d > 0 ? "+" : ""}
                                    {nf(1, 1).format(d)} pts on a year ago
                                  </p>
                                ) : null}
                              </li>
                            );
                          })}
                        </ol>
                        <BrandStrip pad="p4" />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {areas.length > 0 && (
              <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(GREEN)}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardHead title="UK regions" id="regions" share={specRegions} />
                    <h3 className="text-lg font-semibold tracking-tight">Jobs: How the UK's Regions Compare</h3>
                    <p className="text-sm text-muted-foreground">
                      {metricInfo.long}, {regionPeriod}. Bars show the gap from the UK figure
                      {ukVal !== null ? ` (${nf(1, 1).format(ukVal)}%)` : ""}.
                    </p>
                  </div>
                  <div className="grid w-full grid-cols-2 gap-1 rounded-[22px] border bg-muted/40 p-1 text-sm sm:flex sm:w-auto sm:rounded-full">
                    {METRICS.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setMetric(m.id)}
                        className={"rounded-full px-3.5 py-1.5 font-medium transition " + (metric === m.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <ol className="mt-5 space-y-2">
                  {diffs.map((d) => (
                    <li key={d.region} className="grid grid-cols-[minmax(0,1fr)_3rem_4.5rem] items-center gap-x-3 gap-y-1 text-sm md:grid-cols-[14rem_1fr_3.5rem_4.5rem]">
                      <span className="truncate font-medium" title={d.region}>
                        {d.region}
                      </span>
                      <div className="relative order-last col-span-3 h-3 rounded-full bg-muted/60 md:order-none md:col-span-1">
                        <div className="absolute inset-y-0 left-1/2 w-px bg-foreground/30" />
                        <div
                          className="absolute inset-y-0 rounded-full"
                          style={d.d >= 0 ? { left: "50%", width: (Math.abs(d.d) / maxAbs) * 50 + "%", backgroundColor: GREEN } : { right: "50%", width: (Math.abs(d.d) / maxAbs) * 50 + "%", backgroundColor: STONE }}
                        />
                      </div>
                      <span className="text-right font-semibold tabular-nums">{nf(1, 1).format(d.v)}%</span>
                      <span className="text-right text-xs tabular-nums text-muted-foreground">
                        {d.d > 0 ? "+" : ""}
                        {nf(1, 1).format(d.d)} pts
                      </span>
                    </li>
                  ))}
                </ol>
                <Src />
                <BrandStrip pad="p5" />
              </div>
            )}
            </Fold>

            <section className="rounded-[22px] p-5 md:p-6" style={{ background: CREAM }}>
  <h2 className="text-lg font-bold">About These Figures</h2>
  <ul className="mt-3 space-y-2 text-sm leading-relaxed">
              <ExpandInfo plain q="What is the difference between unemployed and inactive?">
                Unemployed people do not have a job but are looking for one and could start soon. Economically inactive people are neither working nor looking, for example students, people caring for family, people who are long-term sick and people who have retired early. Employed, unemployed and inactive together cover everyone.
              </ExpandInfo>
              <ExpandInfo plain q="What is the claimant count?">
                The number of people claiming benefits mainly because they are unemployed, such as Universal Credit claimants who are required to look for work. It comes from benefit records rather than a survey, so it is not the same as the unemployment rate.
              </ExpandInfo>
              <ExpandInfo plain q="What does pay 'after inflation' mean?">
                If pay rises by 4% but prices rise by 3%, people can buy about 1% more than a year ago: that is the real, or after-inflation, change. When prices rise faster than pay, the real change is negative.
              </ExpandInfo>
              <ExpandInfo plain q="How reliable are these figures?">
                Employment, unemployment and inactivity come from the Labour Force Survey, a sample survey that has had fewer responses in recent years. Small changes from one month or region to another can be within the margin of error, so look at the trend over several months. The ONS advises caution when drawing conclusions from short-term changes, and recommends using the survey alongside its other labour market figures: workforce jobs, the claimant count and PAYE payroll counts from HMRC.
              </ExpandInfo>
              <ExpandInfo plain q="Can the pay figures change?">
                Yes. Average weekly pay is first published as a provisional figure about six to seven weeks after the end of the month. The ONS finalises it the following month, and the seasonally adjusted figures can be revised again later, so the latest month may change slightly when the next figures come out.
              </ExpandInfo>
  </ul>
              <p className="pt-3 text-sm text-muted-foreground">
                See the wider economy on <a href="/tax-fiscal-spending-key-economic-indicators-page" className={LINK}>Key Economic Indicators</a>, benefits on <a href="/welfare-benefits" className={LINK}>Welfare &amp; Benefits</a>, and figures for your area in the <a href="/councils" className={LINK}>Council Directory</a>.
              </p>
              <p className="pt-2 text-sm text-muted-foreground">
                Words on this page, explained in the <a href="/glossary" className={LINK}>Glossary</a>: <a href="/glossary#employment-rate" className={LINK}>employment rate</a>{" · "}<a href="/glossary#unemployment-rate" className={LINK}>unemployment rate</a>{" · "}<a href="/glossary#economically-inactive" className={LINK}>economically inactive</a>{" · "}<a href="/glossary#labour-force-survey" className={LINK}>Labour Force Survey</a>{" · "}<a href="/glossary#average-weekly-earnings" className={LINK}>average weekly earnings</a>{" · "}<a href="/glossary#payrolled-employees" className={LINK}>payrolled employees</a>{" · "}<a href="/glossary#claimant-count" className={LINK}>Claimant Count</a>{" · "}<a href="/glossary#real-terms" className={LINK}>real terms</a>{" · "}<a href="/glossary#cpih" className={LINK}>CPIH</a>{" · "}<a href="/glossary#seasonally-adjusted" className={LINK}>seasonally adjusted</a>{" · "}<a href="/glossary#provisional" className={LINK}>provisional</a>.
              </p>
            </section>

            <p className="text-xs text-muted-foreground">{footnote}</p>
          </>
        )}
      </div>
    </div>
  );
}
