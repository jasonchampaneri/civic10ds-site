import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";

const ds = datasource.define({ kpis: "kpis", trend: "trend", sourced: "sourced", pisa: "pisa" });

const kpiSelect = q.select({
  metric: "Metric", group: "Group", label: "Label", value: "Value", unit: "Unit", prev: "Previous", change: "Change",
  period: "Period", prevPeriod: "Previous Period", source: "Source", url: "Source URL", note: "Note", sort: "Sort",
});
const trendSelect = q.select({ series: "Series", period: "Period", sort: "Period Sort", value: "Value" });
const pisaSelect = q.select({
  subject: "Subject", country: "Country", score: "Score", oecd: "OECD Average", diff: "Difference", prevScore: "Previous Score",
  change: "Change", rank: "Rank", top: "Top Performer", topScore: "Top Score", period: "Period", source: "Source", url: "Source URL", note: "Note",
});

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const fmt = (v: number) => nf(0, 0).format(v);

const PAL = ["var(--c-ink)"];
const colFor = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return PAL[h % PAL.length];
};
const topBar = (c: string) => ({ borderTop: "4px solid " + c });
const A8_LABEL = "Attainment 8 for disadvantaged and other pupils";
const SEN_LABEL = "Share of pupils with SEN support and EHC plans";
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
const SHARE_TOPIC = "Schools in England";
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

// ---------- what each card's share image shows ----------
const edSrc = (src: string) => "Source: " + (src ? src.replace("Department for Education, ", "DfE · ") : "Department for Education");
function kpiNote(k: K): string | undefined {
  if (k.change === null || k.value === null) return undefined;
  const dir = Math.abs(k.change) < 1e-9 ? 0 : k.change > 0 ? 1 : -1;
  if (dir === 0) return "No change" + (k.prevPeriod ? " on " + k.prevPeriod : "") + ".";
  return (dir > 0 ? "Up " : "Down ") + fd(k.metric, k.unit, k.change) + (k.prevPeriod ? " vs " + k.prevPeriod : "") + ".";
}
const fitH = (h: string) => (h.length <= 90 ? h : undefined);
function kpiHead(k: K): string | undefined {
  if (k.value === null) return undefined;
  const v = fvText(k.metric, k.unit, k.value);
  const base = `${k.label}: ${v}${k.period ? ` in ${k.period}` : ""}`;
  if (k.change === null || !k.prevPeriod) return fitH(base);
  const dir = Math.abs(k.change) < 1e-9 ? 0 : k.change > 0 ? 1 : -1;
  const tail = dir === 0 ? `, unchanged on ${k.prevPeriod}` : `, ${dir > 0 ? "up" : "down"} ${fd(k.metric, k.unit, k.change)} on ${k.prevPeriod}`;
  return fitH(base + tail) || fitH(`${k.label}: ${v}${tail}`) || fitH(base);
}
function kpiPill(k: K): string | undefined {
  if (k.change === null || k.value === null) return undefined;
  const dir = Math.abs(k.change) < 1e-9 ? 0 : k.change > 0 ? 1 : -1;
  if (dir === 0) return "No change" + (k.prevPeriod ? " on " + k.prevPeriod : "");
  return (dir > 0 ? "▲ " : "▼ ") + fd(k.metric, k.unit, k.change) + (k.prevPeriod ? " vs " + k.prevPeriod : "");
}
const statSpec = (k: K) => (): ShareSpec => ({
  id: kebab(k.label),
  title: `${k.label}, England`,
  headline: kpiHead(k),
  topic: "Schools in England",
  date: k.period || undefined,
  figure: k.value !== null ? fvText(k.metric, k.unit, k.value) : "—",
  change: kpiPill(k),
  foot: edSrc(k.source) + (k.period ? " · " + k.period : ""),
});
function seriesLines(series: Ser[], fmtV: (v: number) => string, legend: boolean): ShareLine[] {
  const out: ShareLine[] = [];
  series.forEach((s) => {
    if (!s.pts.length) return;
    const col = s.muted ? "var(--c-comp)" : GREEN;
    const segs: TP[][] = [];
    s.pts.forEach((p, i) => {
      if (i === 0 || p.x - s.pts[i - 1].x > 1.5) segs.push([p]);
      else segs[segs.length - 1].push(p);
    });
    const last = s.pts[s.pts.length - 1];
    const lab = legend ? `${s.name}: ${fmtV(last.v)}` : `${last.label}: ${fmtV(last.v)}`;
    segs.forEach((seg, i) => {
      if (i > 0) {
        const a = segs[i - 1][segs[i - 1].length - 1];
        out.push({ pts: [{ x: a.x, y: a.v }, { x: seg[0].x, y: seg[0].v }], color: "#C9C7BF", dashed: true, label: "" });
      }
      out.push({ pts: seg.map((p) => ({ x: p.x, y: p.v })), color: col, label: i === segs.length - 1 ? lab : "" });
    });
  });
  return out;
}
// Share-image x axis: one slot per period (gaps left empty), lines use the slot index
function xIndex(series: Ser[]): { labels: string[]; idx: (x: number) => number } {
  const all = series.flatMap((s) => s.pts);
  const uq = Array.from(new Map(all.map((p) => [p.x, p.label] as [number, string])).entries()).sort((a, b) => a[0] - b[0]);
  if (!uq.length) return { labels: [], idx: (x) => x };
  const x0 = uq[0][0];
  const span = uq[uq.length - 1][0] - x0;
  if (uq.every((u) => Number.isInteger(u[0])) && span <= 80) {
    const labels = new Array(span + 1).fill("");
    uq.forEach((u) => (labels[u[0] - x0] = u[1]));
    return { labels, idx: (x) => x - x0 };
  }
  const order = uq.map((u) => u[0]);
  return { labels: uq.map((u) => u[1]), idx: (x) => order.indexOf(x) };
}
function indexLines(lines: ShareLine[], idx: (x: number) => number): ShareLine[] {
  return lines.map((l) => ({ ...l, pts: l.pts.map((p) => ({ x: idx(p.x), y: p.y })) }));
}
const axisFmt = (k: K) => (v: number) => (k.unit === "percent" ? nf(0, 1).format(v) + "%" : k.unit === "score" || k.unit === "index" ? nf(0, 2).format(v) : fvText(k.metric, k.unit, v));
const chartSpec = (k: K, series: Ser[]) => (): ShareSpec => {
  const xi = xIndex(series);
  const lab = xi.labels.filter(Boolean);
  return {
    id: kebab(k.label) + "-trend",
    title: `${k.label}, England`,
    headline: kpiHead(k),
    topic: "Schools in England",
    date: lab.length > 1 ? `${lab[0]} to ${lab[lab.length - 1]}` : k.period || undefined,
    subtitle: "Axis does not start at zero",
    change: kpiPill(k),
    lines: indexLines(seriesLines(series, (v) => fvText(k.metric, k.unit, v), false), xi.idx),
    xLabels: xi.labels,
    yFmt: axisFmt(k),
    yAuto: true,
    foot: edSrc(k.source),
  };
};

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

