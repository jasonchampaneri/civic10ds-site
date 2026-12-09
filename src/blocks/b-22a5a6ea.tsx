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
const FOOT = "mt-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-t pt-2.5 text-[11px] text-muted-foreground";

const ds = datasource.define({ kpis: "kpis", ind: "ind", size: "size", ts: "ts", ins: "ins", insind: "insind", reg: "reg", regl: "regl", fdi: "fdi", fdid: "fdid", meta: "meta" });

const kpiSelect = q.select({ key: "Key", label: "Label", value: "Value", prev: "Previous", period: "Period", unit: "Unit", source: "Source" });
const indSelect = q.select({ code: "Code", name: "Industry", bus: "Businesses", emp: "Employment_k", turn: "Turnover_m", busPct: "Businesses_pct", empPct: "Employment_pct", turnPct: "Turnover_pct", tpw: "Turnover_per_worker_k" });
const sizeSelect = q.select({ order: "Order", size: "Size", bus: "Businesses", emp: "Employment_k", turn: "Turnover_m", busPct: "Businesses_pct", empPct: "Employment_pct", turnPct: "Turnover_pct" });
const tsSelect = q.select({ year: "Year", all: "All_businesses", employers: "Employers", none: "No_employees" });
const insSelect = q.select({ period: "Period", year: "Year", month: "Month", total: "Total_sa", nsa: "Total_nsa", rate: "Rate_per_10k" });
const insIndSelect = q.select({ sec: "Section", name: "Industry", year: "Year", n: "Insolvencies" });
const regSelect = q.select({ year: "Year", inc: "Incorporations", dis: "Dissolved", end: "End_register", eff: "Effective_register" });
const reglSelect = q.select({ year: "Year", total: "Total_register" });
const fdiSelect = q.select({ year: "Year", proj: "Projects", jobs: "New_jobs" });
const fdidSelect = q.select({ type: "Type", name: "Name", year: "Year", proj: "Projects", jobs: "New_jobs" });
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
const SHARE_TOPIC = "Business";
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

