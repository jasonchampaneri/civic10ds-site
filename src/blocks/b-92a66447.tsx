import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";

const LINK = "font-medium text-foreground underline underline-offset-2";
// The small site tag on each card was removed; share images carry the brand instead.
function Brand() {
  return null;
}
function ExpandInfo({ q: question, children }: { q: string; children: React.ReactNode }) {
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

const ds = datasource.define({ kpis: "kpis", personnel: "personnel", flows: "flows", harmony: "harmony", equipment: "equipment", spend: "spend", industry: "industry", nato: "nato", risks: "risks" });

const kpiSelect = q.select({ id: "Metric ID", label: "Label", value: "Value", of: "Of Total", unit: "Unit", period: "Period", prior: "Prior Value", priorPeriod: "Prior Period", source: "Source", url: "Source Link" });
const persSelect = q.select({ date: "Date", sort: "Sort", total: "Total", reg: "Regulars", res: "Reserves", navy: "Navy Total", navyReg: "Navy Regulars", army: "Army Total", armyReg: "Army Regulars", raf: "RAF Total", rafReg: "RAF Regulars" });
const flowSelect = q.select({ date: "Period End", sort: "Sort", intake: "Intake", outflow: "Outflow" });
const harSelect = q.select({ date: "Date", sort: "Sort", navy: "Navy %", army: "Army %", raf: "RAF %" });
const eqSelect = q.select({ group: "Group", item: "Item", year: "Year", ins: "In Service", total: "Total", order: "Order" });
const spSelect = q.select({ series: "Series", period: "Period", value: "Value" });
const inSelect = q.select({ region: "Region", metric: "Metric", period: "Period", value: "Value" });
const natoSelect = q.select({ country: "Country", year: "Year", share: "Share", est: "Estimate" });
const riskSelect = q.select({ id: "Risk ID", name: "Risk", cat: "Category", impact: "Impact", lik: "Likelihood" });

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const fmt = (v: number) => nf(0, 0).format(v);
const PAL = ["var(--c-ink)"];
const colFor = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return PAL[h % PAL.length];
};
const topBar = (c: string) => ({ borderTop: "4px solid " + c });
const bn = (m: number) => (Math.abs(m) < 950 ? "£" + fmt(m) + "m" : "£" + nf(1, 1).format(m / 1000) + "bn");

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}
const str = (v: unknown) => String(v ?? "").trim();

const GREEN = "var(--c-ink)";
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
const SHARE_TOPIC = "Defence";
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

// How many bars the share image has room for (mirrors renderShare's layout), so the
// image never drops rows silently: extra rows are cut here and the footer says so.
function shareFitBars(spec: ShareSpec, keep?: (b: ShareBar) => boolean): ShareSpec {
  const bars = spec.bars || [];
  if (bars.length < 6) return spec;
  let room = 6;
  try {
    const ctx = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
    const F = "Inter, 'Helvetica Neue', Arial, sans-serif";
    let hs = 44;
    ctx.font = `700 ${hs}px ${F}`;
    let n = sWrap(ctx, spec.headline || spec.title, 1072).length;
    if (n > 2) {
      hs = 38;
      ctx.font = `700 ${hs}px ${F}`;
      n = Math.min(3, sWrap(ctx, spec.headline || spec.title, 1072).length);
    }
    let top = 104 + n * hs * 1.16 + 30 + 30;
    if (spec.headline ? spec.title || spec.subtitle : spec.subtitle) top += 38;
    if (spec.legend && spec.legend.length) top += 36;
    if (spec.change) top += 24 * 1.75 + 14;
    room = Math.max(1, Math.floor((675 - 96 - 26 - top) / 24));
  } catch (e) {}
  if (bars.length <= room) return spec;
  let pick = bars.slice(0, room);
  const must = keep ? bars.filter(keep) : [];
  must.forEach((b) => {
    if (pick.indexOf(b) < 0) pick = pick.slice(0, room - 1).concat([b]);
  });
  return { ...spec, bars: pick, foot: spec.foot + " · " + room + " of " + bars.length + " shown" };
}

const SHARE_WRAP = "-my-2 -mr-2 shrink-0";

function useAll(query: any): { rows: any[]; ready: boolean; failed: boolean } {
  const { data, status, hasNextPage, fetchNextPage, isFetching } = query;
  useEffect(() => {
    if (hasNextPage && !isFetching) fetchNextPage();
  }, [hasNextPage, isFetching]);
  const rows = useMemo(() => (data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any), [data]);
  return { rows, ready: status === "success" && !hasNextPage, failed: status === "error" };
}

/* ---------- KPI cards ---------- */
type K = { id: string; label: string; value: number | null; of: number | null; unit: string; period: string; prior: number | null; priorPeriod: string; source: string; url: string };
const mapK = (f: any): K => ({ id: str(f.id), label: str(f.label), value: toNum(f.value), of: toNum(f.of), unit: str(f.unit), period: str(f.period), prior: toNum(f.prior), priorPeriod: str(f.priorPeriod), source: str(f.source), url: str(f.url) });

function show(k: K, v: number): { pre: string; n: string; suf: string } {
  if (k.unit === "£m") return v >= 1000 ? { pre: "£", n: nf(1, 1).format(v / 1000), suf: "bn" } : { pre: "£", n: fmt(v), suf: "m" };
  if (k.unit === "%") return { pre: "", n: nf(1, 1).format(v), suf: "%" };
  return { pre: "", n: fmt(v), suf: "" };
}
function showDelta(k: K, c: number): string {
  const a = Math.abs(c);
  if (k.unit === "£m") return a >= 1000 ? "£" + nf(1, 1).format(a / 1000) + "bn" : "£" + fmt(a) + "m";
  return fmt(a);
}

function Delta({ k }: { k: K }) {
  if (k.value === null || k.prior === null) return <p className="mt-2 h-4" />;
  const c = k.value - k.prior;
  const dir = Math.abs(c) < 1e-9 ? 0 : c > 0 ? 1 : -1;
  return (
    <p className="mt-2 text-[13px] font-medium text-muted-foreground">
      <span className="text-xs">{dir > 0 ? "▲" : dir < 0 ? "▼" : "•"} </span>
      {dir === 0 ? "No change" : showDelta(k, c)}
      {k.priorPeriod && dir !== 0 ? <span className="font-normal"> vs {k.priorPeriod}</span> : null}
    </p>
  );
}

function Big({ k, size = "text-4xl" }: { k: K; size?: string }) {
  if (k.value === null) return null;
  const x = show(k, k.value);
  return (
    <p className={"font-bold leading-none tracking-tight tabular-nums " + size}>
      {x.pre}
      {x.n}
      {x.suf ? <span className="text-xl font-semibold text-muted-foreground">{x.suf}</span> : null}
      {k.of !== null ? <span className="text-xl font-semibold text-muted-foreground"> of {fmt(k.of)}</span> : null}
    </p>
  );
}