const INT_PCT = new Set(["ed_ks2_rwm", "ed_phonics", "ed_engmath5"]);

function fv(metric: string, unit: string, v: number): { pre: string; n: string; suf: string } {
  switch (unit) {
    case "count": return { pre: "", n: fmt(v), suf: "" };
    case "percent": return { pre: "", n: (INT_PCT.has(metric) ? nf(0, 0) : nf(1, 1)).format(v), suf: "%" };
    case "score": return { pre: "", n: nf(1, 1).format(v), suf: "" };
    case "index": return { pre: "", n: nf(2, 2).format(v), suf: "" };
    case "pupils": case "ratio": return { pre: "", n: nf(1, 1).format(v), suf: "" };
    case "gbp_bn": return { pre: "£", n: nf(0, 1).format(v), suf: "bn" };
    case "gbp": return { pre: "£", n: fmt(v), suf: "" };
    default: return { pre: "", n: nf(0, 2).format(v), suf: "" };
  }
}
const fvText = (metric: string, unit: string, v: number) => {
  const x = fv(metric, unit, v);
  return x.pre + x.n + x.suf;
};
function fd(metric: string, unit: string, c: number): string {
  const a = Math.abs(c);
  switch (unit) {
    case "count": return fmt(a);
    case "percent": return (INT_PCT.has(metric) ? nf(0, 0) : nf(1, 1)).format(a) + (a === 1 ? " pt" : " pts");
    case "index": return nf(2, 2).format(a);
    case "gbp_bn": return "£" + nf(1, 1).format(a) + "bn";
    case "gbp": return "£" + fmt(a);
    default: return nf(1, 1).format(a);
  }
}

type K = { metric: string; group: string; label: string; value: number | null; unit: string; prev: number | null; change: number | null; period: string; prevPeriod: string; source: string; url: string; note: string; sort: number };
const mapK = (f: any): K => ({
  metric: String(f.metric ?? "").trim(), group: String(f.group ?? "").trim(), label: String(f.label ?? "").trim(), value: toNum(f.value),
  unit: String(f.unit ?? "").trim(), prev: toNum(f.prev), change: toNum(f.change), period: String(f.period ?? "").trim(),
  prevPeriod: String(f.prevPeriod ?? "").trim(), source: String(f.source ?? "").trim(), url: String(f.url ?? "").trim(),
  note: String(f.note ?? "").trim(), sort: toNum(f.sort) ?? 0,
});