function ChartCard({ title, big, sub, series, fmtTick, fmtTip, source, url, note, height, zero, accent, fit, sid, hl }: { hl?: string; fit?: boolean; accent?: string; title: string; big?: string; sub?: string; series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; source: string; url?: string; note?: string; height?: number; zero?: boolean; sid?: string }) {
  const spec = (): ShareSpec => {
    const xs = Array.from(new Map(series.flatMap((s) => s.pts).map((p) => [p.x, p.label] as [number, string])).entries()).sort((a, b) => a[0] - b[0]);
    const idx = new Map(xs.map((e, i) => [e[0], i] as [number, number]));
    const main = series.find((s) => (s.tone ?? "primary") === "primary" && s.pts.length > 1) || series.find((s) => s.pts.length > 1);
    let headline: string | undefined;
    if (main) {
      const a = main.pts.find((p) => p.v !== 0) || main.pts[0], b = main.pts[main.pts.length - 1];
      headline = (hl || (series.length === 1 ? title : main.name)) + ": " + fmtTip(b.v) + " in " + b.label + (b.v === a.v ? ", the same as " : b.v > a.v ? ", up from " : ", down from ") + fmtTip(a.v) + " in " + a.label;
    }
    return {
      id: sid as string,
      title,
      headline,
      topic: "Business",
      date: xs.length ? xs[xs.length - 1][1] : undefined,
      subtitle: big ? big + (sub ? ", " + sub : "") : undefined,
      xLabels: xs.map((e) => e[1]),
      yFmt: fmtTick,
      lines: series.map((s) => {
        const t = s.tone ?? "primary";
        const last = s.pts[s.pts.length - 1];
        return { pts: s.pts.map((p) => ({ x: idx.get(p.x) as number, y: p.v })), color: s.color || (t === "primary" ? GREEN : t === "dark" ? "var(--c-ink)" : "var(--c-comp)"), dashed: !!s.dash || t === "muted", label: s.name + (last ? ": " + fmtTip(last.v) : "") };
      }),
      foot: "Source: " + source + (note ? " · " + note : ""),
    };
  };
  return (
    <div data-share-id={sid} className={(fit ? "flex flex-col" : "flex h-full flex-col") + " min-w-0 rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm"} style={accent ? { borderTop: "4px solid " + accent } : undefined}>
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
      {series.length > 1 ? <Legend series={series} /> : null}
      <BrandStrip pad="p5s" compact><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
        <span className="max-w-full">{url ? <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{source}</a> : source}</span>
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

function Panel({ title, children, foot, fit, share, sid }: { title: string; children: React.ReactNode; foot?: React.ReactNode; fit?: boolean; share?: () => ShareSpec; sid?: string }) {
  return (
    <div data-share-id={sid} className={(fit ? "flex flex-col" : "flex h-full flex-col") + " min-w-0 rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm"}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        {share ? <div className={SHARE_WRAP}><ShareMenu spec={share} /></div> : null}
      </div>
      <div className="mt-3 flex-1 space-y-2.5">{children}</div>
      <BrandStrip pad="p5s" compact><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
        <div className="max-w-full">{foot}</div>
      </div></BrandStrip>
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

/* ---------- business page ---------- */
const C = { green: "var(--c-ink)", blue: "var(--c-ink)", red: "var(--c-ink)", yellow: "var(--c-ink)", teal: "var(--c-ink)", purple: "var(--c-ink)", orange: "var(--c-ink)", grey: "var(--c-comp)" };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pctF = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + nf(1, 1).format(Math.abs(v)) + "%";
const cnt = (v: number) => (v >= 1e6 ? nf(2, 2).format(v / 1e6) + "m" : nf(0, 0).format(v));
const cntShort = (v: number) => (v >= 1e6 ? nf(1, 1).format(v / 1e6) + "m" : v >= 1e3 ? nf(0, 0).format(v / 1e3) + "k" : nf(0, 0).format(v));
const jobsK = (v: number) => (v >= 1000 ? nf(2, 2).format(v / 1000) + "m" : nf(0, 0).format(v) + "k");
const gbpM = (v: number) => (v >= 1e6 ? "£" + nf(2, 2).format(v / 1e6) + "tn" : v >= 1e5 ? "£" + nf(0, 0).format(v / 1e3) + "bn" : v >= 1e3 ? "£" + nf(1, 1).format(v / 1e3) + "bn" : "£" + nf(0, 0).format(v) + "m");

const IND_SHORT: Record<string, string> = {
  "G": "Wholesale, retail and vehicle repair", "B, D and E": "Mining, energy, water and waste", "C": "Manufacturing",
  "M": "Professional, scientific and technical", "J": "Information and communication", "F": "Construction",
  "N": "Administrative and support services", "H": "Transport and storage", "I": "Accommodation and food",
  "Q": "Health and social work", "R": "Arts, entertainment and recreation", "L": "Real estate", "A": "Agriculture, forestry and fishing",
  "S": "Other services", "P": "Education", "K": "Financial and insurance",
};
const SEC_SHORT: Record<string, string> = {
  A: "Agriculture, forestry and fishing", B: "Mining and quarrying", C: "Manufacturing", D: "Electricity, gas and air conditioning", E: "Water, sewerage and waste",
  F: "Construction", G: "Wholesale, retail and vehicle repair", H: "Transport and storage", I: "Accommodation and food", J: "Information and communication",
  K: "Financial and insurance", L: "Real estate", M: "Professional, scientific and technical", N: "Administrative and support services",
  O: "Public administration and defence", P: "Education", Q: "Health and social work", R: "Arts, entertainment and recreation", S: "Other services", T: "Households as employers", U: "Extraterritorial organisations",
};
const IND_COLOR: Record<string, string> = {
  "G": "var(--c-ink)", "B, D and E": "var(--c-ink)", "C": "var(--c-ink)", "M": "var(--c-ink)", "J": "var(--c-ink)", "F": "var(--c-ink)", "N": "var(--c-ink)", "H": "var(--c-ink)",
  "I": "var(--c-ink)", "Q": "var(--c-ink)", "R": "var(--c-ink)", "L": "var(--c-ink)", "A": "var(--c-ink)", "S": "var(--c-ink)", "P": "var(--c-ink)", "K": "var(--c-ink)",
};
const secColor = (sec: string) => IND_COLOR[sec] || (sec === "B" || sec === "D" || sec === "E" ? IND_COLOR["B, D and E"] : C.grey);

function BizCard({ accent, label, big, change, vs, note, period, source, url, sid, lead }: { accent: string; label: string; big: string; change: number | null; vs: string; note?: string; period: string; source: string; url?: string; sid?: string; lead?: boolean }) {
  const spec = (): ShareSpec => {
    const per = /^\d{4}-(0[1-9]|1[0-2])$/.test(period) ? MON[parseInt(period.slice(5), 10) - 1] + " " + period.slice(0, 4) : period;
    const pc = change !== null ? nf(1, 1).format(Math.abs(change)) + "%" : "";
    return {
      id: sid as string,
      title: label,
      headline: (({ "People working in them": "People working in UK businesses", "Combined turnover": "Combined turnover of UK businesses" } as Record<string, string>)[label] || label) + ": " + big + (change === null ? "" : Math.abs(change) < 0.05 ? ", unchanged " + vs : ", " + (change > 0 ? "up " : "down ") + pc + " " + vs),
      topic: "Business",
      date: per || undefined,
      change: change !== null ? (change > 0 ? "▲ " : change < 0 ? "▼ " : "• ") + pc + " " + vs : undefined,
      figure: big,
      figureNote: note ? note + "." : undefined,
      foot: "Source: " + source + (per ? " · " + per : ""),
    };
  };
  return (
    <div data-share-id={sid} className={"flex h-full min-w-0 flex-col justify-between rounded-[22px] border border-t-4 border-t-primary bg-card p-5 text-card-foreground shadow-sm" + (lead ? " c10-lead" : "")} style={{ borderTopColor: accent }}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          {sid ? <div className={SHARE_WRAP}><ShareMenu spec={spec} /></div> : null}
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
      <BrandStrip pad="p5s" compact dark={lead}><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
        <p className="order-first max-w-full">{/^\d{4}-(0[1-9]|1[0-2])$/.test(period) ? MON[parseInt(period.slice(5), 10) - 1] + " " + period.slice(0, 4) : period} · {url ? <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{source}</a> : source}</p>
      </div></BrandStrip>
    </div>
  );
}

const chg = (now: number | null, before: number | null) => (now !== null && before !== null && before > 0 ? (now / before - 1) * 100 : null);
const yStart = (s: string) => parseInt(String(s).slice(0, 4), 10);

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "The UK business landscape" });
  const subtitle = useTextSetting({ name: "subtitle", label: "Section subtitle", initialValue: "Official figures on the UK's businesses, from the Department for Business and Trade, the Insolvency Service and Companies House. Turnover is a business's sales, not its profit." });

  const kQ = useAll(useRecords({ from: ds.kpis, select: kpiSelect, count: 100 }));
  const indQ = useAll(useRecords({ from: ds.ind, select: indSelect, count: 100 }));
  const sizeQ = useAll(useRecords({ from: ds.size, select: sizeSelect, count: 100 }));
  const tsQ = useAll(useRecords({ from: ds.ts, select: tsSelect, count: 100 }));
  const insQ = useAll(useRecords({ from: ds.ins, select: insSelect, count: 100 }));
  const insIndQ = useAll(useRecords({ from: ds.insind, select: insIndSelect, count: 100 }));
  const regQ = useAll(useRecords({ from: ds.reg, select: regSelect, count: 100 }));
  const reglQ = useAll(useRecords({ from: ds.regl, select: reglSelect, count: 100 }));
  const fdiQ = useAll(useRecords({ from: ds.fdi, select: fdiSelect, count: 100 }));
  const fdidQ = useAll(useRecords({ from: ds.fdid, select: fdidSelect, count: 100 }));
  const metaQ = useAll(useRecords({ from: ds.meta, select: metaSelect, count: 100 }));
  const qs = [kQ, indQ, sizeQ, tsQ, insQ, insIndQ, regQ, reglQ, fdiQ, fdidQ, metaQ];
  const loading = !qs.every((x) => x.ready) && !qs.some((x) => x.failed);
  const failed = qs.some((x) => x.failed);

  const [metric, setMetric] = useState<"turn" | "emp" | "bus">("turn");
  const [insMetric, setInsMetric] = useState<"count" | "sum12" | "rate">("sum12");
  const [insRange, setInsRange] = useState<number>(0);
  const [insYear, setInsYear] = useState<string>("");

  const meta = useMemo(() => { const m: Record<string, string> = {}; metaQ.rows.forEach((r) => { m[str(r.key)] = str(r.value); }); return m; }, [metaQ.rows]);
  const kp = useMemo(() => { const m: Record<string, { label: string; value: number | null; prev: number | null; period: string; source: string }> = {}; kQ.rows.forEach((r) => { m[str(r.key)] = { label: str(r.label), value: toNum(r.value), prev: toNum(r.prev), period: str(r.period), source: str(r.source) }; }); return m; }, [kQ.rows]);

  const inds = useMemo(() => indQ.rows.map((r) => ({ code: str(r.code), name: str(r.name), bus: toNum(r.bus), emp: toNum(r.emp), turn: toNum(r.turn), busPct: toNum(r.busPct), empPct: toNum(r.empPct), turnPct: toNum(r.turnPct), tpw: toNum(r.tpw) })).filter((r) => r.code), [indQ.rows]);
  const sizes = useMemo(() => sizeQ.rows.map((r) => ({ order: toNum(r.order) ?? 99, size: str(r.size), busPct: toNum(r.busPct), empPct: toNum(r.empPct), turnPct: toNum(r.turnPct), bus: toNum(r.bus), emp: toNum(r.emp) })).filter((r) => r.size).sort((a, b) => a.order - b.order), [sizeQ.rows]);
  const ts = useMemo(() => tsQ.rows.map((r) => ({ year: str(r.year), all: toNum(r.all), employers: toNum(r.employers), none: toNum(r.none) })).filter((r) => r.year && r.all !== null).sort((a, b) => yStart(a.year) - yStart(b.year)), [tsQ.rows]);
  const ins = useMemo(() => {
    const rows = insQ.rows.map((r) => ({ year: toNum(r.year) ?? 0, month: toNum(r.month) ?? 0, total: toNum(r.total), nsa: toNum(r.nsa), rate: toNum(r.rate), sum12: null as number | null })).filter((r) => r.year > 0).sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));
    // Rolling 12-month total of the actual (not seasonally adjusted) monthly counts, when the 12 months are consecutive
    for (let i = 11; i < rows.length; i++) {
      const w = rows.slice(i - 11, i + 1);
      const idx = (r: { year: number; month: number }) => r.year * 12 + r.month;
      if (idx(w[11]) - idx(w[0]) === 11 && w.every((r) => r.nsa !== null)) rows[i].sum12 = w.reduce((s, r) => s + (r.nsa as number), 0);
    }
    return rows;
  }, [insQ.rows]);
  const insInd = useMemo(() => insIndQ.rows.map((r) => ({ sec: str(r.sec), name: str(r.name), year: str(r.year), n: toNum(r.n) })), [insIndQ.rows]);
  const reg = useMemo(() => regQ.rows.map((r) => ({ year: str(r.year), inc: toNum(r.inc), dis: toNum(r.dis), end: toNum(r.end), eff: toNum(r.eff) })).filter((r) => r.year).sort((a, b) => yStart(a.year) - yStart(b.year)), [regQ.rows]);
  const regl = useMemo(() => reglQ.rows.map((r) => ({ year: str(r.year).replace(/\s+/g, " "), total: toNum(r.total) })).filter((r) => r.year && r.total !== null).sort((a, b) => yStart(a.year) * 2 + (a.year.indexOf("-") > 0 ? 1 : 0) - (yStart(b.year) * 2 + (b.year.indexOf("-") > 0 ? 1 : 0))), [reglQ.rows]);
  const fdi = useMemo(() => fdiQ.rows.map((r) => ({ year: str(r.year), proj: toNum(r.proj), jobs: toNum(r.jobs) })).filter((r) => r.year).sort((a, b) => yStart(a.year) - yStart(b.year)), [fdiQ.rows]);
  const fdid = useMemo(() => fdidQ.rows.map((r) => ({ type: str(r.type), name: str(r.name), year: str(r.year), proj: toNum(r.proj), jobs: toNum(r.jobs) })), [fdidQ.rows]);

  /* ---- industries ---- */
  const indSorted = useMemo(() => {
    const key = metric;
    return inds.slice().sort((a, b) => (b[key] ?? -1) - (a[key] ?? -1));
  }, [inds, metric]);
  const indMax = Math.max(...inds.map((r) => r[metric] ?? 0), 1);
  const indText = (r: any) => (metric === "turn" ? (r.turn === null ? "Not published" : gbpM(r.turn)) : metric === "emp" ? jobsK(r.emp ?? 0) : nf(0, 0).format(r.bus ?? 0));
  const indShare = (r: any) => { const v = metric === "turn" ? r.turnPct : metric === "emp" ? r.empPct : r.busPct; return v === null || v === undefined ? undefined : "· " + nf(1, 1).format(v) + "%"; };
  const metricName = metric === "turn" ? "turnover" : metric === "emp" ? "jobs" : "businesses";

  const tpwSorted = useMemo(() => inds.filter((r) => r.tpw !== null).sort((a, b) => (b.tpw ?? 0) - (a.tpw ?? 0)), [inds]);
  const tpwMax = Math.max(...tpwSorted.map((r) => r.tpw ?? 0), 1);

  /* ---- investment ---- */
  const fdiProj: Ser[] = [{ name: "FDI projects", color: C.blue, pts: fdi.filter((r) => r.proj !== null).map((r, i) => ({ x: i, label: r.year, v: r.proj as number })) }];
  const fdiJobs: Ser[] = [{ name: "New jobs", color: C.green, pts: fdi.filter((r) => r.jobs !== null).map((r, i) => ({ x: i, label: r.year, v: r.jobs as number })) }];
  const fdiLatest = fdi.length ? fdi[fdi.length - 1] : null;
  const fdiPrev = fdi.length > 1 ? fdi[fdi.length - 2] : null;
  const fdiPeak = useMemo(() => fdi.filter((r) => r.proj !== null).sort((a, b) => (b.proj as number) - (a.proj as number))[0], [fdi]);
  const latestFdiYear = useMemo(() => fdid.map((r) => r.year).sort().pop() || "", [fdid]);
  const prevFdiYear = useMemo(() => Array.from(new Set(fdid.map((r) => r.year))).sort().slice(-2)[0] || "", [fdid]);
  const fdiList = (type: string) => {
    const now = fdid.filter((r) => r.type === type && r.year === latestFdiYear && r.proj !== null && r.name !== "World Total").sort((a, b) => (b.proj as number) - (a.proj as number));
    return now.slice(0, type === "Market" ? 10 : 12).map((r) => { const p = fdid.find((z) => z.type === type && z.name === r.name && z.year === prevFdiYear); return { name: r.name, proj: r.proj as number, jobs: r.jobs, chg: p ? chg(r.proj, p.proj) : null }; });
  };
  const markets = useMemo(() => fdiList("Market"), [fdid, latestFdiYear, prevFdiYear]);
  const sectors = useMemo(() => fdiList("Sector"), [fdid, latestFdiYear, prevFdiYear]);
  const groups = useMemo(() => fdid.filter((r) => r.type === "Group" && r.year === latestFdiYear && r.proj !== null), [fdid, latestFdiYear]);
  const sectorHidden = useMemo(() => fdid.filter((r) => r.type === "Sector" && r.year === latestFdiYear && r.proj === null).length, [fdid, latestFdiYear]);

  /* ---- entrepreneurs ---- */
  const regSeries: Ser[] = [
    { name: "New companies registered", color: C.blue, pts: reg.filter((r) => r.inc !== null).map((r, i) => ({ x: i, label: r.year, v: r.inc as number })) },
    { name: "Companies dissolved", color: "var(--c-ink)", pts: reg.filter((r) => r.dis !== null).map((r, i) => ({ x: i, label: r.year, v: r.dis as number })) },
  ];
  const regLatest = reg.length ? reg[reg.length - 1] : null;
  const regPrev = reg.length > 1 ? reg[reg.length - 2] : null;
  const regFirst = reg.length ? reg[0] : null;

  const insVisible = useMemo(() => {
    const rows = insMetric === "rate" ? ins.filter((r) => r.rate !== null) : insMetric === "sum12" ? ins.filter((r) => r.sum12 !== null) : ins.filter((r) => r.total !== null);
    return insRange > 0 ? rows.slice(-insRange) : rows;
  }, [ins, insMetric, insRange]);
  const insSeries: Ser[] = [{ name: insMetric === "rate" ? "Rate per 10,000 companies" : insMetric === "sum12" ? "Insolvencies in the previous 12 months" : "Insolvencies per month", color: C.red, pts: insVisible.map((r, i) => ({ x: i, label: MON[Math.max(0, r.month - 1)] + " " + r.year, v: (insMetric === "rate" ? r.rate : insMetric === "sum12" ? r.sum12 : r.total) as number })) }];
  const insLatest = ins.length ? ins[ins.length - 1] : null;
  const insYearBefore = insLatest ? ins.find((r) => r.year === insLatest.year - 1 && r.month === insLatest.month) ?? null : null;
  const ins12Chg = insLatest && insLatest.sum12 !== null && insYearBefore && insYearBefore.sum12 ? ((insLatest.sum12 - insYearBefore.sum12) / insYearBefore.sum12) * 100 : null;
  const insYears = useMemo(() => Array.from(new Set(insInd.map((r) => r.year))).sort(), [insInd]);
  const insYearSel = insYear || insYears[insYears.length - 1] || "";
  const insByInd = useMemo(() => insInd.filter((r) => r.year === insYearSel && r.sec !== "Total" && r.n !== null).sort((a, b) => (b.n as number) - (a.n as number)), [insInd, insYearSel]);
  const insTotal = useMemo(() => insInd.find((r) => r.year === insYearSel && r.sec === "Total"), [insInd, insYearSel]);
  const insIndMax = Math.max(...insByInd.map((r) => r.n ?? 0), 1);

  /* ---- how it has changed ---- */
  const tsSeries: Ser[] = [
    { name: "With employees", color: C.blue, pts: ts.map((r, i) => ({ x: i, label: r.year, v: r.employers ?? 0 })) },
    { name: "No employees (sole traders, partnerships, one-person companies)", color: "var(--c-ink)", pts: ts.map((r, i) => ({ x: i, label: r.year, v: r.none ?? 0 })) },
  ];
  const tsFirst = ts[0], tsLast = ts[ts.length - 1];
  const longSeries: Ser[] = [{ name: "Companies on the register", color: C.purple, pts: regl.map((r, i) => ({ x: i, label: r.year.replace(/ - /, "-"), v: r.total as number })) }];

  // headline: "" for none, a function of the largest row, or a fixed sentence; default names the largest row
  type BRow = { label: string; v: number; text: string };
  const barSpec = (id: string, t: string, sub: string | undefined, rows: BRow[], foot: string, more?: string, headline?: string | ((top: BRow) => string), date?: string) => (): ShareSpec => {
    const top = rows.length ? rows.reduce((a, r) => (r.v > a.v ? r : a)) : null;
    const hd = headline === "" || !top || rows.length < 2 ? undefined : typeof headline === "function" ? headline(top) : headline || top.label + " is the largest, at " + top.text;
    return shareFitBars({
      id,
      title: t,
      headline: hd,
      topic: "Business",
      date,
      subtitle: sub || undefined,
      bars: rows.map((r) => ({ label: r.label, value: r.v, text: r.text })),
      foot: "Source: " + foot + (date ? " · " + date : ""),
    });
  };
  const sizeSpec = (): ShareSpec => {
    if (sizes.length > 5) return barSpec("firm-size", "UK big and small firms: share of businesses, jobs and turnover", "Figures are shares of businesses · jobs · turnover. Bars show the share of jobs", sizes.map((s) => ({ label: s.size, v: s.empPct ?? 0, text: nf(1, 1).format(s.busPct ?? 0) + "% · " + nf(1, 1).format(s.empPct ?? 0) + "% · " + nf(1, 1).format(s.turnPct ?? 0) + "%" })), "DBT Business Population Estimates", undefined, "", bpePeriod)();
    const p = (v: number | null) => (v === null ? "–" : nf(1, 1).format(v) + "%");
    return {
      id: "firm-size",
      title: "UK big and small firms: share of businesses, jobs and turnover",
      topic: "Business",
      date: bpePeriod,
      table: { head: ["Firm size", "Businesses", "Jobs", "Turnover"], rows: sizes.map((s) => [s.size, p(s.busPct), p(s.empPct), p(s.turnPct)]) },
      foot: "Source: DBT Business Population Estimates · " + bpePeriod + " · private sector",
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

  if (failed) return <p className="py-10 text-center text-sm text-muted-foreground">Business data is unavailable right now. Please try again shortly.</p>;
  if (loading) return <div className="space-y-4"><Skeleton className="h-10 w-72" /><div className="grid grid-cols-6 gap-4">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-36" />)}</div><Skeleton className="h-96 w-full" /></div>;

  const k = (key: string) => kp[key];
  const bpePeriod = meta["bpe_period"] || "Start of 2025";
  const src = (key: string, label: string) => (meta[key + "_page"] ? <a href={meta[key + "_page"]} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{label}</a> : <span>{label}</span>);
  const pub = (key: string) => (meta[key + "_published"] ? " (published " + meta[key + "_published"] + ")" : "");

  return (
    <div ref={rootRef} className="container py-8 md:py-10">
      <style>{C10_CSS}</style>
    <div className="content space-y-12">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {k("businesses") ? <BizCard lead sid="uk-businesses" accent={C.blue} label="UK businesses" big={cnt(k("businesses").value ?? 0)} change={chg(k("businesses").value, k("businesses").prev)} vs={"vs " + bpePeriod.toLowerCase().replace(/(\d{4})/, (y) => String(parseInt(y, 10) - 1))} period={bpePeriod} source="DBT estimates" url={meta["bpe_page"]} /> : null}
        {k("employment_k") ? <BizCard sid="people-working" accent={C.green} label="People working in them" big={jobsK(k("employment_k").value ?? 0)} change={null} vs="" note="Employees plus working owners" period={bpePeriod} source="DBT estimates" url={meta["bpe_page"]} /> : null}
        {k("turnover_m") ? <BizCard sid="combined-turnover" accent={C.purple} label="Combined turnover" big={gbpM(k("turnover_m").value ?? 0)} change={null} vs="" note="Excludes finance and insurance" period={bpePeriod} source="DBT estimates" url={meta["bpe_page"]} /> : null}
        {k("insolvencies_month") ? <BizCard sid="insolvencies-month" accent={C.red} label="Company insolvencies" big={nf(0, 0).format(k("insolvencies_month").value ?? 0)} change={chg(k("insolvencies_month").value, k("insolvencies_month").prev)} vs="vs a year earlier" note="In the latest month, seasonally adjusted" period={k("insolvencies_month").period} source="Insolvency Service" url={meta["ins_series_page"]} /> : null}
        {k("incorporations") ? <BizCard sid="new-companies" accent={C.teal} label="New UK companies" big={nf(0, 0).format(k("incorporations").value ?? 0)} change={chg(k("incorporations").value, k("incorporations").prev)} vs="on previous year" note="Registered at Companies House" period={k("incorporations").period} source="Companies House" url={meta["register_page"]} /> : null}
        {k("fdi_projects") ? <BizCard sid="fdi-projects-kpi" accent={C.orange} label="Foreign investment projects in the UK" big={nf(0, 0).format(k("fdi_projects").value ?? 0)} change={chg(k("fdi_projects").value, k("fdi_projects").prev)} vs="on previous year" note="Counted by DBT, not their value" period={k("fdi_projects").period} source="DBT" url={meta["fdi_page"]} /> : null}
      </div>

      <Section title="Which industries dominate?" intro="Private sector businesses by industry section. Choose what to rank them by.">
        <div className="flex flex-wrap gap-2">
          <Pill on={metric === "turn"} onClick={() => setMetric("turn")}>Turnover</Pill>
          <Pill on={metric === "emp"} onClick={() => setMetric("emp")}>Jobs</Pill>
          <Pill on={metric === "bus"} onClick={() => setMetric("bus")}>Number of businesses</Pill>
        </div>
        <Panel fit title={"Industries ranked by " + metricName + " · " + bpePeriod.toLowerCase()} sid="industries" share={barSpec("industries", "UK industries ranked by " + metricName, bpePeriod + ". Private sector businesses", indSorted.map((r) => ({ label: IND_SHORT[r.code] || r.name, v: r[metric] ?? 0, text: indText(r) })), "DBT Business Population Estimates", undefined, (m) => m.label + " has the most " + metricName + ", at " + m.text, bpePeriod)} foot={<span>{src("bpe", "DBT Business Population Estimates")}{pub("bpe")}. Figures are estimates for the whole UK private sector. Turnover is not published for finance and insurance, so that industry has no turnover bar. Public sector bodies are not included.</span>}>
          <div className="grid gap-x-10 gap-y-3 md:grid-cols-2">
            {indSorted.map((r) => (
              <HBar key={r.code} color={IND_COLOR[r.code] || C.grey} label={<span title={r.name}>{IND_SHORT[r.code] || r.name}</span>} value={r[metric] ?? 0} max={indMax} text={indText(r)} sub={indShare(r)} />
            ))}
          </div>
        </Panel>
      </Section>

      <Section title="Who brings in the most money?" intro="Turnover is the money a business takes in from sales, before costs. It is not profit, and it is not the same as pay.">
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="UK turnover for each person working, by industry (£ thousand)" sid="turnover-per-worker" share={barSpec("turnover-per-worker", "UK turnover for each person working, by industry", bpePeriod + ". Turnover is sales, not profit", tpwSorted.map((r) => ({ label: IND_SHORT[r.code] || r.name, v: r.tpw ?? 0, text: "£" + nf(0, 0).format(r.tpw ?? 0) + "k" })), "DBT Business Population Estimates", undefined, (m) => m.label + " has the highest turnover per person, at " + m.text, bpePeriod)} foot={<span>Turnover divided by people working in the industry (employees plus working owners). Industries that buy and resell goods, such as wholesale and retail, show high figures because turnover counts the full sale price. {src("bpe", "DBT Business Population Estimates")}.</span>}>
            {tpwSorted.map((r) => (
              <HBar key={r.code} small color={IND_COLOR[r.code] || C.grey} label={IND_SHORT[r.code] || r.name} value={r.tpw ?? 0} max={tpwMax} text={"£" + nf(0, 0).format(r.tpw ?? 0) + "k"} />
            ))}
          </Panel>
          <Panel title="UK big and small firms: share of businesses, jobs and turnover" sid="firm-size" share={sizeSpec} foot={<span>Share of all private sector businesses, people working and turnover. Large firms are those with 250 or more employees. {src("bpe", "DBT Business Population Estimates")}.</span>}>
            <div className="space-y-4">
              {sizes.map((s, i) => {
                const col = "var(--c-ink)";
                return (
                  <div key={s.size}>
                    <p className="text-sm font-semibold" style={{ color: col }}>{s.size}</p>
                    <div className="mt-1 space-y-1.5">
                      <HBar small color={col} label="Share of businesses" value={s.busPct ?? 0} max={100} text={nf(1, 1).format(s.busPct ?? 0) + "%"} />
                      <HBar small color={col} label="Share of jobs" value={s.empPct ?? 0} max={100} text={nf(1, 1).format(s.empPct ?? 0) + "%"} />
                      <HBar small color={col} label="Share of turnover" value={s.turnPct ?? 0} max={100} text={nf(1, 1).format(s.turnPct ?? 0) + "%"} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      </Section>

      <Section title="Is the UK a good place to invest?" intro="One measure of foreign appetite for the UK is how many foreign direct investment (FDI) projects the Department for Business and Trade records each year. A project can be a new site, an expansion or a takeover, and the count says nothing about how much money is involved.">
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard sid="fdi-projects" hl="Foreign investment projects in the UK" accent={C.blue} title="Foreign investment projects in the UK each year" big={fdiLatest && fdiLatest.proj !== null ? nf(0, 0).format(fdiLatest.proj) : undefined} sub={fdiLatest ? fdiLatest.year : undefined} note={fdiPeak && fdiLatest && fdiPrev ? (((fdiLatest.proj ?? 0) < (fdiPrev.proj ?? 0)) ? "Down from " : ((fdiLatest.proj ?? 0) > (fdiPrev.proj ?? 0)) ? "Up from " : "Unchanged from ") + nf(0, 0).format(fdiPrev.proj ?? 0) + " the year before. The highest in this series was " + nf(0, 0).format(fdiPeak.proj as number) + " in " + fdiPeak.year + "." : undefined} series={fdiProj} fmtTick={(v) => nf(0, 0).format(v)} fmtTip={(v) => nf(0, 0).format(v) + " projects"} zero source={"DBT Inward Investment Results" + pub("fdi")} url={meta["fdi_page"]} />
          <ChartCard sid="fdi-jobs" accent={C.green} title="UK jobs from foreign investment projects" big={fdiLatest && fdiLatest.jobs !== null ? nf(0, 0).format(fdiLatest.jobs) : undefined} sub={fdiLatest ? fdiLatest.year : undefined} note="New jobs recorded by DBT for the projects. The number of jobs and the number of projects do not always move together." series={fdiJobs} fmtTick={(v) => cntShort(v)} fmtTip={(v) => nf(0, 0).format(v) + " new jobs"} zero source={"DBT Inward Investment Results" + pub("fdi")} url={meta["fdi_page"]} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={"Where the investment comes from · " + latestFdiYear + " projects"} sid="fdi-by-country" share={barSpec("fdi-by-country", "Foreign investment projects in the UK by investor country, " + latestFdiYear, "Number of projects, with the change on " + prevFdiYear, markets.map((r) => ({ label: r.name, v: r.proj, text: nf(0, 0).format(r.proj) + (r.chg !== null ? " (" + pctF(r.chg) + ")" : "") })), "DBT Inward Investment Results", undefined, (m) => m.label + " is the largest source, with " + m.text.replace(/ \(.*$/, "") + " projects", latestFdiYear)} foot={<span>Number of projects by the investor's country, with the change on {prevFdiYear}. {groups.map((g) => g.name + " " + nf(0, 0).format(g.proj ?? 0)).filter((t) => !/World/.test(t)).join(", ")}. {src("fdi", "DBT Inward Investment Results")}.</span>}>
            {markets.map((r) => <HBar key={r.name} small color={C.blue} label={r.name} value={r.proj} max={markets[0] ? markets[0].proj : 1} text={nf(0, 0).format(r.proj)} sub={r.chg !== null ? "· " + pctF(r.chg) : undefined} />)}
          </Panel>
          <Panel title={"Which sectors · " + latestFdiYear + " projects"} sid="fdi-by-sector" share={barSpec("fdi-by-sector", "Foreign investment projects in the UK by sector, " + latestFdiYear, "Number of projects, with the change on " + prevFdiYear, sectors.map((r) => ({ label: r.name, v: r.proj, text: nf(0, 0).format(r.proj) + (r.chg !== null ? " (" + pctF(r.chg) + ")" : "") })), "DBT Inward Investment Results", undefined, (m) => m.label + " has the most projects, at " + m.text.replace(/ \(.*$/, ""), latestFdiYear)} foot={<span>Number of projects by sector, with the change on {prevFdiYear}. {sectorHidden ? sectorHidden + " sector" + (sectorHidden > 1 ? "s are" : " is") + " left out because DBT withholds figures that could identify a company. " : ""}{src("fdi", "DBT Inward Investment Results")}.</span>}>
            {sectors.map((r) => <HBar key={r.name} small color={C.green} label={r.name} value={r.proj} max={sectors[0] ? sectors[0].proj : 1} text={nf(0, 0).format(r.proj)} sub={r.chg !== null ? "· " + pctF(r.chg) : undefined} />)}
          </Panel>
        </div>
      </Section>

      <Section title="What is it like for entrepreneurs?" intro="How many companies start, how many close, and how many fail in a way that involves creditors.">
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard sid="companies-started-closed" accent={C.blue} title="UK companies started and closed each year" big={regLatest && regLatest.inc !== null ? nf(0, 0).format(regLatest.inc) : undefined} sub={regLatest ? "new companies in " + regLatest.year : undefined} note={regLatest && regLatest.inc !== null && regLatest.dis !== null ? nf(0, 0).format(regLatest.dis) + " were dissolved, so the register grew by " + nf(0, 0).format(regLatest.inc - regLatest.dis) + " before restorations." + (regLatest.end !== null && regPrev && regPrev.end ? " The register now holds " + cnt(regLatest.end) + " companies, " + pctF(((regLatest.end / regPrev.end) - 1) * 100) + " on the year." : "") : undefined} series={regSeries} fmtTick={(v) => cntShort(v)} fmtTip={(v) => nf(0, 0).format(v)} zero source={"Companies House register activities" + pub("register")} url={meta["register_page"]} />
          <ChartCard sid="insolvencies-trend" hl={insMetric === "rate" ? "Insolvencies per 10,000 companies" : insMetric === "sum12" ? "Company insolvencies over 12 months, England and Wales" : "Company insolvencies, England and Wales"} accent={C.red} title="Company insolvencies (England and Wales)" big={insLatest ? (insMetric === "rate" ? nf(1, 1).format(insLatest.rate ?? 0) : insMetric === "sum12" ? nf(0, 0).format(insLatest.sum12 ?? 0) : nf(0, 0).format(insLatest.total ?? 0)) : undefined} sub={insLatest ? (insMetric === "rate" ? "per 10,000 companies, 12 months to " : insMetric === "sum12" ? "in the 12 months to " : "in ") + MON[Math.max(0, insLatest.month - 1)] + " " + insLatest.year : undefined} note={insMetric === "rate" ? "Rolling 12-month rate, shown for the months the Insolvency Service publishes it." : insMetric === "sum12" ? "Each point adds up the 12 months to that date (actual monthly counts, not seasonally adjusted), which smooths out the monthly swings." + (ins12Chg !== null ? " " + (ins12Chg < 0 ? "Down " : "Up ") + nf(1, 1).format(Math.abs(ins12Chg)) + "% on the 12 months before." : "") : "Seasonally adjusted monthly count of all company insolvency types."} series={insSeries} fmtTick={(v) => nf(0, 0).format(v)} fmtTip={(v) => nf(insMetric === "rate" ? 1 : 0, insMetric === "rate" ? 1 : 0).format(v)} zero source={"Insolvency Service" + pub("ins_series")} url={meta["ins_series_page"]} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Insolvency chart:</span>
          <Pill on={insMetric === "sum12"} onClick={() => setInsMetric("sum12")}>Last 12 months</Pill>
          <Pill on={insMetric === "count"} onClick={() => setInsMetric("count")}>Monthly count</Pill>
          <Pill on={insMetric === "rate"} onClick={() => setInsMetric("rate")}>Rate per 10,000 companies</Pill>
          <span className="mx-1 text-muted-foreground">|</span>
          <Pill on={insRange === 0} onClick={() => setInsRange(0)}>All years</Pill>
          <Pill on={insRange === 120} onClick={() => setInsRange(120)}>Last 10 years</Pill>
          <Pill on={insRange === 60} onClick={() => setInsRange(60)}>Last 5 years</Pill>
        </div>
        <Panel fit title={"Insolvencies by industry · " + insYearSel + (insTotal && insTotal.n !== null ? " · " + nf(0, 0).format(insTotal.n) + " in total" : "")} sid="insolvencies-by-industry" share={barSpec("insolvencies-by-industry", "Company insolvencies by industry, " + insYearSel, "England and Wales" + (insTotal && insTotal.n !== null ? ". " + nf(0, 0).format(insTotal.n) + " in total" : ""), insByInd.map((r) => ({ label: SEC_SHORT[r.sec] || r.name, v: r.n ?? 0, text: nf(0, 0).format(r.n ?? 0) })), "Insolvency Service industry tables", undefined, (m) => m.label + " has the most company insolvencies, at " + m.text, insYearSel)} foot={<span>Number of company insolvencies by the industry the company worked in, England and Wales, not seasonally adjusted. These are counts, so industries with more companies show more insolvencies. {src("ins_industry", "Insolvency Service industry tables")}{pub("ins_industry")}.</span>}>
          <div className="mb-2 flex flex-wrap gap-2">
            {insYears.slice(-5).map((y) => <Pill key={y} on={y === insYearSel} onClick={() => setInsYear(y)}>{y}</Pill>)}
          </div>
          <div className="grid gap-x-10 gap-y-2.5 md:grid-cols-2">
            {insByInd.map((r) => <HBar key={r.sec} small color={secColor(r.sec)} label={SEC_SHORT[r.sec] || r.name} value={r.n ?? 0} max={insIndMax} text={nf(0, 0).format(r.n ?? 0)} />)}
          </div>
        </Panel>
      </Section>

      <Section title="How has doing business in the UK changed?" intro="The same official series, looked at over longer periods.">
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard sid="businesses-trend" hl="UK businesses with employees" accent={C.teal} title="Number of UK private sector businesses" big={tsLast ? cnt(tsLast.all ?? 0) : undefined} sub={tsLast ? "start of " + tsLast.year : undefined} note={tsFirst && tsLast ? (((tsLast.all as number) >= (tsFirst.all as number)) ? "Up " : "Down ") + nf(1, 1).format(Math.abs(((tsLast.all as number) / (tsFirst.all as number) - 1) * 100)) + "% since " + tsFirst.year + ". Businesses with no employees made up " + nf(1, 1).format(((tsLast.none ?? 0) / (tsLast.all as number)) * 100) + "% of the total in " + tsLast.year + " and " + nf(1, 1).format(((tsFirst.none ?? 0) / (tsFirst.all as number)) * 100) + "% in " + tsFirst.year + "." : undefined} series={tsSeries} fmtTick={(v) => cntShort(v)} fmtTip={(v) => nf(0, 0).format(v)} zero source={"DBT Business Population Estimates" + pub("bpe")} url={meta["bpe_page"]} />
          <ChartCard sid="register-since-1939" hl="UK companies on the register" accent={C.purple} title="UK companies on the register since 1939" big={regl.length ? cnt(regl[regl.length - 1].total as number) : undefined} sub={regl.length ? "in " + regl[regl.length - 1].year.replace(/ - /, "-") : undefined} note="Great Britain until 2008-09, then the whole UK once the Northern Ireland register merged in (October 2009). Companies House counts every company on the register, including dormant ones and those being struck off, so it is larger than the number of trading businesses." series={longSeries} fmtTick={(v) => cntShort(v)} fmtTip={(v) => nf(0, 0).format(v)} zero source={"Companies House register activities" + pub("register")} url={meta["register_page"]} />
        </div>
        <Panel fit title="Then and now" foot={<span>Each line is taken straight from the source tables named above; no figures are adjusted.</span>}>
          <div className="grid gap-x-10 gap-y-2 text-sm md:grid-cols-2">
            {tsFirst && tsLast ? <p>Private sector businesses: <b>{cnt(tsFirst.all ?? 0)}</b> in {tsFirst.year}, <b>{cnt(tsLast.all ?? 0)}</b> in {tsLast.year}.</p> : null}
            {tsFirst && tsLast ? <p>Businesses with employees: <b>{cnt(tsFirst.employers ?? 0)}</b> in {tsFirst.year}, <b>{cnt(tsLast.employers ?? 0)}</b> in {tsLast.year}.</p> : null}
            {regFirst && regLatest ? <p>New companies a year: <b>{nf(0, 0).format(regFirst.inc ?? 0)}</b> in {regFirst.year}, <b>{nf(0, 0).format(regLatest.inc ?? 0)}</b> in {regLatest.year}.</p> : null}
            {regFirst && regLatest ? <p>Companies dissolved a year: <b>{nf(0, 0).format(regFirst.dis ?? 0)}</b> in {regFirst.year}, <b>{nf(0, 0).format(regLatest.dis ?? 0)}</b> in {regLatest.year}.</p> : null}
            {fdi.length > 1 && fdiLatest && fdiPeak ? <p>Foreign investment projects: <b>{nf(0, 0).format(fdi[0].proj ?? 0)}</b> in {fdi[0].year}, a high of <b>{nf(0, 0).format(fdiPeak.proj as number)}</b> in {fdiPeak.year}, <b>{nf(0, 0).format(fdiLatest.proj ?? 0)}</b> in {fdiLatest.year}.</p> : null}
            {ins.length ? <p>Monthly company insolvencies (seasonally adjusted): <b>{nf(0, 0).format(ins[0].total ?? 0)}</b> in {MON[Math.max(0, ins[0].month - 1)]} {ins[0].year}, <b>{nf(0, 0).format(ins[ins.length - 1].total ?? 0)}</b> in {MON[Math.max(0, ins[ins.length - 1].month - 1)]} {ins[ins.length - 1].year}.</p> : null}
          </div>
        </Panel>
      </Section>

      <div className="flex flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm md:p-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">What these terms mean</p>
          <Brand />
        </div>
        <ExpandInfo q="What counts as a business here?">
          Every private sector business in the UK, including the self-employed with no staff, partnerships and companies. Most UK businesses are one-person firms with no employees, which is why the count is much larger than the number of companies.
        </ExpandInfo>
        <ExpandInfo q="What is turnover?">
          The money a business takes in from sales before paying any costs. A business can have a large turnover and still make a loss, so turnover is a measure of size, not of profit.
        </ExpandInfo>
        <ExpandInfo q="What is a company insolvency?">
          When a company cannot pay its debts and enters a formal process such as liquidation or administration, usually run by an insolvency practitioner on behalf of the people it owes. A company that closes with its debts paid is dissolved, not made insolvent.
        </ExpandInfo>
        <ExpandInfo q="What is foreign direct investment (FDI)?">
          Money from an overseas company to set up, expand or buy a business in the UK, such as a new factory or office. The Department for Business and Trade counts the projects it records and the jobs they expect to create.
        </ExpandInfo>
        <ExpandInfo q="Small, medium or large?">
          Businesses are grouped by how many people they employ: small firms have fewer than 50, medium firms 50 to 249, and large firms 250 or more.
        </ExpandInfo>
        <p className="pt-3 text-sm text-muted-foreground">
          See the wider economy on <a href="/tax-fiscal-spending-key-economic-indicators-page" className={LINK}>Key Economic Indicators</a>, the taxes businesses pay on the <a href="/tax-page" className={LINK}>Tax page</a>, and jobs and pay on <a href="/labour-welfare-unemployment-living-standards" className={LINK}>Jobs, Pay and Prices</a>.
        </p>
        <BrandStrip pad="p5" />
      </div>

      <Panel fit title="Sources and how to read them">
        <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
          <li>{src("bpe", "Business Population Estimates")}, Department for Business and Trade{pub("bpe")}. Estimates for the UK private sector at the start of {bpePeriod.replace("Start of ", "")}; business counts are rounded. Turnover is not available for finance and insurance, so the UK total leaves it out.</li>
          <li>{src("ins_series", "Company Insolvency Statistics")}, The Insolvency Service{pub("ins_series")}. England and Wales only. Data to {meta["insolvency_latest"] || "the latest month"}. Industry figures come from the {src("ins_industry", "industry tables")}.</li>
          <li>{src("register", "Companies register activities")}, Companies House{pub("register")}. UK figures for each April to March year. The long-run series covers Great Britain until 2008-09 and the UK from 2009-10, and uses calendar years up to 1986 and April to March years after.</li>
          <li>{src("fdi", "Inward investment results")}, Department for Business and Trade{pub("fdi")}.</li>
        </ul>
        <p className="mt-3 text-[11px] text-muted-foreground">Checked {meta["checked"] || ""}. The tables refresh weekly and update when each publisher releases a new edition.</p>
      </Panel>
    </div>
    </div>
  );
}