function SourceLine({ k }: { k: K }) {
  return (
    <BrandStrip pad="p5s" compact><div className="flex items-center justify-between gap-2 min-w-0">
      <p className="min-w-0">
        {k.period}
        {k.source ? " · " : ""}
        {k.url ? <a href={k.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{k.source}</a> : k.source}
      </p>
    </div></BrandStrip>
  );
}

function kSpec(k: K, label: string, note: string | undefined, id: string): ShareSpec {
  const x = k.value !== null ? show(k, k.value) : null;
  const xs = x ? x.pre + x.n + x.suf : "";
  let change: string | undefined;
  let hd = "";
  if (k.value !== null && k.prior !== null) {
    const c = k.value - k.prior;
    const same = Math.abs(c) < 1e-9;
    change = (same ? "• No change" : (c > 0 ? "▲ " : "▼ ") + showDelta(k, c)) + (k.priorPeriod ? " vs " + k.priorPeriod : "");
    hd = same ? ", unchanged" + (k.priorPeriod ? " since " + k.priorPeriod : "") : ", " + (c > 0 ? "up " : "down ") + showDelta(k, c) + (k.priorPeriod ? " since " + k.priorPeriod : "");
  }
  return {
    id,
    title: "UK defence: " + label,
    headline: xs ? label + ": " + xs + (k.of !== null ? " of " + fmt(k.of) : "") + hd : undefined,
    topic: "Defence",
    date: k.period || undefined,
    change,
    figure: xs || "—",
    figureNote: [k.of !== null ? "Of " + fmt(k.of) + "." : "", note ?? ""].filter(Boolean).join(" ") || undefined,
    foot: "Source: " + (k.source || "Ministry of Defence") + (k.period ? " · " + k.period : ""),
  };
}

function StatCard({ k, label, note, sid, lead }: { k: K; label?: string; note?: string; sid?: string; lead?: boolean }) {
  return (
    <div data-share-id={sid} className={"flex h-full flex-col justify-between rounded-[22px] border border-t-4 bg-card p-5 text-card-foreground shadow-sm" + (lead ? " c10-lead" : "")} style={{ borderTopColor: colFor(k.id) }}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label ?? k.label}</p>
          {sid ? <div className={SHARE_WRAP}><ShareMenu spec={() => kSpec(k, label ?? k.label, note, sid)} /></div> : null}
        </div>
        <div className="mt-2.5"><Big k={k} /></div>
        <Delta k={k} />
        {note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{note}</p> : null}
      </div>
      <SourceLine k={k} />
    </div>
  );
}

/* ---------- line chart ---------- */
type TP = { x: number; label: string; v: number };
type Ser = { name: string; pts: TP[]; tone?: "primary" | "muted" | "dark" };
const STROKE = { primary: "stroke-primary", muted: "stroke-muted-foreground", dark: "stroke-foreground" };
const FILL = { primary: "fill-primary", muted: "fill-muted-foreground", dark: "fill-foreground" };
const BG = { primary: "bg-primary", muted: "bg-muted-foreground", dark: "bg-foreground" };