function Delta({ k }: { k: K }) {
  if (k.change === null || k.value === null) return <p className="mt-2 h-4" />;
  const dir = Math.abs(k.change) < 1e-9 ? 0 : k.change > 0 ? 1 : -1;
  return (
    <p className="mt-2 text-[13px] font-medium text-muted-foreground">
      <span className="text-xs">{dir > 0 ? "▲" : dir < 0 ? "▼" : "•"} </span>
      {dir === 0 ? "No change" : fd(k.metric, k.unit, k.change)}
      {k.prevPeriod && dir !== 0 ? <span className="font-normal"> vs {k.prevPeriod}</span> : null}
    </p>
  );
}

function Big({ k, size = "text-4xl" }: { k: K; size?: string }) {
  if (k.value === null) return null;
  const x = fv(k.metric, k.unit, k.value);
  return (
    <p className={"font-bold leading-none tracking-tight tabular-nums " + size}>
      {x.pre}
      {x.n}
      {x.suf ? <span className="text-xl font-semibold text-muted-foreground">{x.suf}</span> : null}
    </p>
  );
}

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

function SourceLine({ k }: { k: K }) {
  return (
    <BrandStrip pad="p5s" compact><div className="flex items-center justify-between gap-2 min-w-0">
      <p className="min-w-0">
        {k.period}
        {k.source ? " · " : ""}
        {k.url ? (
          <a href={k.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{k.source.replace("Department for Education, ", "DfE, ")}</a>
        ) : (
          k.source
        )}
      </p>
    </div></BrandStrip>
  );
}

function StatCard({ k, lead }: { k: K; lead?: boolean }) {
  return (
    <div data-share-id={kebab(k.label)} className={"flex h-full flex-col justify-between rounded-[22px] border border-t-4 bg-card p-5 text-card-foreground shadow-sm" + (lead ? " c10-lead" : "")} style={{ borderTopColor: colFor(k.metric) }}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{k.label}</p>
          <div className="-mr-2 -mt-2">
            <ShareMenu spec={statSpec(k)} />
          </div>
        </div>
        <div className="mt-2.5"><Big k={k} /></div>
        <Delta k={k} />
        {k.note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{k.note}</p> : null}
      </div>
      <SourceLine k={k} />
    </div>
  );
}

type TP = { x: number; label: string; v: number };
type Ser = { name: string; pts: TP[]; muted?: boolean };

function niceStep(raw: number) {
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

function LineChart({ series, fmtTick, fmtTip, label, height = 210 }: { series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; label: string; height?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.pts);
  if (all.length < 2) return <p className="py-8 text-center text-sm text-muted-foreground">Not enough data to chart.</p>;
  const W = 520, H = height, L = 66, R = 14, T = 14, B = 28;
  const xs = all.map((p) => p.x);
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const vmin = Math.min(...all.map((p) => p.v)), vmax = Math.max(...all.map((p) => p.v));
  const pad = (vmax - vmin) * 0.18 || Math.abs(vmax) * 0.05 || 1;
  const lo0 = vmin - pad, hi0 = vmax + pad;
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
  const segs = (pts: TP[]) => {
    const out: TP[][] = [];
    pts.forEach((p, i) => { if (i === 0 || p.x - pts[i - 1].x > 1.5) out.push([p]); else out[out.length - 1].push(p); });
    return out;
  };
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
          const sg = segs(s.pts);
          const cls = s.muted ? "stroke-muted-foreground" : "";
          const col = s.muted ? undefined : colFor(label);
          return (
            <g key={s.name}>
              {sg.map((seg, i) => (
                <g key={i}>
                  {i > 0 ? <line x1={x(sg[i - 1][sg[i - 1].length - 1].x)} y1={y(sg[i - 1][sg[i - 1].length - 1].v)} x2={x(seg[0].x)} y2={y(seg[0].v)} className={cls} stroke={col} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.6} />
                    : null}
                  <path d={seg.map((p, j) => (j ? "L" : "M") + x(p.x).toFixed(1) + " " + y(p.v).toFixed(1)).join(" ")} fill="none" className={cls} stroke={col} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                </g>
              ))}
              {s.pts.map((p) => <circle key={p.x} cx={x(p.x)} cy={y(p.v)} r={2.5} className={s.muted ? "fill-muted-foreground" : undefined} fill={s.muted ? undefined : colFor(label)} />)}
              <circle cx={x(s.pts[s.pts.length - 1].x)} cy={y(s.pts[s.pts.length - 1].v)} r={4.5} className={s.muted ? "fill-muted-foreground" : undefined} fill={s.muted ? undefined : colFor(label)} />
            </g>
          );
        })}
        {hx !== null && <line x1={x(hx)} x2={x(hx)} y1={T} y2={H - B} className="stroke-muted-foreground" strokeDasharray="3 3" />}
      </svg>
      {hx !== null && (
        <div
          className="pointer-events-none absolute top-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-md"
          style={{ left: Math.min(Math.max((x(hx) / W) * 100, 16), 84) + "%", transform: "translateX(-50%)" }}
        >
          <p className="font-semibold">{uniq[hover as number][1]}</p>
          {series.map((s) => {
            const p = s.pts.find((pp) => pp.x === hx);
            return p ? (
              <p key={s.name} className="tabular-nums">
                {series.length > 1 ? s.name + ": " : ""}
                {fmtTip(p.v)}
              </p>
            ) : null;
          })}
        </div>
      )}
    </div>
  );
}

