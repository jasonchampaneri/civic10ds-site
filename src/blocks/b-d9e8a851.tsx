import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowDown, ArrowUp, ChevronDown, Minus, Share2, Link2, Image as ImageIcon } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

const ds = datasource.define({ totals: "totals", benefits: "benefits", meta: "meta" });

const totalsSelect = q.select({
  year: "Financial Year",
  status: "Status",
  dwp: "DWP Social Security (£bn)",
  child: "Child Benefit (£bn)",
  credits: "Tax Credits (£bn)",
  ni: "Northern Ireland (£bn)",
  total: "Total Welfare (£bn)",
  real: "Total in 2026/27 Prices (£bn)",
  perHh: "Per Household (£, real)",
  gdp: "Share of GDP (%)",
  tme: "Share of Public Spending (%)",
  key: "Sort Key",
});
const benefitSelect = q.select({
  benefit: "Benefit",
  group: "Group",
  year: "Financial Year",
  status: "Status",
  spend: "Spend (£m)",
  real: "Spend in 2026/27 Prices (£m)",
  cases: "Caseload (thousands)",
  key: "Sort Key",
});
const metaSelect = q.select({ key: "Key", value: "Value" });

const nf = (min: number, max: number) =>
  new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}

const money = (m: number) => (Math.abs(m) >= 1000 ? "£" + nf(1, 1).format(m / 1000) + "bn" : "£" + nf(0, 0).format(m) + "m");
const people = (k: number) => (k >= 1000 ? nf(2, 2).format(k / 1000) + "m" : nf(0, 0).format(k) + "k");

const GROUP_COLOURS: Record<string, string> = {
  Pensioners: "var(--c-ink)",
  "Disability, health and carers": "var(--c-ink)",
  "Low income and out of work": "var(--c-s2)",
  "Families and children": "var(--c-comp)",
};
const groupColour = (g: string) => GROUP_COLOURS[g] ?? "var(--c-comp)";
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
  labelW?: number; // bars: widest label column in px (default 430)
  yAuto?: boolean; // lines: fit the y axis to the data instead of starting at zero
  foot: string; // "Source: X · detail" (used when source/status are not given)
  source?: string;
  status?: string; // e.g. "Official statistics · as at 28 Oct 2026 · provisional"
};
const SHARE_TOPIC = "Welfare and benefits";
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