function niceStep(raw: number) {
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

function LineChart({ series, fmtTick, fmtTip, label, height = 210, zero = false }: { series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; label: string; height?: number; zero?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.pts);
  if (all.length < 2) return <p className="py-8 text-center text-sm text-muted-foreground">Not enough data to chart.</p>;
  const W = 520, H = height, L = 56, R = 14, T = 14, B = 28;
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
  const nLab = Math.min(4, uniq.length);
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
  const dense = all.length > 60;
  return (
    <div className="relative">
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
          const d = s.pts.map((p, j) => (j ? "L" : "M") + x(p.x).toFixed(1) + " " + y(p.v).toFixed(1)).join(" ");
          return (
            <g key={s.name}>
              <path d={d} fill="none" className={tone === "primary" ? undefined : STROKE[tone]} stroke={tone === "primary" ? colFor(label) : undefined} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
              {!dense && s.pts.map((p) => <circle key={p.x} cx={x(p.x)} cy={y(p.v)} r={2.5} className={tone === "primary" ? undefined : FILL[tone]} fill={tone === "primary" ? colFor(label) : undefined} />)}
              {s.pts.length > 0 && <circle cx={x(s.pts[s.pts.length - 1].x)} cy={y(s.pts[s.pts.length - 1].v)} r={4.5} className={tone === "primary" ? undefined : FILL[tone]} fill={tone === "primary" ? colFor(label) : undefined} />}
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

function Legend({ series, label }: { series: Ser[]; label?: string }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
      {series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><span className={"inline-block h-1 w-4 rounded " + ((s.tone ?? "primary") === "primary" ? "" : BG[s.tone ?? "primary"])} style={(s.tone ?? "primary") === "primary" ? { backgroundColor: colFor(label ?? "") } : undefined} />{s.name}</span>)}
    </div>
  );
}

function ChartCard({ title, big, sub, series, fmtTick, fmtTip, source, url, note, height, zero, sid, hl }: { hl?: string; title: string; big?: string; sub?: string; series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; source: string; url?: string; note?: string; height?: number; zero?: boolean; sid?: string }) {
  const spec = (): ShareSpec => {
    const xs = Array.from(new Map(series.flatMap((s) => s.pts).map((p) => [p.x, p.label] as [number, string])).entries()).sort((a, b) => a[0] - b[0]);
    const idx = new Map(xs.map((e, i) => [e[0], i] as [number, number]));
    const main = series.find((s) => (s.tone ?? "primary") === "primary" && s.pts.length > 1) || series.find((s) => s.pts.length > 1);
    const lab = (l: string) => l.replace(/^(\d{4})e$/, "$1 (estimate)");
    let headline: string | undefined;
    if (main) {
      const a = main.pts.find((p) => p.v !== 0) || main.pts[0], b = main.pts[main.pts.length - 1];
      headline = (hl || (series.length === 1 ? title : main.name)) + ": " + fmtTip(b.v) + " in " + lab(b.label) + (b.v === a.v ? ", the same as " : b.v > a.v ? ", up from " : ", down from ") + fmtTip(a.v) + " in " + lab(a.label);
    }
    return {
      id: sid as string,
      title,
      headline,
      topic: "Defence",
      date: xs.length ? lab(xs[xs.length - 1][1]) : undefined,
      subtitle: big ? big + (sub ? ", " + sub : "") : undefined,
      xLabels: xs.map((e) => e[1]),
      yFmt: fmtTick,
      lines: series.map((s) => {
        const t = s.tone ?? "primary";
        const last = s.pts[s.pts.length - 1];
        return { pts: s.pts.map((p) => ({ x: idx.get(p.x) as number, y: p.v })), color: t === "primary" ? GREEN : t === "dark" ? "var(--c-ink)" : "var(--c-comp)", dashed: t === "muted", label: s.name + (last ? ": " + fmtTip(last.v) : "") };
      }),
      foot: "Source: " + source + (note ? " · " + note : ""),
    };
  };
  return (
    <div data-share-id={sid} className="flex h-full min-w-0 flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={topBar(colFor(title))}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        {sid ? <div className={SHARE_WRAP}><ShareMenu spec={spec} /></div> : null}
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
      {series.length > 1 ? <Legend series={series} label={title} /> : null}
      <BrandStrip pad="p5s" compact><div className="flex items-center justify-between gap-2 min-w-0">
        <span className="min-w-0">{url ? <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{source}</a> : source}</span>
      </div></BrandStrip>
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

function Panel({ title, children, foot, share, sid }: { title: string; children: React.ReactNode; foot?: React.ReactNode; share?: () => ShareSpec; sid?: string }) {
  return (
    <div data-share-id={sid} className="flex h-full min-w-0 flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={topBar(colFor(title))}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        {share ? <div className={SHARE_WRAP}><ShareMenu spec={share} /></div> : null}
      </div>
      <div className="mt-3 flex-1 space-y-2.5">{children}</div>
      <BrandStrip pad="p5s" compact><div className="flex items-center justify-between gap-2 min-w-0">
        <div className="min-w-0">{foot}</div>
      </div></BrandStrip>
    </div>
  );
}

function HBar({ label, value, max, text, sub }: { label: string; value: number; max: number; text: string; sub?: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate">{label}</span>
        <span className="shrink-0 font-semibold tabular-nums">{text}{sub ? <span className="font-normal text-muted-foreground"> {sub}</span> : null}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-muted">
        <div className="h-2 rounded-full" style={{ width: Math.max(1.5, Math.min(100, (value / (max || 1)) * 100)) + "%", backgroundColor: "var(--c-ink)" }} />
      </div>
    </div>
  );
}

type EqRow = { item: string; ins: number | null; total: number; order: number };
function EqList({ rows }: { rows: EqRow[] }) {
  return (
    <>
      {rows.map((r) => {
        if (r.ins === null) {
          return (
            <div key={r.item} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate">{r.item}</span>
              <span className="shrink-0 tabular-nums"><span className="font-semibold">{fmt(r.total)}</span><span className="text-muted-foreground"> in fleet</span></span>
            </div>
          );
        }
        return <HBar key={r.item} label={r.item} value={r.ins} max={r.total} text={fmt(r.ins) + " of " + fmt(r.total)} sub={r.total ? Math.round((r.ins / r.total) * 100) + "%" : ""} />;
      })}
    </>
  );
}

const PARENTS = new Set(["Royal Navy Submarine Service", "Royal Navy Surface Fleet", "Royal Fleet Auxiliary", "Fixed wing Platforms", "Rotary-wing Platforms", "Uncrewed Aircraft Systems"]);
const LAND_PICK = ["Challenger 2 Main Battle Tank", "Ajax (all variants)", "Boxer", "Warrior", "Jackal", "Foxhound", "Mastiff", "Panther", "Archer", "L118 105mm Light Gun", "Multiple Launcher Rocket System", "Stormer (Ground Based Air Defence (GBAD))"];
const LAND_NAME: Record<string, string> = { "Challenger 2 Main Battle Tank": "Challenger 2 tank", "Ajax (all variants)": "Ajax armoured vehicle", "Stormer (Ground Based Air Defence (GBAD))": "Stormer air defence", "L118 105mm Light Gun": "L118 light gun", "Multiple Launcher Rocket System": "Rocket launcher (MLRS)" };

const NATO_URL = "https://www.nato.int/content/dam/nato/webready/documents/finance/def-exp-2026-en.pdf";
const NRR_URL = "https://www.gov.uk/government/publications/national-risk-register-2025";
const AGG = "NATO Europe and Canada";
type NRow = { country: string; year: number; share: number; est: boolean };
type Risk = { id: string; name: string; cat: string; impact: number; lik: number };

function RankBar({ label, value, max, hl, est }: { label: string; value: number; max: number; hl?: boolean; est?: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className={"truncate " + (hl ? "font-bold" : "")}>{label}</span>
        <span className="shrink-0 font-semibold tabular-nums">{nf(2, 2).format(value)}%{est ? <span className="font-normal text-muted-foreground"> est.</span> : null}</span>
      </div>
      <div className="relative mt-1 h-2 rounded-full bg-muted">
        <div className={"h-2 rounded-full " + (hl ? "bg-[var(--c-s3)]" : "bg-muted-foreground/60")} style={{ width: Math.max(1.5, Math.min(100, (value / max) * 100)) + "%" }} />
        <div className="absolute -top-1 h-4 w-px bg-foreground" style={{ left: (3.5 / max) * 100 + "%" }} />
      </div>
    </div>
  );
}

function NatoSection({ rows }: { rows: NRow[] }) {
  const [ys, setYs] = useState(2026);
  const serie = (c: string, name: string, tone: "primary" | "muted" | "dark"): Ser => ({ name, tone, pts: rows.filter((r) => r.country === c).sort((a, b) => a.year - b.year).map((r) => ({ x: r.year, label: String(r.year) + (r.est ? "e" : ""), v: r.share })) });
  const years = Array.from(new Set(rows.filter((r) => r.country !== AGG).map((r) => r.year))).sort().filter((y) => rows.filter((r) => r.year === y && r.country !== AGG).length >= 20);
  const allies = rows.filter((r) => r.country !== AGG && r.year === ys).sort((a, b) => b.share - a.share);
  const uk = allies.find((a) => a.country === "United Kingdom");
  if (!uk) return <p className="text-sm text-muted-foreground">NATO comparison is not available right now.</p>;
  const rank = allies.filter((a) => a.share > uk.share).length + 1;
  const meets = allies.filter((a) => a.share >= 3.5).length;
  const max = Math.max(...allies.map((a) => a.share), 3.5);
  const NATO_SRC = "Source: NATO, Defence Investment of NATO Countries (2014-2026)";
  const tile = (label: string, big: string, note: string, sid: string, headline?: string) => (
    <div data-share-id={sid} className="flex h-full flex-col rounded-[22px] border border-t-4 bg-card p-5 text-card-foreground shadow-sm" style={{ borderTopColor: colFor(label) }}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
        <div className={SHARE_WRAP}><ShareMenu spec={() => ({ id: sid, title: label, headline, topic: "Defence · NATO", date: yl(ys), subtitle: "NATO allies, " + yl(ys), figure: big, figureNote: note, foot: NATO_SRC + " · cut-off 3 July 2026" })} /></div>
      </div>
      <p className="mt-2.5 text-4xl font-bold leading-none tracking-tight tabular-nums">{big}</p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{note}</p>
      <BrandStrip pad="p5s" />
    </div>
  );
  const yl = (y: number) => String(y) + (allies.length && rows.find((r) => r.year === y && r.country === "United Kingdom")?.est ? " (estimate)" : "");
  const specAllies = (): ShareSpec => {
    const ranked = allies.map((a, i) => ({ a, i }));
    return shareFitBars({
      id: "nato-all-allies",
      title: "Core defence spending as a share of GDP, " + ys,
      headline: "The UK ranks " + rank + " of " + allies.length + " NATO allies, at " + nf(2, 2).format(uk.share) + "% of GDP",
      topic: "Defence · NATO",
      date: yl(ys),
      subtitle: meets + " allies reach the 3.5% core target",
      bars: ranked.map((p) => ({ label: p.i + 1 + ". " + p.a.country, value: p.a.share, text: nf(2, 2).format(p.a.share) + "%" + (p.a.est ? " est." : ""), hi: p.a.country === "United Kingdom" })),
      foot: NATO_SRC + " · cut-off 3 July 2026",
    }, (b) => !!b.hi);
  };
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <ChartCard sid="nato-gdp-trend" title="Core defence spending as a share of GDP" series={[serie("United Kingdom", "United Kingdom", "primary"), serie("United States", "United States", "dark"), serie(AGG, "NATO Europe and Canada (combined)", "muted")]} fmtTick={(v) => nf(1, 1).format(v) + "%"} fmtTip={(v) => nf(2, 2).format(v) + "%"} source="NATO, Defence Investment of NATO Countries (2014-2026)" url={NATO_URL} note="2025 and 2026 are NATO estimates. UK years are fiscal years (2025 is 2025/26)." zero />
        <div className="grid gap-4 sm:grid-cols-2">
        {tile("UK core defence spending", nf(2, 2).format(uk.share) + "%", "of GDP, " + yl(ys) + ". NATO's definition and method.", "nato-uk-share", "UK core defence spending is " + nf(2, 2).format(uk.share) + "% of GDP in " + yl(ys))}
        {tile("UK rank among allies", rank + " of " + allies.length, "Ranked by share of GDP spent on core defence, " + ys + ".", "nato-uk-rank", "The UK ranks " + rank + " of " + allies.length + " NATO allies on core defence spending as a share of GDP")}
        {tile("Allies at 3.5% or more", String(meets), "of " + allies.length + " allies reach the 3.5% core target in " + ys + ".", "nato-allies-at-target", meets + " of " + allies.length + " NATO allies reach the 3.5% core defence target in " + ys)}
        <div className="flex h-full flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={topBar("var(--c-ink)")}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">The 2035 commitment</p>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">At the 2025 Hague Summit, allies committed to 5% of GDP on defence by 2035: 3.5% on core defence plus 1.5% on defence- and security-related spending.</p>
          <BrandStrip pad="p5s" />
        </div>
        </div>
      </div>
      <div data-share-id="nato-all-allies" className="flex h-full flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={topBar("var(--c-ink)")}>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sm:whitespace-nowrap">All allies, core defence spending as a share of GDP</p>
            <div className="flex items-center gap-1">
              {years.map((y) => <button key={y} type="button" onClick={() => setYs(y)} className={"rounded-md border px-2 py-0.5 text-xs font-medium " + (y === ys ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{y}</button>)}
              <div className="-my-2 -mr-2 ml-1 shrink-0"><ShareMenu spec={specAllies} /></div>
            </div>
          </div>
          <div className="mt-3 grid flex-1 gap-x-8 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {allies.map((a) => <RankBar key={a.country} label={a.country} value={a.share} max={max} hl={a.country === "United Kingdom"} est={a.est} />)}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">The black tick on each bar marks the 3.5% core target. <a href={NATO_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">NATO, Defence Investment of NATO Countries (2014-2026)</a>, cut-off 3 July 2026. Shares are of GDP in 2021 prices, so they will not match the MOD's own figures above exactly. NATO gives the defence- and security-related 1.5% only as a combined figure for Europe and Canada, not by country.</p><BrandStrip pad="p5s" />
      </div>
    </>
  );
}

const LIK = ["Under 0.2%", "0.2% to 1%", "1% to 5%", "5% to 25%", "Over 25%"];
const idKey = (r: Risk) => parseInt(r.id, 10) * 10 + (r.id.length > String(parseInt(r.id, 10)).length ? r.id.charCodeAt(r.id.length - 1) - 96 : 0);

function RiskMatrix({ risks }: { risks: Risk[] }) {
  const [cat, setCat] = useState("All");
  const [sel, setSel] = useState<[number, number] | null>(null);
  const cats = Array.from(new Set(risks.map((r) => r.cat)));
  const shown = risks.filter((r) => cat === "All" || r.cat === cat);
  const cell = (i: number, l: number) => shown.filter((r) => r.impact === i && r.lik === l).sort((a, b) => idKey(a) - idKey(b));
  const picked = sel ? cell(sel[0], sel[1]) : [];
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {["All", ...cats].map((c) => <button key={c} type="button" onClick={() => setCat(c)} className={"rounded-full border px-3 py-1 text-xs font-medium " + (c === cat ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{c}{c === "All" ? " (" + risks.length + ")" : " (" + risks.filter((r) => r.cat === c).length + ")"}</button>)}
      </div>
      <div className="grid gap-4 md:grid-cols-5">
        <div className="flex flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm md:col-span-3" style={topBar("var(--c-ink)")}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Impact (5 is most severe) against likelihood</p>
          <div className="mt-3 grid grid-cols-[auto_repeat(5,minmax(0,1fr))] gap-1.5">
            {[5, 4, 3, 2, 1].map((i) => (
              <>
                <div key={"y" + i} className="flex items-center pr-1 text-xs font-semibold text-muted-foreground">{i}</div>
                {[1, 2, 3, 4, 5].map((l) => {
                  const rs = cell(i, l);
                  const on = sel && sel[0] === i && sel[1] === l;
                  return (
                    <button key={i + "-" + l} type="button" onClick={() => setSel([i, l])} className={"relative min-h-[92px] overflow-hidden rounded-md border p-1.5 text-left " + (on ? "ring-2 ring-primary" : "hover:border-foreground/40")}>
                      <div className="absolute inset-0 bg-primary" style={{ opacity: 0.03 + ((i + l - 2) / 8) * 0.3 }} />
                      <div className="relative flex flex-wrap gap-1">
                        {rs.map((r) => <span key={r.id} title={r.name} className="rounded border bg-background px-1 text-[10px] font-semibold tabular-nums">{r.id}</span>)}
                      </div>
                    </button>
                  );
                })}
              </>
            ))}
            <div />
            {LIK.map((t, k) => <div key={t} className="pt-1 text-center text-[10px] leading-tight text-muted-foreground"><span className="font-semibold">{k + 1}</span><br />{t}</div>)}
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">Likelihood is the chance of the reasonable worst-case version happening, over 2 years for malicious risks and 5 years for non-malicious risks. Select a square to see its risks.</p>
          <BrandStrip pad="p5s" />
        </div>
        <div className="md:col-span-2">
          <Panel title={sel ? "Impact " + sel[0] + ", likelihood " + sel[1] + " (" + LIK[sel[1] - 1] + ")" : "Risks in the selected square"} foot="Names and positions as published in the National Risk Register 2025.">
            {!sel && <p className="text-sm text-muted-foreground">Select a square in the matrix to see which risks sit there.</p>}
            {sel && picked.length === 0 && <p className="text-sm text-muted-foreground">No risks in this square{cat !== "All" ? " for " + cat : ""}.</p>}
            {picked.map((r) => (
              <div key={r.id} className="text-sm">
                <p><span className="mr-1.5 rounded border px-1 text-[10px] font-semibold tabular-nums">{r.id}</span>{r.name}</p>
                <p className="ml-7 text-xs text-muted-foreground">{r.cat}</p>
              </div>
            ))}
          </Panel>
        </div>
      </div>
    </>
  );
}

const yr = (p: string) => parseInt(p.slice(0, 4), 10);
const qx = (sort: number) => { const y = Math.floor(sort / 10000), m = Math.floor((sort % 10000) / 100); return y + (m - 1) / 12; };

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "UK Defence at a Glance" });
  const subtitle = useTextSetting({ name: "subtitle", label: "Section subtitle", initialValue: "People, equipment and spending across the UK's armed forces and the Ministry of Defence, from the MOD's official statistics." });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Sources: Ministry of Defence, Quarterly service personnel statistics (July 2026); UK armed forces equipment and formations (2026); Defence departmental resources (2025); MOD regional expenditure with industry (2025/26). Personnel are counted at the quarter shown; equipment is counted at 1 April. 'In service' is the MOD's own measure; the gap between in service and total is the nearest official indication of equipment that is not available, and the MOD does not publish how many items are in maintenance at any moment. The MOD does not publish where forces are deployed, nor an overall readiness score, so none is shown here. Spending figures are the latest audited outturn (2024/25) and are in current prices unless stated. The cost of operations is a cost figure and says nothing about the number of people deployed.",
  });

  const kQ = useAll(useRecords({ from: ds.kpis, select: kpiSelect, count: 100 }));
  const pQ = useAll(useRecords({ from: ds.personnel, select: persSelect, count: 100 }));
  const fQ = useAll(useRecords({ from: ds.flows, select: flowSelect, count: 100 }));
  const hQ = useAll(useRecords({ from: ds.harmony, select: harSelect, count: 100 }));
  const eQ = useAll(useRecords({ from: ds.equipment, select: eqSelect, count: 100 }));
  const sQ = useAll(useRecords({ from: ds.spend, select: spSelect, count: 100 }));
  const iQ = useAll(useRecords({ from: ds.industry, select: inSelect, count: 100 }));
  const nQ = useAll(useRecords({ from: ds.nato, select: natoSelect, count: 100 }));
  const rQ = useAll(useRecords({ from: ds.risks, select: riskSelect, count: 100 }));

  const loading = ![kQ, pQ, fQ, hQ, eQ, sQ, iQ, nQ, rQ].every((x) => x.ready || x.failed);
  const failed = kQ.failed;

  const kpis = useMemo(() => kQ.rows.map(mapK).filter((k) => k.id && k.value !== null), [kQ.rows]);
  const kp = (id: string) => kpis.find((k) => k.id === id);

  const pers = useMemo(() => pQ.rows.map((f) => ({ date: str(f.date), sort: toNum(f.sort) ?? 0, total: toNum(f.total), reg: toNum(f.reg), navy: toNum(f.navy), army: toNum(f.army), raf: toNum(f.raf) })).filter((r) => r.sort).sort((a, b) => a.sort - b.sort), [pQ.rows]);
  const flows = useMemo(() => fQ.rows.map((f) => ({ date: str(f.date), sort: toNum(f.sort) ?? 0, intake: toNum(f.intake), outflow: toNum(f.outflow) })).filter((r) => r.sort).sort((a, b) => a.sort - b.sort), [fQ.rows]);
  const har = useMemo(() => hQ.rows.map((f) => ({ date: str(f.date), sort: toNum(f.sort) ?? 0, navy: toNum(f.navy), army: toNum(f.army), raf: toNum(f.raf) })).filter((r) => r.sort).sort((a, b) => a.sort - b.sort), [hQ.rows]);

  const short = (d: string) => d.replace(/^\d+ /, "");
  const pts = (rows: any[], key: string, lab?: (r: any) => string): TP[] => rows.filter((r) => r[key] !== null).map((r) => ({ x: qx(r.sort), label: lab ? lab(r) : short(r.date), v: r[key] as number }));

  const spend = useMemo(() => {
    const m: Record<string, Record<string, number>> = {};
    sQ.rows.forEach((f) => { const s = str(f.series), p = str(f.period), v = toNum(f.value); if (s && p && v !== null) (m[s] = m[s] || {})[p] = v; });
    return m;
  }, [sQ.rows]);
  const sPts = (s: string, from?: string): TP[] => Object.keys(spend[s] ?? {}).filter((p) => !from || p >= from).sort().map((p) => ({ x: yr(p), label: p, v: spend[s][p] }));
  const lastP = (s: string) => Object.keys(spend[s] ?? {}).sort().pop() ?? "";
  const sv = (s: string, p: string) => (spend[s] ? spend[s][p] ?? null : null);

  const eq = useMemo(() => {
    const all = eQ.rows.map((f) => ({ group: str(f.group), item: str(f.item), year: toNum(f.year) ?? 0, ins: toNum(f.ins), total: toNum(f.total), order: toNum(f.order) ?? 0 }));
    const out: Record<string, { ys: number; rows: EqRow[]; prev: Record<string, number | null> }> = {};
    ["Vessels", "Fixed wing", "Rotary wing", "Land"].forEach((g) => {
      const rows = all.filter((r) => r.group === g);
      const ys = Math.max(0, ...rows.map((r) => r.year));
      const cur = rows.filter((r) => r.year === ys && r.total !== null && r.total > 0 && !PARENTS.has(r.item)).sort((a, b) => a.order - b.order).map((r) => ({ item: r.item, ins: r.ins, total: r.total as number, order: r.order }));
      const prev: Record<string, number | null> = {};
      rows.filter((r) => r.year === ys - 1).forEach((r) => { prev[r.item] = r.total; });
      out[g] = { ys, rows: cur, prev };
    });
    return out;
  }, [eQ.rows]);

  const region = useMemo(() => {
    const m: Record<string, { v: number | null; pp: number | null }> = {};
    iQ.rows.forEach((f) => {
      const r = str(f.region), met = str(f.metric), per = str(f.period), v = toNum(f.value);
      if (!r || v === null || per !== "2025/26") return;
      if (met === "MOD spend with UK industry (£m)") (m[r] = m[r] || { v: null, pp: null }).v = v;
      if (met === "MOD spend with UK industry per person (£)") (m[r] = m[r] || { v: null, pp: null }).pp = v;
    });
    return Object.keys(m).filter((r) => r !== "England" && r !== "UK Total" && r !== "UK" && m[r].v !== null).map((r) => ({ region: r, v: m[r].v as number, pp: m[r].pp })).sort((a, b) => b.v - a.v);
  }, [iQ.rows]);

  const nato = useMemo<NRow[]>(() => nQ.rows.map((f) => ({ country: str(f.country), year: toNum(f.year) ?? 0, share: toNum(f.share) ?? NaN, est: str(f.est).toLowerCase() === "yes" })).filter((r) => r.country && r.year && !isNaN(r.share)), [nQ.rows]);
  const riskList = useMemo<Risk[]>(() => rQ.rows.map((f) => ({ id: str(f.id), name: str(f.name), cat: str(f.cat), impact: toNum(f.impact) ?? 0, lik: toNum(f.lik) ?? 0 })).filter((r) => r.id && r.impact >= 1 && r.lik >= 1), [rQ.rows]);

  const total = kp("def_personnel_total"), regs = kp("def_regulars"), resv = kp("def_reserves"), civ = kp("def_civilians");
  const ships = kp("def_ships"), subs = kp("def_subs"), fw = kp("def_fixed_wing"), rot = kp("def_rotary"), tanks = kp("def_tanks");
  const dSpend = kp("def_spend"), dShare = kp("def_share_of_dep"), dEquip = kp("def_equip_spend"), dPers = kp("def_personnel_costs"), dOps = kp("def_ops_cost"), dUkr = kp("def_ukraine_cost"), dInd = kp("def_uk_industry");
  const latestP = pers[pers.length - 1];
  const sp = (k: K | undefined) => (k ? k.source : "");
  const srcP = total?.source ?? "MOD, Quarterly service personnel statistics", urlP = total?.url;

  const lp = lastP("Defence spending (WS3)") || "2024/25";
  const breakdown = ["Personnel Costs", "Equipment Support Costs", "Infrastructure Costs", "Inventory Consumption", "Other Costs and Services", "Depreciation and Impairment"].map((s) => ({ s, v: sv(s, lp) })).filter((r) => r.v !== null) as { s: string; v: number }[];
  const eqSplit = [["Buying new equipment (capital)", sv("Equipment capital spending", lp)], ["Maintaining and supporting equipment", sv("Equipment support spending", lp)], ["Research and development", sv("Research and development spending", lp)]].filter((r) => r[1] !== null) as [string, number][];
  const depts = [["Defence", sv("RDEL Defence (£bn)", lp)], ["Health and Social Care", sv("RDEL Health and Social Care (£bn)", lp)], ["Education", sv("RDEL Education (£bn)", lp)], ["Work and Pensions", sv("RDEL Work and Pensions (£bn)", lp)]].filter((r) => r[1] !== null) as [string, number][];
  const opsRows = Object.keys(spend).filter((s) => s.startsWith("Cost of operations 2024/25: ") && !s.endsWith(": Total")).map((s) => ({ name: s.replace("Cost of operations 2024/25: ", ""), v: spend[s]["2024/25"] })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v);
  const landRows = (eq["Land"]?.rows ?? []).filter((r) => LAND_PICK.indexOf(r.item) >= 0);
  const landPrev = eq["Land"]?.prev ?? {};

  const eqSpec = (id: string, t: string, rows: EqRow[], k: K | undefined, ys: number | undefined) => (): ShareSpec => {
    const top = rows.slice().sort((a, b) => b.total - a.total);
    const kv = k && k.value !== null ? k.value : null;
    return shareFitBars({
      id,
      title: t,
      headline: kv !== null && k && k.of !== null ? t.replace(/: in service of total$/, "") + ": " + fmt(kv) + " of " + fmt(k.of) + " in service" : undefined,
      topic: "Defence",
      date: ys ? "1 April " + ys : undefined,
      subtitle: "In service of total, at 1 April " + (ys || "") + (rows.length > 1 ? ", largest fleets first" : ""),
      bars: top.map((r) => ({ label: r.item, value: r.ins !== null ? r.ins : r.total, text: r.ins !== null ? fmt(r.ins) + " of " + fmt(r.total) : fmt(r.total) + " in fleet" })),
      foot: "Source: " + (sp(k) || "Ministry of Defence") + (ys ? " · at 1 April " + ys : ""),
    });
  };
  const barSpec = (id: string, t: string, sub: string | undefined, rows: { label: string; v: number; text: string }[], foot: string, headline?: string, date?: string) => (): ShareSpec =>
    shareFitBars({
      id,
      title: t,
      headline: headline === "" ? undefined : headline || (rows.length > 1 ? ((m) => m.label + " is the largest, at " + m.text)(rows.reduce((a, r) => (r.v > a.v ? r : a))) : undefined),
      topic: "Defence",
      date,
      subtitle: sub || undefined,
      bars: rows.map((r) => ({ label: r.label, value: r.v, text: r.text })),
      foot: "Source: " + foot + (date ? " · " + date : ""),
    });
  const MODS = dSpend?.source ?? "MOD, Defence departmental resources";
  const svcId = ["service-navy", "service-army", "service-raf"];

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

  const svc = latestP ? [{ n: "Royal Navy and Royal Marines", v: latestP.navy, d: "Ships, submarines, the Fleet Air Arm and the Royal Marines." }, { n: "British Army", v: latestP.army, d: "Land forces: armoured, infantry, artillery, engineers, logistics and Army aviation. Includes Gurkhas and the reserves." }, { n: "Royal Air Force", v: latestP.raf, d: "Combat, transport, surveillance and tanker aircraft, plus training and the Royal Auxiliary Air Force." }] : [];

  return (
    <div ref={rootRef} className="container py-8 md:py-10">
      <div className="content space-y-10">
        <div>
          <style>{C10_CSS}</style>
          <Eyebrow>Defence</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}</div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        )}
        {!loading && failed && <p className="rounded-xl border p-6 text-center text-muted-foreground">The latest figures couldn't be loaded. Please refresh the page.</p>}

        {!loading && !failed && (
          <>
            <Section title="People" intro="Who serves in the UK armed forces, and how the numbers are changing.">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {total && <StatCard lead k={total} sid="personnel-total" label="Armed forces personnel" note="Regulars, Gurkhas and the Volunteer Reserve." />}
                {regs && <StatCard k={regs} sid="regulars" label="Regular forces" note="Full-time UK Regular personnel, excluding Gurkhas." />}
                {resv && <StatCard k={resv} sid="reserves" label="Volunteer Reserve" note="Part-time reservists who can be called up." />}
                {civ && <StatCard k={civ} sid="civil-servants" label="MOD civil servants" note="Full-time equivalent. Not included in the armed forces figures." />}
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {svc.map((s, si) => (
                  <div key={s.n} data-share-id={svcId[si]} className="flex flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={topBar(PAL[si % PAL.length])}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{s.n}</p>
                      <div className={SHARE_WRAP}><ShareMenu spec={() => { const sk = ["navy", "army", "raf"][si]; const hist = pts(pers, sk); const lab = new Map(hist.map((p) => [p.x, p.label] as [number, string])); return { id: svcId[si], title: s.n + ": personnel", headline: s.v !== null ? s.n + ": " + fmt(s.v) + " personnel" + (latestP?.date ? " at " + latestP.date : "") : undefined, topic: "Defence", date: latestP?.date, figure: s.v !== null ? fmt(s.v) : "—", figureNote: s.d, spark: hist.length > 1 ? hist.map((p) => ({ x: p.x, y: p.v })) : undefined, sparkLabel: "Personnel over time", sparkXFmt: (x: number) => lab.get(x) ?? "", foot: "Source: " + srcP + (latestP?.date ? " · " + latestP.date : "") }; }} /></div>
                    </div>
                    <p className="mt-2 text-3xl font-bold leading-none tracking-tight tabular-nums">{s.v !== null ? fmt(s.v) : "–"}</p>
                    <p className="mt-1 text-xs text-muted-foreground">personnel, {latestP?.date}</p>
                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{s.d}</p>
                    <BrandStrip pad="p5s" />
                  </div>
                ))}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <ChartCard sid="personnel-trend" hl="UK armed forces personnel" title="UK armed forces personnel over time" big={total ? fmt(total.value as number) : undefined} sub={total?.period} series={[{ name: "All personnel", pts: pts(pers, "total") }, { name: "Regular forces", pts: pts(pers, "reg"), tone: "muted" }]} fmtTick={(v) => nf(0, 0).format(v / 1000) + "k"} fmtTip={fmt} source={srcP} url={urlP} />
                <ChartCard sid="personnel-by-service" hl="Army personnel" title="UK armed forces by service" series={[{ name: "Army", pts: pts(pers, "army") }, { name: "Royal Navy and Marines", pts: pts(pers, "navy"), tone: "dark" }, { name: "Royal Air Force", pts: pts(pers, "raf"), tone: "muted" }]} fmtTick={(v) => nf(0, 0).format(v / 1000) + "k"} fmtTip={fmt} source={srcP} url={urlP} note="All personnel including reserves and Gurkhas." />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <ChartCard sid="joining-leaving" hl="Joined the UK Regular forces, 12 months" title="Joining and leaving the UK Regular forces (12 months)" series={[{ name: "Joined", pts: pts(flows, "intake", (r) => short(r.date)) }, { name: "Left", pts: pts(flows, "outflow", (r) => short(r.date)), tone: "muted" }]} fmtTick={(v) => nf(0, 0).format(v / 1000) + "k"} fmtTip={fmt} source={srcP} url={urlP} note="Each point is the total for the 12 months ending at that date." />
                <Panel title="How defence is organised">
                  <p className="text-sm leading-relaxed text-muted-foreground">The Ministry of Defence is the government department. Its armed forces are the Royal Navy and Royal Marines, the British Army and the Royal Air Force, supported by joint organisations:</p>
                  <ul className="space-y-1.5 text-sm text-muted-foreground">
                    <li><span className="font-semibold text-foreground">Strategic Command</span>: joint operations and joint capabilities</li>
                    <li><span className="font-semibold text-foreground">Defence Equipment and Support</span>: buys and maintains equipment</li>
                    <li><span className="font-semibold text-foreground">Defence Infrastructure Organisation</span>: bases, housing and land</li>
                    <li><span className="font-semibold text-foreground">Defence Nuclear Organisation</span>: the nuclear deterrent and nuclear-powered submarines</li>
                  </ul>
                  <p className="text-xs text-muted-foreground">Figures on this page are published by the MOD for the department as a whole.</p>
                </Panel>
              </div>
            </Section>

            <Section title="Equipment" intro={"What the armed forces have, at 1 April " + (eq["Vessels"]?.ys || "") + ". 'In service' is the MOD's own measure of what is available; the rest of the total is not."}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {ships && <StatCard k={ships} sid="surface-ships" label="Surface ships in service" />}
                {subs && <StatCard k={subs} sid="submarines" label="Submarines" />}
                {fw && <StatCard k={fw} sid="fixed-wing" label="Fixed-wing aircraft in service" note="Includes uncrewed aircraft and trainers." />}
                {rot && <StatCard k={rot} sid="helicopters" label="Helicopters in service" />}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <Panel title="UK ships and submarines: in service of total" foot={sp(ships)} sid="ships-submarines" share={eqSpec("ships-submarines", "UK ships and submarines: in service of total", eq["Vessels"]?.rows ?? [], ships, eq["Vessels"]?.ys)}>
                  <EqList rows={eq["Vessels"]?.rows ?? []} />
                </Panel>
                <Panel title="UK fixed-wing aircraft: in service of total" foot={sp(fw)} sid="fixed-wing-fleet" share={eqSpec("fixed-wing-fleet", "UK fixed-wing aircraft: in service of total", (eq["Fixed wing"]?.rows ?? []).filter((r) => r.total >= 3), fw, eq["Fixed wing"]?.ys)}>
                  <EqList rows={(eq["Fixed wing"]?.rows ?? []).filter((r) => r.total >= 3)} />
                </Panel>
                <Panel title="UK helicopters: in service of total" foot={sp(rot)} sid="helicopter-fleet" share={eqSpec("helicopter-fleet", "UK helicopters: in service of total", eq["Rotary wing"]?.rows ?? [], rot, eq["Rotary wing"]?.ys)}>
                  <EqList rows={eq["Rotary wing"]?.rows ?? []} />
                </Panel>
                <Panel title="Army vehicles and weapons (selected)" sid="army-vehicles" share={barSpec("army-vehicles", "UK Army vehicles and weapons (selected)", "Total in the fleet at 1 April " + (eq["Land"]?.ys || ""), landRows.map((r) => ({ label: LAND_NAME[r.item] ?? r.item, v: r.total, text: fmt(r.total) })), tanks ? tanks.source : "Ministry of Defence", "", eq["Land"]?.ys ? "1 April " + eq["Land"]?.ys : undefined)} foot={tanks ? tanks.source + ", 1 April " + (eq["Land"]?.ys || "") + ". The MOD does not give an in-service split for land equipment." : ""}>
                  {landRows.map((r) => {
                    const p = landPrev[r.item];
                    const c = p !== null && p !== undefined ? r.total - p : null;
                    return (
                      <div key={r.item} className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate">{LAND_NAME[r.item] ?? r.item}</span>
                        <span className="shrink-0 tabular-nums"><span className="font-semibold">{fmt(r.total)}</span>{c !== null && c !== 0 ? <span className="text-muted-foreground"> {c > 0 ? "▲" : "▼"} {fmt(Math.abs(c))}</span> : null}</span>
                      </div>
                    );
                  })}
                </Panel>
              </div>
            </Section>

            <Section title="Money" intro={"What the UK spends on defence. Latest audited year: " + lp + "."}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {dSpend && <StatCard k={dSpend} sid="defence-spending" label="Defence spending" note="Total spending on defence, current prices." />}
                {dShare && <StatCard k={dShare} sid="share-of-spending" label="Share of all departmental spending" note="Defence's share of every department's day-to-day and capital budgets." />}
                {dEquip && <StatCard k={dEquip} sid="equipment-spending" label="Equipment spending" note="New equipment, support and research and development." />}
                {dPers && <StatCard k={dPers} sid="personnel-costs" label="Personnel costs" note="Pay and related costs for service personnel and civil servants." />}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <ChartCard sid="spending-trend" hl="UK defence spending, adjusted for inflation" title="UK defence spending over time" series={[{ name: "Current prices", pts: sPts("Defence spending, current prices", "2003/04"), tone: "muted" }, { name: "Adjusted for inflation (2024/25 prices)", pts: sPts("Defence spending, 2024/25 prices", "2003/04") }]} fmtTick={(v) => "£" + nf(0, 0).format(v / 1000) + "bn"} fmtTip={bn} source={dSpend?.source ?? "MOD, Defence departmental resources"} url={dSpend?.url} note="Billions of pounds a year. Inflation-adjusted figures show the real change." />
                <Panel title="Day-to-day budgets of major departments" sid="department-budgets" share={barSpec("department-budgets", "Day-to-day budgets of major UK departments", lp + ". Resource budgets only, not capital spending", depts.map(([n, v]) => ({ label: n, v, text: "£" + nf(1, 1).format(v) + "bn" })), MODS, undefined, lp)} foot={(dSpend?.source ?? "MOD") + ", " + lp + ". Resource budgets only; the figures leave out capital spending."}>
                  {depts.map(([n, v]) => <HBar key={n} label={n} value={v} max={Math.max(...depts.map((d) => d[1]))} text={"£" + nf(1, 1).format(v) + "bn"} />)}
                </Panel>
                <Panel title={"Where day-to-day defence money goes, " + lp} sid="defence-spend-breakdown" share={barSpec("defence-spend-breakdown", "Where UK day-to-day defence money goes, " + lp, "Depreciation is an accounting charge, not cash", breakdown.map((r) => ({ label: r.s, v: r.v, text: bn(r.v) })), MODS, undefined, lp)} foot={(dSpend?.source ?? "MOD") + ". Depreciation is an accounting charge, not cash."}>
                  {breakdown.map((r) => <HBar key={r.s} label={r.s} value={r.v} max={Math.max(...breakdown.map((d) => d.v))} text={bn(r.v)} />)}
                </Panel>
                <Panel title={"What equipment spending buys, " + lp} sid="equipment-spend-split" share={barSpec("equipment-spend-split", "What UK defence equipment spending buys, " + lp, undefined, eqSplit.map(([n, v]) => ({ label: n, v, text: bn(v) })), dEquip?.source ?? "MOD", undefined, lp)} foot={(dEquip?.source ?? "MOD")}>
                  {eqSplit.map(([n, v]) => <HBar key={n} label={n} value={v} max={Math.max(...eqSplit.map((d) => d[1]))} text={bn(v)} />)}
                </Panel>
              </div>
            </Section>

            <Section title="Operations" intro="The MOD publishes what operations cost, not where its people are. These costs are the nearest official picture of what the armed forces are doing.">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {dOps && <StatCard k={dOps} sid="operations-cost" label="Cost of operations" note="Includes the cost of military aid to Ukraine." />}
                {dUkr && <StatCard k={dUkr} sid="ukraine-cost" label="Ukraine and counter-Russia" />}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <Panel title="Cost of operations, 2024/25" sid="operations-by-name" share={barSpec("operations-by-name", "UK cost of military operations, 2024/25", "Operation names are the MOD's groupings", opsRows.map((r) => ({ label: r.name, v: r.v, text: bn(r.v) })), dOps?.source ?? "MOD", undefined, "2024/25")} foot={(dOps?.source ?? "MOD") + ". Operation names are the MOD's groupings."}>
                  {opsRows.map((r) => <HBar key={r.name} label={r.name} value={r.v} max={opsRows[0]?.v ?? 1} text={bn(r.v)} />)}
                </Panel>
              <ChartCard sid="operations-trend" hl="Cost of Ukraine and counter-Russia operations" title="UK annual cost of military operations" series={[{ name: "All operations", pts: sPts("Cost of operations, total", "2010/11"), tone: "muted" }, { name: "Ukraine and counter-Russia", pts: sPts("Cost of operations, Ukraine", "2010/11") }]} fmtTick={(v) => "£" + nf(0, 1).format(v / 1000) + "bn"} fmtTip={bn} source={dOps?.source ?? "MOD, Defence departmental resources"} url={dOps?.url} zero />
              </div>
            </Section>

            <Section title="Where the Money Is Spent in the UK" intro="MOD spending with UK industry by nation and region, 2025/26. This is spending with companies, not where bases or people are.">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {dInd && <StatCard k={dInd} sid="uk-industry" label="Spend with UK industry" note="Direct and indirect spending with UK-based suppliers." />}
              </div>
              <div data-share-id="industry-by-region" className="rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm md:p-6" style={topBar("var(--c-ink)")}>
                <div className="-mt-2 -mr-2 mb-1 flex justify-end"><ShareMenu spec={barSpec("industry-by-region", "MOD spending with UK industry by nation and region", "2025/26. Spending with companies, not where bases or people are", region.map((r) => ({ label: r.region, v: r.v, text: bn(r.v) })), dInd?.source ?? "MOD, Regional expenditure with industry", undefined, "2025/26")} /></div>
                <div className="grid gap-x-10 gap-y-3 md:grid-cols-2">
                  {region.map((r) => <HBar key={r.region} label={r.region} value={r.v} max={region[0]?.v ?? 1} text={bn(r.v)} sub={r.pp !== null ? "(£" + fmt(r.pp) + " a head)" : undefined} />)}
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">{dInd?.source ?? "MOD, Regional expenditure with industry"}, 2025/26. Direct spending with UK industry, current prices; the per-head figure uses ONS mid-year population estimates.</p><BrandStrip pad="p5" />
              </div>
            </Section>

            {nato.length > 0 && (
              <Section title="How the UK Compares" intro="NATO publishes how much of its economy each ally spends on core defence. This is the yardstick allies use to compare themselves, and the basis of the 2035 target.">
                <NatoSection rows={nato} />
              </Section>
            )}

            <Section title="Readiness: What the Official Data Shows" intro="The MOD publishes no overall measure of how ready the armed forces are. These are the official indicators that bear on it.">
              <div className="grid gap-4 md:grid-cols-2">
                <ChartCard sid="harmony" hl="Army personnel breaching harmony guidelines" title="UK forces: trained personnel breaching harmony guidelines" series={[{ name: "Army", pts: pts(har, "army") }, { name: "Royal Navy and Marines", pts: pts(har, "navy"), tone: "dark" }, { name: "Royal Air Force", pts: pts(har, "raf"), tone: "muted" }]} fmtTick={(v) => nf(0, 0).format(v) + "%"} fmtTip={(v) => nf(1, 1).format(v) + "%"} source={srcP} url={urlP} note="The share of trained Regular personnel who have spent more time away from home than the MOD's guidelines allow. A higher figure means more strain." zero />
                <Panel title="What the data does and doesn't tell us" foot="Sources: MOD statistics listed below.">
                  <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                    <li><span className="font-semibold text-foreground">Equipment availability.</span> The in-service share is shown in the equipment section. It does not say how many items are ready to deploy on any given day.</li>
                    <li><span className="font-semibold text-foreground">Trained strength.</span> The MOD has not published recent figures for how trained numbers compare with what it requires, so no gap is shown.</li>
                    <li><span className="font-semibold text-foreground">Deployments.</span> Where forces are deployed is not published. Operations are shown by cost.</li>
                    <li><span className="font-semibold text-foreground">Readiness for war.</span> No official score exists. Any single figure claiming to measure it would be an opinion, not data.</li>
                  </ul>
                </Panel>
              </div>
            </Section>

            {riskList.length > 0 && (
              <Section title="Resilience: The National Risk Picture" intro="The government's own assessment of the most serious risks the UK could face, from the National Risk Register 2025. It covers civil emergencies of every kind, including terrorism, state threats, infrastructure failure, severe weather and disease. It is not a military threat assessment.">
                <RiskMatrix risks={riskList} />
                <div className="rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">How to read this chart</p>
                  <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-muted-foreground">
                    <li>Each risk is a reasonable worst-case scenario, not a prediction. Squares higher and further right mean more severe and more likely.</li>
                    <li>The impact and likelihood scales are logarithmic, so each step up is a large jump, not an equal one.</li>
                    <li>Some sensitive risks are grouped in the Register, so their position is an average for the group. {riskList.length} entries are plotted.</li>
                    <li>Risks in this section are the Register's own scores. They are not rated by Civic 10DS.</li>
                  </ul>
                  <BrandStrip pad="p5s" compact><div className="flex items-center justify-between gap-2 min-w-0"><p className="min-w-0"><a href={NRR_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">Cabinet Office, National Risk Register 2025</a>, risk matrix.</p></div></BrandStrip>
                </div>
              </Section>
            )}

            <div className="flex flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm md:p-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">What these terms mean</p>
                <Brand />
              </div>
              <ExpandInfo q="What is the difference between Regulars and Reserves?">
                Regulars are full-time members of the Royal Navy, Royal Marines, Army and Royal Air Force. The Volunteer Reserve are part-time: they train in evenings and at weekends alongside civilian jobs and can be called up when needed. Gurkhas are counted with the Regulars.
              </ExpandInfo>
              <ExpandInfo q="What are 'harmony guidelines'?">
                Limits the MOD sets on how much time personnel should spend away from home and family, for example on operations or long exercises. Breaching them is a sign of strain on the forces, because the same people are being sent away too often.
              </ExpandInfo>
              <ExpandInfo q="What are the NATO spending targets?">
                NATO allies agreed in 2014 to spend at least 2% of their economy (GDP) on defence. In 2025 they agreed a new aim for 2035: 3.5% on core defence plus 1.5% on defence- and security-related spending such as resilience and infrastructure, 5% in total.
              </ExpandInfo>
              <ExpandInfo q="What does 'adjusted for inflation' mean on the spending chart?">
                Prices rise over time, so £1 bought more in 2005 than it does today. The inflation-adjusted line shows past spending in today's prices, so you can see whether the real amount spent has gone up or down.
              </ExpandInfo>
              <ExpandInfo q="Why isn't readiness or deployment shown?">
                The MOD does not publish an overall readiness score or where forces are deployed, for security reasons. This page only shows what is officially published, so the nearest indicators are used instead.
              </ExpandInfo>
              <p className="pt-3 text-sm text-muted-foreground">
                See defence alongside other departments on the <a href="/spending-page" className={LINK}>Spending page</a>, big defence projects in <a href="/major-capital-projects" className={LINK}>Major Government Projects</a>, and how the UK compares with other countries in <a href="/uk-vs-the-world" className={LINK}>UK vs the World</a>.
              </p>
              <BrandStrip pad="p5" />
            </div>

            <p className="max-w-4xl text-xs leading-relaxed text-muted-foreground">{footnote}</p>
          </>
        )}
      </div>
    </div>
  );
}