function ChartCard({ k, series, extra, height }: { k: K; series: Ser[]; extra?: React.ReactNode; height?: number }) {
  return (
    <div data-share-id={kebab(k.label) + "-trend"} className="flex h-full flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={topBar(colFor(k.label + " over time"))}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{k.label}, England</p>
        <div className="-mr-2 -mt-2">
          <ShareMenu spec={chartSpec(k, series)} />
        </div>
      </div>
      <div className="mt-2.5 flex items-end gap-4">
        <Big k={k} size="text-3xl" />
        <div className="pb-0.5"><Delta k={k} /></div>
      </div>
      {extra}
      <div className="mt-3 flex-1">
        <LineChart series={series} fmtTick={(v) => fvText(k.metric, k.unit, v)} fmtTip={(v) => fvText(k.metric, k.unit, v)} label={k.label + " over time"} height={height} />
      </div>
      <SourceLine k={k} />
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

type P = { subject: string; score: number; oecd: number; diff: number | null; prevScore: number | null; change: number | null; rank: string; top: string; topScore: number | null; period: string; source: string; url: string; note: string };

function PisaRow({ p, lo, hi }: { p: P; lo: number; hi: number }) {
  const pos = (v: number) => ((v - lo) / (hi - lo)) * 100;
  return (
    <div className="grid gap-3 md:grid-cols-[150px_1fr_240px] md:items-center">
      <div>
        <p className="font-semibold">{p.subject}</p>
        <p className="text-xs text-muted-foreground">{p.rank ? "Ranked " + p.rank : ""}</p>
      </div>
      <div className="relative h-10">
        <div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-muted" />
        <div className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 bg-muted-foreground" style={{ left: pos(p.oecd) + "%" }} title={"OECD average " + p.oecd} />
        <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ring-background" style={{ backgroundColor: "var(--c-s3)", left: pos(p.score) + "%" }} title={"England " + p.score} />
        <span className="absolute top-0 -translate-x-1/2 text-[11px] font-semibold tabular-nums" style={{ left: pos(p.score) + "%" }}>{p.score}</span>
        <span className="absolute bottom-0 -translate-x-1/2 text-[11px] tabular-nums text-muted-foreground" style={{ left: pos(p.oecd) + "%" }}>{p.oecd}</span>
      </div>
      <div className="text-sm">
        <p className="tabular-nums">
          <span className="font-semibold">{p.diff !== null ? (p.diff > 0 ? "+" : "") + p.diff : ""}</span>
          <span className="text-muted-foreground"> points vs OECD average</span>
        </p>
        {p.change !== null && p.prevScore !== null ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            {p.change === 0 ? "Unchanged" : (p.change > 0 ? "Up " : "Down ") + Math.abs(p.change) + (Math.abs(p.change) === 1 ? " point" : " points")} since 2022 ({p.prevScore})
          </p>
        ) : null}
        {p.top && p.topScore !== null ? <p className="text-xs text-muted-foreground">Highest: {p.top}, {p.topScore}</p> : null}
      </div>
    </div>
  );
}

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Schools in England" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Section subtitle",
    initialValue: "Pupils, results, attendance, teachers and funding in England's schools, from the Department for Education's official statistics.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Sources: Department for Education, Explore education statistics (schools, pupils and their characteristics; special educational needs; key stage 2 and key stage 4 performance; phonics screening check; pupil absence; school workforce; school funding statistics) and the DfE's PISA 2025 national report for England. Education is a devolved matter: these figures cover England only. Gaps in a line are years with no comparable published figure; GCSE results for 2019/20 and 2020/21 were based on teacher-assessed grades and are not comparable with other years. Absence figures are for the full 2024/25 school year, the latest in the DfE's data feed. Disadvantaged pupils are those eligible for free school meals in the last six years or looked after by a local authority. Teacher and funding figures are taken from the DfE's published releases and are updated by hand when a new release appears.",
  });

  const kQ = useAll(useRecords({ from: ds.kpis, select: kpiSelect, count: 100 }));
  const tQ = useAll(useRecords({ from: ds.trend, select: trendSelect, count: 100 }));
  const sQ = useAll(useRecords({ from: ds.sourced, select: kpiSelect, count: 100 }));
  const pQ = useAll(useRecords({ from: ds.pisa, select: pisaSelect, count: 100 }));

  const loading = ![kQ, tQ, sQ, pQ].every((x) => x.ready || x.failed);
  const failed = kQ.failed;

  const kpis = useMemo(() => kQ.rows.map(mapK).filter((k) => k.metric && k.value !== null).sort((a, b) => a.sort - b.sort), [kQ.rows]);
  const sourced = useMemo(() => sQ.rows.map(mapK).filter((k) => k.metric && k.value !== null).sort((a, b) => a.sort - b.sort), [sQ.rows]);
  const kp = (id: string) => kpis.find((k) => k.metric === id);
  const sp = (id: string) => sourced.find((k) => k.metric === id);

  const trend = useMemo(() => {
    const m: Record<string, TP[]> = {};
    tQ.rows.forEach((f) => {
      const s = String(f.series ?? "").trim();
      const x = toNum(f.sort), v = toNum(f.value);
      if (!s || x === null || v === null) return;
      (m[s] = m[s] || []).push({ x, label: String(f.period ?? "").trim(), v });
    });
    Object.keys(m).forEach((s) => m[s].sort((a, b) => a.x - b.x));
    return m;
  }, [tQ.rows]);
  const ser = (id: string, name: string, muted?: boolean): Ser => ({ name, pts: trend[id] ?? [], muted });

  const pisa: P[] = useMemo(
    () =>
      pQ.rows
        .map((f) => ({
          subject: String(f.subject ?? "").trim(), score: toNum(f.score) as number, oecd: toNum(f.oecd) as number, diff: toNum(f.diff),
          prevScore: toNum(f.prevScore), change: toNum(f.change), rank: String(f.rank ?? "").trim(), top: String(f.top ?? "").trim(),
          topScore: toNum(f.topScore), period: String(f.period ?? "").trim(), source: String(f.source ?? "").trim(), url: String(f.url ?? "").trim(), note: String(f.note ?? "").trim(),
        }))
        .filter((p) => p.subject && p.score !== null && p.oecd !== null),
    [pQ.rows]
  );

  const pupils = kp("ed_pupils"), schools = kp("ed_schools"), fsm = kp("ed_fsm");
  const cPri = kp("ed_class_primary"), cSec = kp("ed_class_secondary");
  const ks2 = kp("ed_ks2_rwm"), phon = kp("ed_phonics"), a8 = kp("ed_a8"), em5 = kp("ed_engmath5");
  const a8d = kp("ed_a8_disadvantaged"), a8o = kp("ed_a8_other"), gap = kp("ed_ks4_gap");
  const absO = kp("ed_abs_overall"), absP = kp("ed_abs_persistent");
  const ehc = kp("ed_ehc"), sen = kp("ed_sen_support");
  const a8gap = a8d && a8o && a8d.value !== null && a8o.value !== null && a8d.period === a8o.period ? Math.round(((a8o.value as number) - (a8d.value as number)) * 10) / 10 : null;
  const pLo = pisa.length ? Math.floor((Math.min(...pisa.map((p) => Math.min(p.score, p.oecd))) - 40) / 10) * 10 : 400;
  const pHi = pisa.length ? Math.ceil((Math.max(...pisa.map((p) => Math.max(p.score, p.oecd))) + 40) / 10) * 10 : 600;
  const pisaMeta = pisa[0];

  const specClass = (): ShareSpec => ({
    id: "class-size",
    title: "Average class size, England",
    headline:
      cPri && cSec && cPri.value !== null && cSec.value !== null
        ? fitH(`Average class size: ${fvText(cPri.metric, cPri.unit, cPri.value)} pupils in primary, ${fvText(cSec.metric, cSec.unit, cSec.value)} in secondary`)
        : undefined,
    topic: "Schools in England",
    date: cPri?.period || undefined,
    subtitle: [cPri ? "Primary: " + (kpiNote(cPri) ?? "") : "", cSec ? "Secondary: " + (kpiNote(cSec) ?? "") : ""].filter((s) => s && !/: $/.test(s)).join(" "),
    bars: [cPri, cSec]
      .map((k, i) => (k && k.value !== null ? { label: i === 0 ? "Primary" : "Secondary", value: k.value, text: fvText(k.metric, k.unit, k.value) } : null))
      .filter((b): b is ShareBar => b !== null),
    foot: edSrc(cPri?.source ?? ""),
  });
  const specA8 = (): ShareSpec => {
    const ss = [ser("ed_a8_other", "Other pupils", true), ser("ed_a8_disadvantaged", "Disadvantaged pupils")];
    const xi = xIndex(ss);
    return {
      id: "attainment-gap",
      title: "GCSE Attainment 8 score, England: disadvantaged and other pupils",
      headline: a8gap !== null && a8o ? fitH(`The Attainment 8 gap between disadvantaged and other pupils is ${nf(1, 1).format(a8gap)} points`) : undefined,
      topic: "Schools in England",
      date: a8o?.period || undefined,
      subtitle:
        a8o && a8d && a8o.value !== null && a8d.value !== null
          ? `Other pupils ${nf(1, 1).format(a8o.value)}, disadvantaged pupils ${nf(1, 1).format(a8d.value)}. Axis does not start at zero`
          : undefined,
      lines: indexLines(seriesLines(ss, (v) => nf(1, 1).format(v), true), xi.idx),
      xLabels: xi.labels,
      yFmt: (v) => nf(0, 0).format(v),
      yAuto: true,
      foot: edSrc(a8d?.source ?? ""),
    };
  };
  const specSen = (): ShareSpec => {
    const ss = [ser("ed_sen_support", "SEN support", true), ser("ed_ehc", "EHC plan")];
    const xi = xIndex(ss);
    return {
      id: "sen-trend",
      title: "Pupils with special educational needs, England",
      headline:
        ehc && sen && ehc.value !== null && sen.value !== null
          ? fitH(`${fvText(sen.metric, sen.unit, sen.value)} of pupils have SEN support and ${fvText(ehc.metric, ehc.unit, ehc.value)} have an EHC plan`)
          : undefined,
      topic: "Schools in England",
      date: ehc?.period || undefined,
      subtitle: "Share of pupils with SEN support (no EHC plan) and with an education, health and care plan",
      lines: indexLines(seriesLines(ss, (v) => nf(1, 1).format(v) + "%", true), xi.idx),
      xLabels: xi.labels,
      yFmt: (v) => nf(0, 1).format(v) + "%",
      foot: edSrc(ehc?.source ?? ""),
    };
  };
  const specPisa = (): ShareSpec => {
    const above = pisa.filter((p) => p.score > p.oecd).length;
    return {
      id: "pisa",
      title: "England vs OECD average, PISA 2025",
      headline: pisa.length ? fitH(`England scored above the OECD average in ${above} of ${pisa.length} subjects`) : undefined,
      topic: "Schools in England",
      date: pisaMeta?.period || "PISA 2025",
      subtitle: "Scores of 15-year-olds in England",
      table: {
        head: ["Subject", "England", "OECD average", "Difference"],
        rows: pisa.map((p) => [p.subject, String(p.score), String(p.oecd), p.score - p.oecd > 0 ? "+" + (p.score - p.oecd) : String(p.score - p.oecd)]),
      },
      foot: pisaMeta?.source ? edSrc(pisaMeta.source) : "Source: DfE · PISA 2025 national report for England",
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
      <div className="content space-y-10">
        <div>
          <style>{C10_CSS}</style>
          <Eyebrow>Education and schools</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
            </div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        )}

        {!loading && failed && (
          <p className="rounded-xl border p-6 text-center text-muted-foreground">The latest figures couldn't be loaded. Please refresh the page.</p>
        )}

        {!loading && !failed && (
          <>
            <Section title="Pupils and Schools" intro="Who is in England's schools, and how that is changing.">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {pupils && <StatCard lead k={pupils} />}
                {schools && <StatCard k={schools} />}
                {fsm && <StatCard k={fsm} />}
                {cPri && cSec && (
                  <div data-share-id="class-size" className="flex h-full flex-col justify-between rounded-[22px] border border-t-4 bg-card p-5 text-card-foreground shadow-sm" style={{ borderTopColor: "var(--c-ink)" }}>
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Average class size</p>
                        <div className="-mr-2 -mt-2">
                          <ShareMenu spec={specClass} />
                        </div>
                      </div>
                      <div className="mt-2.5 grid grid-cols-2 gap-3">
                        <div>
                          <Big k={cPri} size="text-3xl" />
                          <p className="mt-1 text-xs text-muted-foreground">Primary</p>
                          <Delta k={cPri} />
                        </div>
                        <div>
                          <Big k={cSec} size="text-3xl" />
                          <p className="mt-1 text-xs text-muted-foreground">Secondary</p>
                          <Delta k={cSec} />
                        </div>
                      </div>
                    </div>
                    <SourceLine k={cPri} />
                  </div>
                )}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {pupils && <ChartCard k={pupils} series={[ser("ed_pupils", "Pupils")]} />}
                {fsm && <ChartCard k={fsm} series={[ser("ed_fsm", "Eligible for free school meals")]} />}
              </div>
            </Section>

            <Section title="Results" intro="How pupils are doing at key points in school. Each chart shows every year the DfE has published.">
              <div className="grid gap-4 md:grid-cols-2">
                {phon && <ChartCard k={phon} series={[ser("ed_phonics", "Year 1 phonics")]} />}
                {ks2 && <ChartCard k={ks2} series={[ser("ed_ks2_rwm", "Key Stage 2")]} />}
                {em5 && <ChartCard k={em5} series={[ser("ed_engmath5", "GCSE English and maths grade 5+")]} />}
                {a8 && <ChartCard k={a8} series={[ser("ed_a8", "Attainment 8")]} />}
              </div>
            </Section>

            <Section title="The Disadvantage Gap" intro="How far pupils from disadvantaged backgrounds trail their classmates at GCSE.">
              <div className="grid gap-4 md:grid-cols-2">
                {a8d && a8o && (
                  <div data-share-id="attainment-gap" className="flex h-full flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={topBar(colFor(A8_LABEL))}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">GCSE Attainment 8 score, England</p>
                      <div className="-mr-2 -mt-2">
                        <ShareMenu spec={specA8} />
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-end gap-x-6 gap-y-2">
                      <div>
                        <Big k={a8o} size="text-3xl" />
                        <p className="mt-1 text-xs text-muted-foreground">Other pupils</p>
                      </div>
                      <div>
                        <Big k={a8d} size="text-3xl" />
                        <p className="mt-1 text-xs text-muted-foreground">Disadvantaged pupils</p>
                      </div>
                      {a8gap !== null && (
                        <div>
                          <p className="text-3xl font-bold leading-none tabular-nums">{nf(1, 1).format(a8gap)}</p>
                          <p className="mt-1 text-xs text-muted-foreground">Point gap, {a8o.period}</p>
                        </div>
                      )}
                    </div>
                    <div className="mt-3 flex-1">
                      <LineChart
                        series={[ser("ed_a8_other", "Other pupils", true), ser("ed_a8_disadvantaged", "Disadvantaged pupils")]}
                        fmtTick={(v) => nf(0, 0).format(v)}
                        fmtTip={(v) => nf(1, 1).format(v)}
                        label={A8_LABEL}
                      />
                    </div>
                    <div className="mt-2 flex gap-4 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 bg-muted-foreground" />Other pupils</span>
                      <span className="flex items-center gap-1.5"><span className="inline-block h-1 w-4 rounded" style={{ backgroundColor: colFor(A8_LABEL) }} />Disadvantaged pupils</span>
                    </div>
                    <SourceLine k={a8d} />
                  </div>
                )}
                {gap && <ChartCard k={gap} series={[ser("ed_ks4_gap", "Disadvantage gap index")]} extra={gap.note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{gap.note}</p> : null} />}
              </div>
            </Section>

            <Section title="Attendance" intro="How much school pupils miss. Full-year figures, latest 2024/25.">
              <div className="grid gap-4 md:grid-cols-2">
                {absO && <ChartCard k={absO} series={[ser("ed_abs_overall", "Overall absence")]} extra={absO.note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{absO.note}</p> : null} />}
                {absP && <ChartCard k={absP} series={[ser("ed_abs_persistent", "Persistent absence")]} extra={absP.note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{absP.note}</p> : null} />}
              </div>
            </Section>

            <Section title="Special Educational Needs" intro="Pupils with extra support needs, in all schools in England.">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="grid gap-4">
                  {ehc && <StatCard k={ehc} />}
                  {sen && <StatCard k={sen} />}
                </div>
                {ehc && sen && (
                  <div data-share-id="sen-trend" className="flex flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm md:col-span-2" style={topBar(colFor(SEN_LABEL))}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Pupils with special educational needs, England</p>
                      <div className="-mr-2 -mt-2">
                        <ShareMenu spec={specSen} />
                      </div>
                    </div>
                    <div className="mt-3 flex-1">
                      <LineChart
                        series={[ser("ed_sen_support", "SEN support", true), ser("ed_ehc", "EHC plan")]}
                        fmtTick={(v) => nf(0, 0).format(v) + "%"}
                        fmtTip={(v) => nf(1, 1).format(v) + "%"}
                        label={SEN_LABEL}
                        height={250}
                      />
                    </div>
                    <div className="mt-2 flex gap-4 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 bg-muted-foreground" />SEN support (no EHC plan)</span>
                      <span className="flex items-center gap-1.5"><span className="inline-block h-1 w-4 rounded" style={{ backgroundColor: colFor(SEN_LABEL) }} />Education, health and care plan</span>
                    </div>
                    <SourceLine k={ehc} />
                  </div>
                )}
              </div>
            </Section>

            {sourced.length > 0 && (
              <Section title="Teachers and Funding" intro="The size of the school workforce and what is spent on schools.">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {["ed_teachers", "ed_ptr", "ed_vacancies", "ed_tas", "ed_core_budget", "ed_per_pupil"].map((id) => {
                    const k = sp(id);
                    return k ? <StatCard key={id} k={k} /> : null;
                  })}
                </div>
              </Section>
            )}

            {pisa.length > 0 && (
              <Section title="How England Compares Internationally" intro="PISA tests 15-year-olds in reading, maths and science across the world, every three years. England's scores in PISA 2025, against the average for OECD countries.">
                <div className="flex flex-col space-y-6 rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm md:p-6" style={topBar("var(--c-ink)")}>
                  <CardHead title="England vs OECD average, PISA 2025" id="pisa" share={specPisa} />
                  {pisa.map((p) => <PisaRow key={p.subject} p={p} lo={pLo} hi={pHi} />)}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t pt-3 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: "var(--c-s3)" }} />England</span>
                    <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-0.5 bg-muted-foreground" />OECD average</span>
                    <span>Scale {pLo} to {pHi}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    England only: the OECD reports Scotland, Wales and Northern Ireland separately. Rankings are among all participating countries and economies; small gaps between countries are not statistically significant, so treat the order as approximate.
                    {pisaMeta?.url ? (
                      <>
                        {" "}Source: <a href={pisaMeta.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{pisaMeta.source}</a>.
                      </>
                    ) : null}
                  </p>
                  <BrandStrip pad="p5" />
                </div>
              </Section>
            )}

            <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
              <CardHead title="What these terms mean" />
              <ExpandInfo q="What is the 'expected standard' at Key Stage 2?">
                At the end of primary school (Year 6, age 10 to 11) pupils take national tests in reading and maths and are assessed in writing. Meeting the expected standard in all three means a pupil is ready for secondary school work. The figure is the share of pupils who reach it in all three.
              </ExpandInfo>
              <ExpandInfo q="What is Attainment 8?">
                A single score for a pupil's GCSE results across eight subjects, with English and maths counted twice. A grade 9 is worth 9 points and a grade 1 is worth 1, so an average of about 45 is roughly a grade 4.5 per subject.
              </ExpandInfo>
              <ExpandInfo q="Who counts as disadvantaged?">
                Pupils who have been eligible for free school meals at any point in the last six years, or who are or have been in local authority care. The gap shows how far behind their classmates they are by the end of secondary school.
              </ExpandInfo>
              <ExpandInfo q="What is persistent absence?">
                A pupil is persistently absent if they miss 10% or more of their school sessions, roughly one day every two weeks. It includes both authorised absence, such as illness, and unauthorised absence.
              </ExpandInfo>
              <ExpandInfo q="What is the difference between SEN support and an EHC plan?">
                SEN support is extra help arranged by the school. An education, health and care (EHC) plan is a legal document from the council for children with more complex needs, setting out the support they must receive. Councils pay for much of this, which is why it shows up in council budgets.
              </ExpandInfo>
              <ExpandInfo q="Why England only?">
                Education is run separately in Scotland, Wales and Northern Ireland, each with its own exams, inspections and statistics, so their figures are not directly comparable with England's.
              </ExpandInfo>
              <p className="pt-3 text-sm text-muted-foreground">
                See what your council spends on education in the <a href="/councils" className={LINK}>Council Directory</a>, compare areas in <a href="/regional-profiles-page" className={LINK}>Regional Profiles</a>, and see total education spending on the <a href="/spending-page" className={LINK}>Spending page</a>.
              </p>
              <BrandStrip pad="p5" />
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">{footnote}</p>
          </>
        )}
      </div>
    </div>
  );
}