const SITE_PATH = "civic10ds.co.uk/welfare-benefits";
const DWP_URL = "https://www.gov.uk/government/collections/benefit-expenditure-tables";
const LINK = "font-medium text-foreground underline underline-offset-2";
function Brand({ short }: { short?: boolean }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground" aria-label={"Civic 10DS, " + SITE_PATH}>
      <span className="inline-grid h-4 w-4 place-items-center rounded-[4px] text-[8px] font-bold leading-none text-white" style={{ backgroundColor: "var(--c-ink)" }} aria-hidden="true">10</span>
      {short ? <span aria-hidden="true">civic10ds.co.uk</span> : (<><span className="hidden sm:inline" aria-hidden="true">{SITE_PATH}</span><span className="sm:hidden" aria-hidden="true">civic10ds.co.uk</span></>)}
    </span>
  );
}
function CardHead({ title, short, share }: { title: string; short?: boolean; share?: () => ShareSpec }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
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
const TBL_CSS = "@media (max-width: 767px){.wel-tbl th,.wel-tbl td{padding-left:6px !important;padding-right:6px !important;font-size:13px}.wel-tbl th{font-size:10px}.wel-tbl td:first-child,.wel-tbl th:first-child{padding-left:0 !important}}";

const INFO: Record<string, string> = {
  "State Pension": "A regular payment for people who have reached State Pension age, based on their National Insurance record. It is not means-tested, and it normally rises each April under the 'triple lock'.",
  "Pension Credit": "Extra money for pensioners on low incomes, topping up their weekly income to a minimum level. It is means-tested, and getting it can also unlock other help.",
  "Winter Fuel Payment": "A yearly payment to help older people with heating costs. In winter 2024/25 it was limited to pensioners on Pension Credit or certain other benefits. From winter 2025/26 most pensioners get it again, but it is taken back through tax from those with a taxable income over £35,000.",
  "Attendance Allowance": "For people over State Pension age who need help with personal care or supervision because of an illness or disability. It is not means-tested.",
  "Personal Independence Payment": "Helps adults under State Pension age with the extra costs of a long-term illness or disability, based on how it affects daily living and getting around. It is not means-tested and is paid whether or not the person works.",
  "Disability Living Allowance": "The older disability benefit. New claims are now mainly for children under 16; most working-age adults have moved to Personal Independence Payment.",
  "Carer's Allowance": "For people who spend at least 35 hours a week caring for someone with a disability and who earn below a set limit.",
  "Employment and Support Allowance": "For people whose illness or disability limits how much they can work. The income-related version is being replaced by Universal Credit; a 'new style' version based on National Insurance contributions remains.",
  "Industrial Injuries benefits": "For people disabled by an accident at work or by certain diseases caused by their job.",
  "Universal Credit": "The main means-tested benefit for working-age people on low incomes or out of work, including many in work. It includes help with rent and the costs of children, and replaces six older benefits.",
  "Housing Benefit (not on Universal Credit)": "Help with rent for people not on Universal Credit, mainly pensioners and people in supported or temporary housing. It is paid through local councils.",
  "Jobseeker's Allowance": "For people looking for work. The remaining 'new style' version is based on National Insurance contributions and paid for up to six months; the income-based version is being replaced by Universal Credit.",
  "Income Support": "An older means-tested benefit for some people who are not expected to look for work, such as some lone parents and carers. It is being replaced by Universal Credit.",
  "Maternity Allowance": "For pregnant women and new mothers who cannot get Statutory Maternity Pay, for example because they are self-employed or recently changed job.",
  "Statutory Maternity Pay": "Paid by employers to eligible employees on maternity leave, for up to 39 weeks. Employers reclaim most or all of it from the government, which is why it counts here.",
  "Bereavement benefits": "Support for people whose husband, wife or civil partner has died, mainly Bereavement Support Payment.",
  "Child Benefit": "Paid to people responsible for a child under 16, or under 20 in approved education or training. It is paid by HMRC, and higher earners pay some or all of it back through the High Income Child Benefit Charge.",
};

type T = { dwp: number | null; child: number | null; credits: number | null; ni: number | null; year: string; status: string; total: number | null; real: number | null; perHh: number | null; gdp: number | null; tme: number | null; key: number };
type B = { benefit: string; group: string; year: string; status: string; spend: number | null; real: number | null; cases: number | null; key: number };

function Card({ label, sub, children, foot, share, shareId, lead }: { label: string; sub?: string; children: React.ReactNode; foot?: string; share?: () => ShareSpec; shareId?: string; lead?: boolean }) {
  return (
    <div data-share-id={shareId} className={"flex h-full flex-col justify-between rounded-[22px] border bg-card p-4 shadow-sm md:p-5" + (lead ? " c10-lead" : "")}>
      <div>
        <CardHead title={label} short share={share} />
        {sub ? <p className="text-[11px] text-muted-foreground">{sub}</p> : null}
        {children}
      </div>
      {foot ? (
        <BrandStrip pad="p4" compact dark={lead}>
          {foot} · <a href={DWP_URL} target="_blank" rel="noopener noreferrer">Source</a>
        </BrandStrip>
      ) : null}
    </div>
  );
}

function Change({ value, unit, suffix }: { value: number | null; unit: string; suffix: string }) {
  if (value === null) return <p className="mt-2.5 h-4" />;
  return (
    <div className="mt-2.5 text-[13px] text-muted-foreground">
      <p className="flex items-center gap-1 font-medium">
        {value > 0 ? <ArrowUp className="h-3.5 w-3.5 shrink-0" /> : value < 0 ? <ArrowDown className="h-3.5 w-3.5 shrink-0" /> : <Minus className="h-3.5 w-3.5 shrink-0" />}
        <span>
          {nf(1, 1).format(Math.abs(value))}
          {unit} {value < 0 ? "lower" : value > 0 ? "higher" : "unchanged"}
        </span>
      </p>
      <p>{suffix}</p>
    </div>
  );
}

function SpendChart({ rows, mode }: { rows: T[]; mode: "cash" | "real" }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 800;
  const H = 280;
  const L = 48;
  const R = 12;
  const T0 = 14;
  const B0 = 30;
  const vals = rows.map((r) => (mode === "cash" ? r.total : r.real) ?? 0);
  const maxRaw = Math.max(1, ...vals);
  const step = maxRaw > 300 ? 100 : 50;
  const max = Math.ceil(maxRaw / step) * step;
  const bw = (W - L - R) / rows.length;
  const sy = (v: number) => T0 + (1 - v / max) * (H - T0 - B0);
  const ticks: number[] = [];
  for (let v = 0; v <= max; v += step) ticks.push(v);
  const h = hover !== null ? rows[hover] : null;
  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label="UK welfare spending by year"
        onMouseMove={(e) => {
          const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * W;
          const i = Math.floor((x - L) / bw);
          setHover(i >= 0 && i < rows.length ? i : null);
        }}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke="currentColor" className="text-border" strokeWidth={1} />
            <text x={L - 8} y={sy(v) + 4} textAnchor="end" fontSize={11} className="fill-muted-foreground">
              £{v}bn
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const v = vals[i];
          const x = L + i * bw + bw * 0.14;
          const w = bw * 0.72;
          const fc = r.status === "Forecast";
          return (
            <g key={r.year}>
              <rect
                x={x}
                y={sy(v)}
                width={w}
                height={Math.max(0, H - B0 - sy(v))}
                rx={3}
                className={fc ? "fill-primary/35" : "fill-primary"}
                stroke={fc ? "currentColor" : "none"}
                strokeDasharray={fc ? "4 3" : undefined}
                style={{ color: "var(--primary)" }}
                opacity={hover !== null && hover !== i ? 0.55 : 1}
              />
              {i % 2 === 0 || rows.length < 12 ? (
                <text x={x + w / 2} y={H - 10} textAnchor="middle" fontSize={10} className="fill-muted-foreground">
                  {r.year.slice(2, 4) + "/" + r.year.slice(5)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <p className="mt-2 min-h-[1.25rem] text-sm text-muted-foreground">
        {h ? (
          <>
            <span className="font-semibold text-foreground">{h.year}</span> ({h.status === "Forecast" ? "forecast" : "actual"}):{" "}
            {mode === "cash" ? (h.total !== null ? "£" + nf(1, 1).format(h.total) + "bn" : "n/a") : h.real !== null ? "£" + nf(1, 1).format(h.real) + "bn in 2026/27 prices" : "n/a"}
            {h.gdp !== null ? ` · ${nf(1, 1).format(h.gdp)}% of GDP` : ""}
            {h.perHh !== null ? ` · £${nf(0, 0).format(h.perHh)} per household` : ""}
          </>
        ) : (
          "Move over the chart to read a year."
        )}
      </p>
    </div>
  );
}

function BenefitTrend({ rows, field, colour, fmt }: { rows: B[]; field: "real" | "cases"; colour: string; fmt: (n: number) => string }) {
  const pts = rows.filter((r) => r[field] !== null) as (B & Record<string, number>)[];
  const W = 420;
  const H = 120;
  const L = 8;
  const R = 8;
  const T0 = 14;
  const B0 = 22;
  if (pts.length < 2) return <p className="text-sm text-muted-foreground">Not enough data.</p>;
  const v = pts.map((p) => p[field] as number);
  const lo = Math.min(...v);
  const hi = Math.max(...v);
  const pad = Math.max((hi - lo) * 0.15, hi * 0.02, 1e-6);
  const min = Math.max(0, lo - pad);
  const max = hi + pad;
  const sx = (i: number) => L + (i / (pts.length - 1)) * (W - L - R);
  const sy = (x: number) => T0 + (1 - (x - min) / (max - min)) * (H - T0 - B0);
  const firstF = pts.findIndex((p) => p.status === "Forecast");
  const seg = (a: number, b: number) =>
    pts
      .slice(a, b)
      .map((p, k) => (k === 0 ? "M" : "L") + sx(a + k).toFixed(1) + " " + sy(p[field] as number).toFixed(1))
      .join(" ");
  const cut = firstF < 0 ? pts.length : Math.max(firstF, 1);
  const last = pts.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Trend">
      <path d={seg(0, cut)} fill="none" stroke={colour} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {firstF > 0 ? <path d={seg(firstF - 1, pts.length)} fill="none" stroke={colour} strokeWidth={2.5} strokeDasharray="5 4" strokeLinejoin="round" /> : null}
      <circle cx={sx(last)} cy={sy(v[last])} r={4} fill={colour} />
      <text x={L} y={H - 6} fontSize={10} className="fill-muted-foreground">
        {pts[0].year}
      </text>
      <text x={W - R} y={H - 6} fontSize={10} textAnchor="end" className="fill-muted-foreground">
        {pts[last].year}
      </text>
      <text x={sx(0) + 2} y={sy(v[0]) - 6} fontSize={10} className="fill-muted-foreground">
        {fmt(v[0])}
      </text>
      <text x={W - R} y={sy(v[last]) - 8} fontSize={10} textAnchor="end" className="fill-foreground" fontWeight={600}>
        {fmt(v[last])}
      </text>
    </svg>
  );
}

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Welfare and benefits" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Section subtitle",
    initialValue: "What the UK spends on welfare, which benefits cost the most and how many people claim them, from the Department for Work and Pensions.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Source: Department for Work and Pensions, Benefit expenditure and caseload tables. Years marked forecast are DWP forecasts consistent with the Office for Budget Responsibility's Economic and fiscal outlook, not outturn. Benefit figures for DWP benefits cover Great Britain (disability benefits in Scotland are devolved and excluded from the point of devolution); UK totals add Northern Ireland, tax credits, Child Benefit and other HMRC-paid support. 'In 2026/27 prices' removes the effect of inflation using the GDP deflator. Caseloads are averages over the financial year, rounded to the nearest thousand, and cannot be added together because many people receive more than one benefit. Benefit groups are Civic 10DS's own simple grouping for readability, not an official DWP classification. Some benefits are being replaced by Universal Credit, so falling spending on legacy benefits (such as Employment and Support Allowance, Housing Benefit and Income Support) is partly a move to Universal Credit.",
  });

  const tQ = useRecords({ from: ds.totals, select: totalsSelect, count: 100 });
  const bQ = useRecords({ from: ds.benefits, select: benefitSelect, count: 100 });
  const mQ = useRecords({ from: ds.meta, select: metaSelect, count: 20 });

  // Page size is capped at 100, so keep loading until every row is in
  useEffect(() => {
    if (bQ.hasNextPage && !bQ.isFetchingNextPage) bQ.fetchNextPage();
  }, [bQ.data, bQ.hasNextPage, bQ.isFetchingNextPage]);

  const [mode, setMode] = useState<"cash" | "real">("real");
  const [yearKey, setYearKey] = useState<number | null>(null);
  const [group, setGroup] = useState("all");
  const [sortBy, setSortBy] = useState<"spend" | "cases">("spend");
  const [open, setOpen] = useState<string | null>(null);

  const items = (r: any): any[] => (r.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);
  const loading = [tQ, bQ, mQ].some((x) => x.status === "pending") || bQ.hasNextPage || bQ.isFetchingNextPage;
  const failed = [tQ, bQ, mQ].some((x) => x.status === "error");

  const totals: T[] = useMemo(
    () =>
      items(tQ)
        .map((f) => ({
          year: String(f.year ?? "").trim(),
          status: String(f.status ?? "").trim(),
          dwp: toNum(f.dwp),
          child: toNum(f.child),
          credits: toNum(f.credits),
          ni: toNum(f.ni),
          total: toNum(f.total),
          real: toNum(f.real),
          perHh: toNum(f.perHh),
          gdp: toNum(f.gdp),
          tme: toNum(f.tme),
          key: toNum(f.key) ?? 0,
        }))
        .filter((r) => r.year && r.key)
        .sort((a, b) => a.key - b.key),
    [tQ.data]
  );

  const benefits: B[] = useMemo(
    () =>
      items(bQ)
        .map((f) => ({
          benefit: String(f.benefit ?? "").trim(),
          group: String(f.group ?? "").trim(),
          year: String(f.year ?? "").trim(),
          status: String(f.status ?? "").trim(),
          spend: toNum(f.spend),
          real: toNum(f.real),
          cases: toNum(f.cases),
          key: toNum(f.key) ?? 0,
        }))
        .filter((r) => r.benefit && r.key),
    [bQ.data]
  );

  const meta: Record<string, string> = {};
  items(mQ).forEach((f) => {
    meta[String(f.key ?? "").trim()] = String(f.value ?? "").trim();
  });

  const lastActual = [...totals].reverse().find((r) => r.status === "Outturn") ?? null;
  const prevActual = lastActual ? totals.find((r) => r.key === lastActual.key - 1) ?? null : null;
  const horizon = totals.length ? totals[totals.length - 1] : null;

  const yearKeys = useMemo(() => Array.from(new Set(benefits.map((b) => b.key))).sort((a, b) => a - b), [benefits]);
  const defaultKey = useMemo(() => {
    const act = benefits.filter((b) => b.status === "Outturn").map((b) => b.key);
    return act.length ? Math.max(...act) : yearKeys[yearKeys.length - 1] ?? null;
  }, [benefits, yearKeys]);
  const selKey = yearKey ?? defaultKey;
  const yearLabel = (k: number) => {
    const b = benefits.find((x) => x.key === k);
    return b ? `${b.year} (${b.status === "Forecast" ? "forecast" : "actual"})` : String(k);
  };
  const selStatus = benefits.find((b) => b.key === selKey)?.status ?? "";

  const groups = useMemo(() => Array.from(new Set(benefits.map((b) => b.group))).filter(Boolean), [benefits]);

  const rows = useMemo(() => {
    if (selKey === null) return [];
    const cur = benefits.filter((b) => b.key === selKey && (group === "all" || b.group === group));
    const prevByName: Record<string, B> = {};
    benefits.filter((b) => b.key === selKey - 1).forEach((b) => (prevByName[b.benefit] = b));
    return cur
      .map((b) => {
        const p = prevByName[b.benefit];
        const spendChange = p && p.real && b.real !== null ? ((b.real - p.real) / p.real) * 100 : null;
        const caseChange = p && p.cases && b.cases !== null ? ((b.cases - p.cases) / p.cases) * 100 : null;
        return { ...b, spendChange, caseChange };
      })
      .sort((a, b) => ((b[sortBy] ?? -1) as number) - ((a[sortBy] ?? -1) as number));
  }, [benefits, selKey, group, sortBy]);

  const maxVal = Math.max(1, ...rows.map((r) => (sortBy === "spend" ? r.spend ?? 0 : r.cases ?? 0)));

  const groupTotals = useMemo(() => {
    if (selKey === null) return [] as { g: string; v: number }[];
    const m: Record<string, number> = {};
    benefits.filter((b) => b.key === selKey).forEach((b) => (m[b.group] = (m[b.group] ?? 0) + (b.spend ?? 0)));
    return Object.entries(m)
      .map(([g, v]) => ({ g, v }))
      .sort((a, b) => b.v - a.v);
  }, [benefits, selKey]);
  const groupSum = groupTotals.reduce((s, x) => s + x.v, 0);
  const pensionShare = groupSum > 0 ? ((groupTotals.find((x) => x.g === "Pensioners")?.v ?? 0) / groupSum) * 100 : null;
  const listedSpend = rows.reduce((s, r) => s + (r.spend ?? 0), 0);
  const yearTotal = selKey !== null ? totals.find((t) => t.key === selKey) ?? null : null;

  const realChange = lastActual && prevActual && lastActual.real && prevActual.real ? ((lastActual.real - prevActual.real) / prevActual.real) * 100 : null;
  const gdpChange = lastActual && prevActual && lastActual.gdp !== null && prevActual.gdp !== null ? lastActual.gdp - prevActual.gdp : null;
  const hhChange = lastActual && prevActual && lastActual.perHh && prevActual.perHh ? ((lastActual.perHh - prevActual.perHh) / prevActual.perHh) * 100 : null;
  const tmeChange = lastActual && prevActual && lastActual.tme !== null && prevActual.tme !== null ? lastActual.tme - prevActual.tme : null;
  const horizonGrowth = horizon && lastActual && horizon.real && lastActual.real ? ((horizon.real - lastActual.real) / lastActual.real) * 100 : null;

  // ---------- what each card's share image shows ----------
  const W_SRC = "Source: DWP · Benefit expenditure and caseload tables";
  const prevName = prevActual?.year ?? "the year before";
  const fit = (h: string) => (h.length <= 90 ? h : undefined);
  const chg = (v: number | null, unit: string, suffix: string) => (v === null ? undefined : `${nf(1, 1).format(Math.abs(v))}${unit} ${v < 0 ? "lower" : v > 0 ? "higher" : "unchanged"} ${suffix}.`);
  const kpiSpec = (id: string, title: string, subtitle: string, figure: string, figureNote?: string) => (): ShareSpec => {
    const yr = lastActual?.year ?? "";
    const heads: Record<string, string> = {
      "welfare-spending": `UK welfare spending was ${figure} in ${yr}`,
      "share-of-gdp": `Welfare spending was ${figure} of GDP in ${yr}`,
      "share-of-public-spending": `Welfare was ${figure} of public spending in ${yr}`,
      "per-household": `Welfare spending was ${figure} per household in ${yr}`,
      forecast: `DWP forecasts ${figure} of welfare spending in ${horizon?.year ?? ""}, in 2026/27 prices`,
    };
    const note = figureNote ? figureNote.replace(/\.$/, "") : "";
    const fc = id === "forecast";
    return {
      id,
      title,
      headline: figure !== "—" && heads[id] && yr ? fit(heads[id]) : undefined,
      topic: "Welfare and benefits",
      date: fc ? `${horizon?.year ?? ""} forecast` : yr ? `${yr}, actual` : undefined,
      subtitle,
      figure,
      change: note ? `${/ lower /.test(note) ? "▼ " : / higher /.test(note) ? "▲ " : ""}${note}` : undefined,
      foot: fc ? `${W_SRC} · DWP forecast, not actual spending` : `${W_SRC} · ${yr}, actual`,
    };
  };
  const specSpend = (): ShareSpec => {
    const val = (r: T) => (mode === "cash" ? r.total : r.real);
    const act = totals
      .map((r, i) => ({ x: i, y: val(r), fc: r.status === "Forecast" }))
      .filter((p) => p.y !== null && !p.fc)
      .map((p) => ({ x: p.x, y: p.y as number }));
    const fcIdx = totals.findIndex((r) => r.status === "Forecast");
    const fc = fcIdx > 0 ? totals.map((r, i) => ({ x: i, y: val(r) })).slice(fcIdx - 1).filter((p): p is { x: number; y: number } => p.y !== null) : [];
    const la = act[act.length - 1];
    const lf = fc[fc.length - 1];
    const bn = (v: number) => "£" + nf(1, 1).format(v) + "bn";
    const lines: ShareLine[] = [];
    if (fc.length > 1 && lf) lines.push({ pts: fc, color: "var(--c-comp)", dashed: true, label: `${totals[lf.x].year} forecast: ${bn(lf.y)}` });
    lines.push({ pts: act, color: GREEN, label: la ? `${totals[la.x].year}: ${bn(la.y)}` : "" });
    return {
      id: "spending-over-time",
      title: "UK Welfare Spending Over Time",
      headline: la ? fit(`UK welfare spending was ${bn(la.y)} in ${totals[la.x].year}${mode === "real" ? ", in 2026/27 prices" : ""}`) : undefined,
      topic: "Welfare and benefits",
      date: totals.length ? `${totals[0].year} to ${totals[totals.length - 1].year}` : undefined,
      subtitle: `${mode === "real" ? "In 2026/27 prices" : "Cash terms"}${fc.length > 1 ? ". Dashed line: DWP forecast" : ""}`,
      lines,
      xLabels: totals.map((r) => r.year),
      yFmt: (v) => "£" + nf(0, 0).format(v) + "bn",
      foot: `${W_SRC} · forecasts consistent with OBR`,
    };
  };
  const specBenefits = (): ShareSpec => {
    const list = rows.filter((r) => (sortBy === "spend" ? r.spend !== null : r.cases !== null)).slice(0, 10);
    const top = list[0];
    return {
      id: "benefits",
      title: sortBy === "spend" ? "Where Welfare Money Goes, by Benefit" : "Benefits ranked by number of claimants",
      headline: top
        ? fit(sortBy === "spend" ? `${top.benefit} costs the most, at ${money(top.spend as number)}` : `${top.benefit} has the most claimants, at ${people(top.cases as number)}`)
        : undefined,
      topic: "Welfare and benefits",
      date: selKey !== null ? yearLabel(selKey) : undefined,
      subtitle: `${group !== "all" ? group : "All benefits"}${list.length < rows.length ? `. Top ${list.length} of ${rows.length} benefits` : ""}`,
      bars: list.map((r) => ({ label: r.benefit, value: (sortBy === "spend" ? r.spend : r.cases) as number, text: sortBy === "spend" ? money(r.spend as number) : people(r.cases as number) })),
      labelW: 520,
      foot: W_SRC,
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
          <Eyebrow>Welfare and benefits</Eyebrow>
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
        {failed && <p className="rounded-xl border p-6 text-center text-muted-foreground">The latest figures couldn't be loaded. Please refresh the page.</p>}

        {!loading && !failed && lastActual && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Card lead shareId="welfare-spending" share={kpiSpec("welfare-spending", "UK welfare spending", `${lastActual.year}, actual`, `£${nf(1, 1).format(lastActual.total ?? 0)}bn`, chg(realChange, "%", `in real terms than ${prevName}`))} label="UK welfare spending" sub={`${lastActual.year}, actual`} foot={`DWP · ${lastActual.year}`}>
                <p className="mt-2.5 text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">£{nf(1, 1).format(lastActual.total ?? 0)}bn</p>
                <Change value={realChange} unit="%" suffix={`in real terms than ${prevActual?.year ?? "the year before"}`} />
              </Card>
              <Card shareId="share-of-gdp" share={kpiSpec("share-of-gdp", "UK welfare spending as a share of GDP", `${lastActual.year}, actual`, lastActual.gdp !== null ? nf(1, 1).format(lastActual.gdp) + "%" : "—", chg(gdpChange, " pts", `than ${prevName}`))} label="Share of national income" sub="Welfare spending as a share of GDP" foot={`DWP · ${lastActual.year}`}>
                <p className="mt-2.5 text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">{lastActual.gdp !== null ? nf(1, 1).format(lastActual.gdp) + "%" : "—"}</p>
                <Change value={gdpChange} unit=" pts" suffix={`than ${prevActual?.year ?? "the year before"}`} />
              </Card>
              <Card shareId="share-of-public-spending" share={kpiSpec("share-of-public-spending", "UK welfare as a share of public spending", `${lastActual.year}, actual. Share of total managed expenditure`, lastActual.tme !== null ? nf(1, 1).format(lastActual.tme) + "%" : "—", chg(tmeChange, " pts", `than ${prevName}`))} label="Share of public spending" sub="Welfare as a share of total managed expenditure" foot={`DWP · ${lastActual.year}`}>
                <p className="mt-2.5 text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">{lastActual.tme !== null ? nf(1, 1).format(lastActual.tme) + "%" : "—"}</p>
                <Change value={tmeChange} unit=" pts" suffix={`than ${prevActual?.year ?? "the year before"}`} />
              </Card>
              <Card shareId="per-household" share={kpiSpec("per-household", "UK welfare spending per household", `${lastActual.year}, a year, in 2026/27 prices`, `£${nf(0, 0).format(lastActual.perHh ?? 0)}`, chg(hhChange, "%", `than ${prevName}`))} label="Per household" sub="A year, in 2026/27 prices" foot={`DWP · ${lastActual.year}`}>
                <p className="mt-2.5 text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">£{nf(0, 0).format(lastActual.perHh ?? 0)}</p>
                <Change value={hhChange} unit="%" suffix={`than ${prevActual?.year ?? "the year before"}`} />
              </Card>
              {horizon && horizon.status === "Forecast" && (
                <Card shareId="forecast" share={kpiSpec("forecast", `UK welfare spending forecast for ${horizon.year}`, "DWP forecast, in 2026/27 prices. Forecast, not actual spending", `£${nf(1, 1).format(horizon.real ?? 0)}bn`, chg(horizonGrowth, "%", `than ${lastActual.year} after inflation`))} label={`Forecast for ${horizon.year}`} sub="DWP forecast, in 2026/27 prices" foot="Forecast, not actual spending">
                  <p className="mt-2.5 text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">£{nf(1, 1).format(horizon.real ?? 0)}bn</p>
                  <Change value={horizonGrowth} unit="%" suffix={`than ${lastActual.year} after inflation`} />
                </Card>
              )}
              <Card shareId="biggest-benefit" share={() => { const top = benefits.filter((b) => b.key === lastActual.key).sort((a, b) => (b.spend ?? 0) - (a.spend ?? 0))[0]; return { id: "biggest-benefit", title: "Welfare: the biggest single benefit", headline: top ? fit(`${top.benefit} is the biggest single benefit, at ${money(top.spend ?? 0)}`) : undefined, topic: "Welfare and benefits", date: `${lastActual.year}, actual`, figure: top ? money(top.spend ?? 0) : "—", figureNote: top ? `${top.benefit}${top.cases !== null ? `, ${people(top.cases)} people` : ""}.` : undefined, foot: `${W_SRC} · ${lastActual.year}, actual` }; }} label="Biggest single benefit" sub={`${lastActual.year}, actual`} foot="DWP · State Pension is paid to people over pension age">
                {(() => {
                  const top = benefits.filter((b) => b.key === lastActual.key).sort((a, b) => (b.spend ?? 0) - (a.spend ?? 0))[0];
                  return top ? (
                    <>
                      <p className="mt-2.5 text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">{money(top.spend ?? 0)}</p>
                      <p className="mt-2.5 text-[13px] text-muted-foreground">
                        {top.benefit}
                        {top.cases !== null ? ` · ${people(top.cases)} people` : ""}
                      </p>
                    </>
                  ) : null;
                })()}
              </Card>
            </div>

            {lastActual.total !== null && lastActual.dwp !== null ? (() => {
              const parts = [
                { l: "DWP benefits", v: lastActual.dwp ?? 0 },
                { l: "Child Benefit", v: lastActual.child ?? 0 },
                { l: "tax credits", v: lastActual.credits ?? 0 },
                { l: "Northern Ireland", v: lastActual.ni ?? 0 },
              ].filter((p) => Math.abs(p.v) >= 0.05);
              const other = (lastActual.total ?? 0) - parts.reduce((s, p) => s + p.v, 0);
              return (
                <p className="-mt-3 text-xs text-muted-foreground">
                  How the {lastActual.year} total adds up: £{nf(1, 1).format(lastActual.total ?? 0)}bn ={" "}
                  {parts.map((p, i) => (i ? " + " : "") + p.l + " £" + nf(1, 1).format(p.v) + "bn").join("")}
                  {Math.abs(other) >= 0.05 ? ` + other support £${nf(1, 1).format(other)}bn` : ""}.
                </p>
              );
            })() : null}

            <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-3" data-share-id="spending-over-time"><CardHead title="Welfare spending by year" share={specSpend} /></div>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">UK Welfare Spending Over Time</h3>
                  <p className="text-sm text-muted-foreground">Solid bars are actual spending. Lighter bars with a dashed outline are DWP forecasts.</p>
                </div>
                <div className="flex gap-1 rounded-full border bg-muted/40 p-1 text-sm">
                  {[
                    { id: "real", label: "In today's prices" },
                    { id: "cash", label: "Cash terms" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setMode(m.id as "cash" | "real")}
                      className={"rounded-full px-3.5 py-1.5 font-medium transition " + (mode === m.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
              <SpendChart rows={totals} mode={mode} />
              <p className="mt-2 text-xs text-muted-foreground">Source: <a href={DWP_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">DWP, Benefit expenditure and caseload tables</a>. Forecasts are consistent with the Office for Budget Responsibility.</p>
              <BrandStrip pad="p5"><a href={DWP_URL} target="_blank" rel="noopener noreferrer">DWP benefit tables</a></BrandStrip>
            </div>

            <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-3" data-share-id="benefits"><CardHead title="Benefits by cost" share={specBenefits} /></div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">Where Welfare Money Goes, by Benefit</h3>
                  <p className="text-sm text-muted-foreground">
                    The main benefits for the year you choose{selStatus === "Forecast" ? ", which is a forecast" : ""}. Select a benefit to see how it has changed.
                  </p>
                </div>
                <select
                  value={selKey ?? ""}
                  onChange={(e) => setYearKey(Number(e.target.value))}
                  aria-label="Financial year"
                  className="h-10 rounded-full border bg-card px-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                >
                  {[...yearKeys].reverse().map((k) => (
                    <option key={k} value={k}>
                      {yearLabel(k)}
                    </option>
                  ))}
                </select>
              </div>

              {groupSum > 0 && (
                <div className="mt-5">
                  <div className="flex h-3.5 overflow-hidden rounded-full bg-muted">
                    {groupTotals.map((x) => (
                      <div key={x.g} style={{ width: (x.v / groupSum) * 100 + "%", background: groupColour(x.g) }} title={`${x.g}: ${money(x.v)}`} />
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {groupTotals.map((x) => (
                      <span key={x.g} className="flex items-center gap-1.5">
                        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: groupColour(x.g) }} />
                        {x.g} {money(x.v)} ({nf(0, 0).format((x.v / groupSum) * 100)}%)
                      </span>
                    ))}
                  </div>
                  {pensionShare !== null ? (
                    <p className="mt-3 rounded-xl bg-muted/50 px-4 py-3 text-sm">
                      <span className="font-semibold">{nf(0, 0).format(pensionShare)}%</span> of spending on these benefits goes to pensioners, and{" "}
                      <span className="font-semibold">{nf(0, 0).format(100 - pensionShare)}%</span> to working-age people and families. The State Pension alone is the biggest single item.
                    </p>
                  ) : null}
                </div>
              )}

              <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap gap-2 text-sm">
                  {["all", ...groups].map((g) => (
                    <button
                      key={g}
                      onClick={() => setGroup(g)}
                      className={"rounded-full border px-3.5 py-1.5 font-medium transition " + (group === g ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                    >
                      {g === "all" ? "All benefits" : g}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1 rounded-full border bg-muted/40 p-1 text-sm">
                  {[
                    { id: "spend", label: "Rank by cost" },
                    { id: "cases", label: "Rank by claimants" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setSortBy(m.id as "spend" | "cases")}
                      className={"rounded-full px-3.5 py-1.5 font-medium transition " + (sortBy === m.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <style>{TBL_CSS}</style>
              <div className="mt-4 overflow-x-auto">
                <table className="wel-tbl w-full text-sm md:min-w-[760px]">
                  <thead>
                    <tr className="border-b text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="py-2 pr-3">Benefit</th>
                      <th className="hidden w-[26%] py-2 pr-3 md:table-cell"></th>
                      <th className="px-3 py-2 text-right">Cost</th>
                      <th className="hidden px-3 py-2 text-right md:table-cell">Real change</th>
                      <th className="px-3 py-2 text-right">Claimants</th>
                      <th className="hidden px-3 py-2 text-right md:table-cell">Change</th>
                      <th className="w-8 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const isOpen = open === r.benefit;
                      const series = benefits.filter((b) => b.benefit === r.benefit).sort((a, b) => a.key - b.key);
                      const val = sortBy === "spend" ? r.spend ?? 0 : r.cases ?? 0;
                      return (
                        <Fragment key={r.benefit}>
                          <tr className="cursor-pointer border-b hover:bg-muted/30" onClick={() => setOpen(isOpen ? null : r.benefit)}>
                            <td className="py-2.5 pr-3">
                              <div className="flex items-center gap-2 font-medium">
                                <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: groupColour(r.group) }} />
                                {r.benefit}
                              </div>
                              <div className="pl-[18px] text-xs text-muted-foreground">{r.group}</div>
                            </td>
                            <td className="hidden py-2.5 pr-3 md:table-cell">
                              <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                                <div className="h-full rounded-full" style={{ width: Math.max((val / maxVal) * 100, val > 0 ? 1.5 : 0) + "%", background: groupColour(r.group) }} />
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{r.spend !== null ? money(r.spend) : "–"}</td>
                            <td className="hidden px-3 py-2.5 text-right tabular-nums text-muted-foreground md:table-cell">
                              {r.spendChange !== null ? (r.spendChange > 0 ? "+" : "") + nf(1, 1).format(r.spendChange) + "%" : "–"}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">{r.cases !== null ? people(r.cases) : "Not published"}</td>
                            <td className="hidden px-3 py-2.5 text-right tabular-nums text-muted-foreground md:table-cell">
                              {r.caseChange !== null ? (r.caseChange > 0 ? "+" : "") + nf(1, 1).format(r.caseChange) + "%" : "–"}
                            </td>
                            <td className="py-2.5 text-muted-foreground">
                              <ChevronDown className={"h-4 w-4 transition-transform " + (isOpen ? "rotate-180" : "")} />
                            </td>
                          </tr>
                          {isOpen && (
                            <tr className="border-b bg-muted/20">
                              <td colSpan={7} className="px-4 py-4">
                                {INFO[r.benefit] ? (
                                  <div className="mb-4">
                                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Who gets it</p>
                                    <p className="mt-1 text-sm text-muted-foreground">{INFO[r.benefit]}</p>
                                  </div>
                                ) : null}
                                <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:hidden">
                                  <div><p className="text-xs text-muted-foreground">Real change</p><p className="font-semibold tabular-nums">{r.spendChange !== null ? (r.spendChange > 0 ? "+" : "") + nf(1, 1).format(r.spendChange) + "%" : "–"}</p></div>
                                  <div><p className="text-xs text-muted-foreground">Claimant change</p><p className="font-semibold tabular-nums">{r.caseChange !== null ? (r.caseChange > 0 ? "+" : "") + nf(1, 1).format(r.caseChange) + "%" : "–"}</p></div>
                                </div>
                                <div className="grid gap-6 md:grid-cols-2">
                                  <div>
                                    <p className="mb-1 text-sm font-semibold">Cost, in 2026/27 prices</p>
                                    <BenefitTrend rows={series} field="real" colour={groupColour(r.group)} fmt={(n) => money(n)} />
                                  </div>
                                  <div>
                                    <p className="mb-1 text-sm font-semibold">People claiming</p>
                                    {r.cases !== null ? (
                                      <BenefitTrend rows={series} field="cases" colour={groupColour(r.group)} fmt={(n) => people(n)} />
                                    ) : (
                                      <p className="text-sm text-muted-foreground">DWP does not publish a caseload for this benefit in these tables.</p>
                                    )}
                                  </div>
                                </div>
                                <p className="mt-2 text-xs text-muted-foreground">Dashed lines are DWP forecasts.</p>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t font-semibold">
                      <td className="py-3 pr-3">All {rows.length} benefits shown</td>
                      <td className="hidden md:table-cell" />
                      <td className="px-3 py-3 text-right tabular-nums">{money(listedSpend)}</td>
                      <td className="hidden md:table-cell" />
                      <td className="px-3 py-3 text-right text-xs font-normal text-muted-foreground">Not added up*</td>
                      <td className="hidden md:table-cell" />
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                These {rows.length} benefits are the main ones DWP reports in detail.
                {group === "all" && yearTotal && yearTotal.total ? ` Together they come to ${money(listedSpend)} of the ${money(yearTotal.total * 1000)} UK welfare total for ${yearTotal.year} (${nf(0, 0).format((listedSpend / (yearTotal.total * 1000)) * 100)}%); the rest is smaller benefits not listed separately, Northern Ireland, tax credits and other support.` : ""}{" "}
                *Claimants cannot be added together because many people receive more than one benefit. Source:{" "}
                <a href={DWP_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">DWP, Benefit expenditure and caseload tables</a>.
              </p>
              <BrandStrip pad="p5"><a href={DWP_URL} target="_blank" rel="noopener noreferrer">DWP benefit tables</a></BrandStrip>
            </div>

            <section className="rounded-[22px] p-5 md:p-6" style={{ background: CREAM }}>
  <h2 className="text-lg font-bold">About These Figures</h2>
  <ul className="mt-3 space-y-2 text-sm leading-relaxed">
              <ExpandInfo plain q="What counts as welfare here?">
                Social security benefits and tax credits paid by the Department for Work and Pensions, HMRC and the Northern Ireland government: pensions, disability and carers' benefits, Universal Credit and older means-tested benefits, Child Benefit and others. It does not include public services such as the NHS, schools or social care.
              </ExpandInfo>
              <ExpandInfo plain q={"What does 'in today's prices' mean?"}>
                Prices rise over time, so £1 bought more in 2010 than it does now. 'In today's prices' adjusts every year to 2026/27 prices using the GDP deflator, so years can be compared fairly. 'Cash terms' shows the actual amounts paid at the time.
              </ExpandInfo>
              <ExpandInfo plain q="Why are some benefits falling?">
                Several older benefits (income-based Jobseeker's Allowance, income-related Employment and Support Allowance, Income Support, Housing Benefit for working-age people and tax credits) are being replaced by Universal Credit. As people move across, spending on the old benefits falls and Universal Credit rises.
              </ExpandInfo>
              <ExpandInfo plain q="Why do pensioners take the largest share?">
                The State Pension is paid to around 13 million people and is not means-tested, so it is by far the largest single benefit. Other pensioner benefits include Pension Credit, Attendance Allowance and the Winter Fuel Payment.
              </ExpandInfo>
              <ExpandInfo plain q="Who chose the benefit groups?">
                The four groups (pensioners; disability, health and carers; low income and out of work; families and children) are Civic 10DS's own simple grouping to make the figures easier to read. They are not an official DWP classification.
              </ExpandInfo>
  </ul>
              <p className="pt-3 text-sm text-muted-foreground">
                Welfare is the largest part of social protection spending. See how it compares with everything else on our <a href="/spending-page" className={LINK}>Spending page</a>, and the jobs market on our <a href="/labour-welfare-unemployment-living-standards" className={LINK}>Jobs, Pay & Prices page</a>.
              </p>
            </section>

            <p className="text-xs text-muted-foreground">
              {meta["Publication"] ? `${meta["Publication"]}${meta["Published"] ? ", published " + meta["Published"] : ""}. ` : ""}
              {footnote}{" "}
              <a href={DWP_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">Read the DWP tables on GOV.UK</a>.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
