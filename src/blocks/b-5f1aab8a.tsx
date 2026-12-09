import { useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Search, ChevronDown, ExternalLink, Info, Share2, Link2, Image as ImageIcon } from "lucide-react";
import { format } from "date-fns";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

const select = q.select({
  name: "Project",
  dept: "Department",
  code: "Dept Code",
  cat: "Category",
  rating: "Rating",
  ratingNote: "Rating Note",
  wlc: "Whole Life Cost (£m)",
  costNote: "Cost Note",
  ben: "Benefits (£m)",
  start: "Start Date",
  schedNote: "Schedule Note",
  fyb: "Year Baseline (£m)",
  fyf: "Year Forecast (£m)",
  sro: "SRO",
  desc: "Description",
  ratingText: "Rating Commentary",
  schedText: "Schedule Narrative",
  costText: "Cost Narrative",
  report: "Report",
  published: "Published",
  source: "Source",
});

const LINK = "font-medium text-foreground underline underline-offset-2";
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
const SHARE_TOPIC = "Major projects";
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

// The small site tag on each card was removed; share images carry the brand instead.
function Brand() {
  return null;
}
function CardHead({ title, share }: { title: string; share?: () => ShareSpec }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="flex items-center gap-1">
        <Brand />
        {share ? <div className="-my-2 -mr-2"><ShareMenu spec={share} /></div> : null}
      </div>
    </div>
  );
}
function SrcFoot({ url }: { url: string }) {
  return (
    <BrandStrip pad="p5s" compact><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
      {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="max-w-full underline underline-offset-2 hover:text-foreground">NISTA Major Projects data, 2025-26</a> : <span>NISTA Major Projects data, 2025-26</span>}
    </div></BrandStrip>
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
const nf = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const fm = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1000) return "£" + (a / 1000).toFixed(a >= 10000 ? 1 : 2) + "bn";
  if (a >= 10) return "£" + nf.format(Math.round(a)) + "m";
  return "£" + a.toFixed(1) + "m";
};

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const s = String(v).replace(/[£,\s]/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return parseFloat(s);
}
function toDate(v: unknown): Date | null {
  if (!v) return null;
  const s = String(v).trim();
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

const RATING_ORDER = ["Green", "Amber/Green", "Amber", "Amber/Red", "Red", "Unachievable", "Exempt", "Not yet rated", "Not rated"];
const RATING_BG: Record<string, string> = {
  Green: "bg-[var(--c-ink)]",
  "Amber/Green": "bg-[var(--c-s2)]",
  Amber: "bg-[#B54708]",
  "Amber/Red": "bg-[var(--c-signal-text)]",
  Red: "bg-[var(--c-warn)]",
  Unachievable: "bg-[#7A1A12]",
  Exempt: "bg-[var(--c-comp)]",
  "Not yet rated": "bg-[var(--c-line)]",
  "Not rated": "bg-[var(--c-line)]",
};
const RATING_PILL: Record<string, string> = {
  Green: "bg-[var(--c-raised)] text-[var(--c-ink)] dark:bg-white/10 dark:text-[var(--c-comp)]",
  "Amber/Green": "bg-[var(--c-raised)] text-[#3E5C4C] dark:bg-white/10 dark:text-[var(--c-comp)]",
  Amber: "bg-[var(--c-raised)] text-[var(--c-signal-text)] dark:bg-white/10 dark:text-[var(--c-raised)]",
  "Amber/Red": "bg-[var(--c-raised)] text-[var(--c-signal-text)] dark:bg-white/10 dark:text-[var(--c-raised)]",
  Red: "bg-[var(--c-raised)] text-[var(--c-warn)] dark:bg-white/10 dark:text-[var(--c-raised)]",
  Unachievable: "bg-[var(--c-raised)] text-[#7A1A12] dark:bg-white/10 dark:text-[var(--c-raised)]",
  Exempt: "bg-[var(--c-raised)] text-[var(--c-muted)] dark:bg-white/10 dark:text-[var(--c-line)]",
  "Not yet rated": "bg-[var(--c-raised)] text-[var(--c-muted)] dark:bg-white/10 dark:text-[var(--c-line)]",
  "Not rated": "bg-[var(--c-raised)] text-[var(--c-muted)] dark:bg-white/10 dark:text-[var(--c-line)]",
};
const rBg = (r: string) => RATING_BG[r] ?? "bg-[var(--c-line)]";
const rPill = (r: string) => RATING_PILL[r] ?? RATING_PILL.Exempt;

// Narratives that are just a withheld notice
const withheld = (t: string) => /^(exempt under|the gmpp project is still)/i.test(t.trim());

type Row = {
  key: string;
  name: string;
  dept: string;
  code: string;
  cat: string;
  rating: string;
  ratingNote: string;
  wlc: number | null;
  costNote: string;
  ben: number | null;
  start: Date | null;
  schedNote: string;
  fyb: number | null;
  fyf: number | null;
  sro: string;
  desc: string;
  ratingText: string;
  schedText: string;
  costText: string;
};

type SortKey = "cost" | "name" | "rating";
const PAGE = 20;

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Title", initialValue: "The Government's Biggest Projects, and How They Are Going" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Subtitle",
    initialValue:
      "Every project in the Government Major Projects Portfolio (GMPP): what it is, who is responsible, what it costs and how confident the government is that it will be delivered. Official data from the National Infrastructure and Service Transformation Authority (NISTA).",
  });
  const headlineTotal = useTextSetting({ name: "headline-total", label: "Official total whole-life cost", initialValue: "£924.2bn" });
  const headlineNote = useTextSetting({
    name: "headline-note",
    label: "Official total note",
    initialValue:
      "NISTA's official total for the whole portfolio. It includes projects whose individual costs are withheld from the published data, so it is larger than the sum of the costs shown below.",
  });
  const redNote = useTextSetting({ name: "red-note", label: "Red projects note", initialValue: "Up 3 on the previous year (NISTA)" });
  const ratingGuide = useTextSetting({
    name: "rating-guide",
    label: "Rating guide",
    initialValue:
      "Each project gets a Delivery Confidence Assessment. Green: delivery on time and to budget appears highly likely. Amber: delivery looks feasible, but there are issues that need management attention. Red: major issues are not yet resolved and delivery is at significant risk. NISTA stresses that a red rating does not mean failure. Some ratings are withheld (exempt) for security or commercial reasons.",
  });
  const resetNote = useTextSetting({
    name: "reset-note",
    label: "Portfolio reset note",
    initialValue:
      "From 1 April 2026 the portfolio was reset to a shorter list of about 80 nationally significant projects, and HS2, Sizewell C and Dreadnought were classed as 'mega projects'. The figures here describe the 189 projects in the portfolio at the end of March 2026.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Source: NISTA Major Projects Annual Report 2025-26 data (published 13 July 2026; position at the end of March 2026), loaded directly from GOV.UK. Money is in £ millions in 2024/25 real prices, so it is not directly comparable with earlier reports. Whole-life cost is the departmentally agreed total cost over the life of the project. Where a department withholds a figure, it is shown as 'not published' and left out of totals. Ratings are snapshots of delivery risk, not final judgements.",
  });

  const { data, status, hasNextPage, fetchNextPage, isFetchingNextPage } = useRecords({ select, count: 100 });
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [data, hasNextPage, isFetchingNextPage]);

  const [term, setTerm] = useState("");
  const [fDept, setFDept] = useState("all");
  const [fRating, setFRating] = useState("all");
  const [fCat, setFCat] = useState("all");
  const [sort, setSort] = useState<SortKey>("cost");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);

  const rows: Row[] = useMemo(
    () =>
      (data?.pages.flatMap((p) => p.items) ?? [])
        .map((item: any, i: number) => {
          const f = item.fields as any;
          const s = (v: unknown) => String(v ?? "").trim();
          return {
            key: String(item.id ?? i),
            name: s(f.name),
            dept: s(f.dept),
            code: s(f.code),
            cat: s(f.cat),
            rating: s(f.rating) || "Not rated",
            ratingNote: s(f.ratingNote),
            wlc: num(f.wlc),
            costNote: s(f.costNote),
            ben: num(f.ben),
            start: toDate(f.start),
            schedNote: s(f.schedNote),
            fyb: num(f.fyb),
            fyf: num(f.fyf),
            sro: s(f.sro),
            desc: s(f.desc),
            ratingText: s(f.ratingText),
            schedText: s(f.schedText),
            costText: s(f.costText),
          } as Row;
        })
        .filter((r: Row) => r.name) as Row[],
    [data]
  );

  const meta = useMemo(() => {
    const f = (data?.pages.flatMap((p) => p.items) ?? [])[0]?.fields as any;
    return { report: String(f?.report ?? ""), published: toDate(f?.published), source: String(f?.source ?? "") };
  }, [data]);

  const loading = status === "pending" || hasNextPage || isFetchingNextPage;

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    rows.forEach((r) => (c[r.rating] = (c[r.rating] ?? 0) + 1));
    return c;
  }, [rows]);
  const withCost = rows.filter((r) => r.wlc !== null);
  const costTotal = withCost.reduce((s, r) => s + (r.wlc as number), 0);
  const noCost = rows.length - withCost.length;
  const both = rows.filter((r) => r.fyb !== null && r.fyf !== null);
  const fybSum = both.reduce((s, r) => s + (r.fyb as number), 0);
  const fyfSum = both.reduce((s, r) => s + (r.fyf as number), 0);
  const ratedOther = rows.length - (counts.Green ?? 0) - (counts.Amber ?? 0) - (counts.Red ?? 0);
  const pctOf = (n: number) => (rows.length ? Math.round((n / rows.length) * 100) + "%" : "–");

  const depts = useMemo(() => {
    const m: Record<string, { dept: string; n: number; cost: number; byRating: Record<string, number> }> = {};
    rows.forEach((r) => {
      const d = (m[r.dept] ??= { dept: r.dept, n: 0, cost: 0, byRating: {} });
      d.n++;
      d.cost += r.wlc ?? 0;
      d.byRating[r.rating] = (d.byRating[r.rating] ?? 0) + 1;
    });
    return Object.values(m).sort((a, b) => b.n - a.n || b.cost - a.cost);
  }, [rows]);
  const deptMax = Math.max(1, ...depts.map((d) => d.n));

  const cats = useMemo(() => Array.from(new Set(rows.map((r) => r.cat).filter(Boolean))).sort(), [rows]);
  const ratingsPresent = RATING_ORDER.filter((r) => counts[r]);

  const biggest = useMemo(() => [...withCost].sort((a, b) => (b.wlc as number) - (a.wlc as number)).slice(0, 12), [rows]);
  const biggestMax = Math.max(1, ...biggest.map((r) => r.wlc as number));

  const filtered = useMemo(() => {
    const t = term.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (fDept !== "all" && r.dept !== fDept) return false;
      if (fRating !== "all" && r.rating !== fRating) return false;
      if (fCat !== "all" && r.cat !== fCat) return false;
      if (!t) return true;
      return (r.name + " " + r.dept + " " + r.sro + " " + r.cat + " " + r.desc).toLowerCase().includes(t);
    });
    return list.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "rating") {
        const d = RATING_ORDER.indexOf(b.rating) - RATING_ORDER.indexOf(a.rating);
        return d || (b.wlc ?? -1) - (a.wlc ?? -1);
      }
      return (b.wlc ?? -1) - (a.wlc ?? -1) || a.name.localeCompare(b.name);
    });
  }, [rows, term, fDept, fRating, fCat, sort]);

  useEffect(() => {
    setShown(PAGE);
    setOpen(null);
  }, [term, fDept, fRating, fCat, sort]);

  const jumpToDept = (d: string) => {
    setFDept(d);
    setTimeout(() => document.getElementById("gmpp-explorer")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const cards = [
    { l: "Projects in the portfolio", v: String(rows.length), s: (meta.report ? meta.report + " report" : "Annual report") + ", position at end of March 2026" },
    { l: "Official total whole-life cost", v: headlineTotal, s: fm(costTotal) + " of it traceable to " + withCost.length + " projects" },
    { l: "Rated Red", v: String(counts.Red ?? 0), s: pctOf(counts.Red ?? 0) + " of projects · " + redNote },
    { l: "Rated Green", v: String(counts.Green ?? 0), s: pctOf(counts.Green ?? 0) + " of projects · " + (counts.Amber ?? 0) + " Amber" },
    { l: "Cost not published", v: String(noCost), s: "projects withhold or cannot yet give a cost" },
  ];

  const MP_SRC = "Source: NISTA · Major Projects Annual Report 2025-26 data, end of March 2026";
  const MP_DATE = "End of March 2026";
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const cardHeadline = (l: string): string | undefined => {
    if (!rows.length) return undefined;
    if (l === "Projects in the portfolio") return `There were ${rows.length} projects in the Government Major Projects Portfolio`;
    if (l === "Official total whole-life cost") return headlineTotal ? `The major projects portfolio has an official whole-life cost of ${headlineTotal}` : undefined;
    if (l === "Rated Red") return `${counts.Red ?? 0} major projects (${pctOf(counts.Red ?? 0)}) were rated Red for delivery confidence`;
    if (l === "Rated Green") return `${counts.Green ?? 0} major projects (${pctOf(counts.Green ?? 0)}) were rated Green for delivery confidence`;
    if (l === "Cost not published") return `${noCost} of ${rows.length} major projects do not publish a whole-life cost`;
    return undefined;
  };
  const specCard = (c: { l: string; v: string; s: string }): ShareSpec => ({
    id: slug(c.l),
    title: "UK major projects: " + c.l.toLowerCase(),
    topic: "Major projects",
    date: MP_DATE,
    headline: cardHeadline(c.l),
    subtitle: "Government Major Projects Portfolio",
    figure: c.v,
    figureNote: c.s,
    foot: MP_SRC,
  });
  const topRating = ratingsPresent.reduce<string | null>((a, r) => (a === null || counts[r] > counts[a] ? r : a), null);
  const specRatings = (): ShareSpec => ({
    id: "by-rating",
    title: "UK major projects by delivery rating",
    topic: "Major projects",
    date: MP_DATE,
    headline: topRating && rows.length ? `${topRating} is the most common rating, given to ${counts[topRating]} of ${rows.length} projects` : undefined,
    subtitle: rows.length + " projects in the Government Major Projects Portfolio, end of March 2026",
    bars: ratingsPresent.map((r) => ({ label: r === "Exempt" ? "Exempt (rating withheld)" : r, value: counts[r], text: counts[r] + " (" + pctOf(counts[r]) + ")" })),
    foot: MP_SRC,
  });
  const DEPT_N = 10;
  const specDepts = (): ShareSpec => ({
    id: "by-department",
    title: "UK major projects by department",
    topic: "Major projects",
    date: MP_DATE,
    headline: depts[0] ? `${depts[0].dept} has the most major projects, with ${depts[0].n}` : undefined,
    subtitle: "Number of projects and published whole-life cost" + (depts.length > DEPT_N ? ". The " + DEPT_N + " departments with most projects, of " + depts.length : ""),
    bars: depts.slice(0, DEPT_N).map((d) => ({ label: d.dept, value: d.n, text: d.n + " · " + (d.cost > 0 ? fm(d.cost) : "–") })),
    foot: MP_SRC,
  });
  const specBiggest = (): ShareSpec => ({
    id: "biggest",
    title: "Biggest UK major projects by published cost",
    topic: "Major projects",
    date: MP_DATE,
    headline: biggest[0] ? `${biggest[0].name} has the largest published cost, at ${fm(biggest[0].wlc as number)}` : undefined,
    subtitle: "Whole-life cost, 2024/25 prices. Projects without a single published cost can't appear" + (biggest.length > 10 ? ". Top 10 shown" : ""),
    bars: biggest.slice(0, 10).map((r) => ({ label: r.name, value: r.wlc as number, text: fm(r.wlc as number) })),
    foot: MP_SRC,
  });

  // ---------- Where the Risks Are: Red-rated projects, and projects forecast to spend more than their budget this year ----------
  const [riskOpen, setRiskOpen] = useState<string | null>(null);
  const costLabel = (note: string) => {
    const m = /low £([\d,.]+)m.*high £([\d,.]+)m/i.exec(note || "");
    if (m) return fm(parseFloat(m[1].replace(/,/g, ""))) + " to " + fm(parseFloat(m[2].replace(/,/g, "")));
    if (/planning stage/i.test(note || "")) return "No cost yet (planning stage)";
    return "No cost published";
  };
  const clip = (t: string, n = 700) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, "") + "…" : t);
  const redRows = rows
    .filter((r) => r.rating === "Red")
    .sort((a, b) => (b.wlc ?? -1) - (a.wlc ?? -1));
  const overRows = rows
    .filter((r) => r.fyb !== null && r.fyf !== null && (r.fyb as number) > 0 && (r.fyf as number) - (r.fyb as number) >= 0.05)
    .map((r) => ({ ...r, over: (r.fyf as number) - (r.fyb as number), overPct: (((r.fyf as number) - (r.fyb as number)) / (r.fyb as number)) * 100 }))
    .sort((a, b) => b.over - a.over);
  const overShown = overRows.slice(0, 15);
  const overSum = overRows.reduce((s, r) => s + r.over, 0);
  const redCost = redRows.filter((r) => r.wlc !== null).reduce((s, r) => s + (r.wlc as number), 0);
  const specRed = (): ShareSpec => ({
    id: "red-projects",
    title: "UK major projects rated Red",
    topic: "Major projects",
    date: MP_DATE,
    headline: `${redRows.length} major government projects were rated Red: major problems not yet resolved`,
    subtitle: "Largest by published whole-life cost" + (redRows.length > 10 ? ". Top 10 of " + redRows.length + " shown" : ""),
    bars: redRows.filter((r) => r.wlc !== null).slice(0, 10).map((r) => ({ label: r.name, value: r.wlc as number, text: fm(r.wlc as number) })),
    foot: MP_SRC,
  });
  const specOver = (): ShareSpec => ({
    id: "over-budget",
    title: "Major projects spending more than planned this year",
    topic: "Major projects",
    date: MP_DATE,
    headline: overRows[0] ? `${overRows.length} major projects forecast spending more than their 2025-26 budget, ${fm(overSum)} more in total` : undefined,
    subtitle: "Forecast spending above the year's budget" + (overRows.length > 10 ? ". Top 10 shown" : ""),
    bars: overRows.slice(0, 10).map((r) => ({ label: r.name, value: r.over, text: "+" + fm(r.over) + " (" + r.overPct.toFixed(0) + "%)" })),
    foot: MP_SRC,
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
        <div className="max-w-3xl">
          <style>{C10_CSS}</style>
          <Eyebrow>Major projects</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
        </div>

        {status === "error" && <p className="rounded-xl border p-6 text-center text-muted-foreground">The project data couldn't be loaded. Please refresh the page.</p>}
        {status !== "error" && loading && <Skeleton className="h-96 rounded-2xl" />}

        {status === "success" && !loading && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {cards.map((c, c10i) => (
                <div key={c.l} data-share-id={slug(c.l)} className={"flex min-w-0 flex-col rounded-[22px] border bg-card p-4 shadow-sm" + (c10i === 0 ? " c10-lead" : "")}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">UK major projects: {c.l}</p>
                    <div className="-my-2 -mr-2 shrink-0"><ShareMenu spec={() => specCard(c)} /></div>
                  </div>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-tight">{c.v}</p>
                  <p className="mb-3 mt-0.5 text-xs text-muted-foreground">{c.s}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-t pt-2.5 text-[11px] text-muted-foreground" style={{ marginTop: "auto", paddingTop: "0.625rem" }}>
                    {meta.source ? <a href={meta.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">NISTA</a> : <span>NISTA</span>}
                    <Brand />
                  </div>
                  <BrandStrip pad="p4s" />
                </div>
              ))}
            </div>

            <div className="flex gap-3 rounded-[22px] border bg-muted/40 p-4 text-sm text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-2">
                <p>{headlineNote}</p>
                <p>{resetNote}</p>
              </div>
            </div>

            {/* RATINGS */}
            <section className="space-y-4">
              <div className="max-w-3xl">
                <h3 className="text-xl font-bold tracking-tight">How confident is the government that these will be delivered?</h3>
                <p className="mt-1 text-sm text-muted-foreground">{ratingGuide}</p>
              </div>
              <div data-share-id="by-rating" className="rounded-[22px] border bg-card p-5 shadow-sm">
                <CardHead title="UK major projects by delivery rating" share={specRatings} />
                <div className="flex h-5 overflow-hidden rounded-full bg-muted">
                  {ratingsPresent.map((r) => (
                    <div key={r} className={rBg(r)} style={{ width: (counts[r] / rows.length) * 100 + "%" }} title={r + ": " + counts[r]} />
                  ))}
                </div>
                <ul className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  {ratingsPresent.map((r) => (
                    <li key={r} className="flex items-center justify-between gap-2">
                      <button onClick={() => { setFRating(r); document.getElementById("gmpp-explorer")?.scrollIntoView({ behavior: "smooth" }); }} className="flex items-center gap-2 text-left hover:underline">
                        <span className={"inline-block h-2.5 w-2.5 rounded-full " + rBg(r)} />
                        {r === "Exempt" ? "Exempt (rating withheld)" : r}
                      </button>
                      <span className="tabular-nums font-semibold">
                        {counts[r]} <span className="font-normal text-muted-foreground">({pctOf(counts[r])})</span>
                      </span>
                    </li>
                  ))}
                </ul>
                {both.length > 0 && (
                  <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
                    In-year spending: across the {both.length} projects that report it, departments forecast spending {fm(fyfSum)} in 2025-26 against a baseline of {fm(fybSum)}.
                  </p>
                )}
                <SrcFoot url={meta.source} />
              </div>
            </section>

            {/* BY DEPARTMENT */}
            <section className="space-y-4">
              <div className="max-w-3xl">
                <h3 className="text-xl font-bold tracking-tight">Which Departments Run Them</h3>
                <p className="mt-1 text-sm text-muted-foreground">Number of projects by department, coloured by rating. Costs are the published whole-life costs only. Click a department to see its projects.</p>
              </div>
              <div data-share-id="by-department" className="rounded-[22px] border bg-card p-5 shadow-sm">
                <CardHead title="UK major projects by department" share={specDepts} />
                <ol className="space-y-2.5">
                  {depts.map((d) => (
                    <li key={d.dept}>
                      <button onClick={() => jumpToDept(d.dept)} className="grid w-full grid-cols-[minmax(0,9rem)_1fr_4.5rem] items-center gap-3 text-left text-sm hover:opacity-80 md:grid-cols-[24rem_1fr_6.5rem]">
                        <span className="truncate font-medium" title={d.dept}>
                          {d.dept}
                        </span>
                        <div className="flex h-3 overflow-hidden rounded-full bg-muted" style={{ width: (d.n / deptMax) * 100 + "%", minWidth: "0.75rem" }}>
                          {RATING_ORDER.filter((r) => d.byRating[r]).map((r) => (
                            <div key={r} className={rBg(r)} style={{ width: (d.byRating[r] / d.n) * 100 + "%" }} title={r + ": " + d.byRating[r]} />
                          ))}
                        </div>
                        <span className="text-right text-xs tabular-nums text-muted-foreground">
                          <span className="font-semibold text-foreground">{d.n}</span> · {d.cost > 0 ? fm(d.cost) : "–"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
                <SrcFoot url={meta.source} />
              </div>
            </section>

            {/* BIGGEST */}
            <section className="space-y-4">
              <div className="max-w-3xl">
                <h3 className="text-xl font-bold tracking-tight">The Biggest Projects by Published Cost</h3>
                <p className="mt-1 text-sm text-muted-foreground">Projects without a single published cost can't appear here. Sizewell C and Dreadnought withhold theirs, HS2 Phase I is still at the planning stage, and the Geological Disposal Facility gives only a range (£20.3bn to £53.3bn).</p>
              </div>
              <div data-share-id="biggest" className="rounded-[22px] border bg-card p-5 shadow-sm">
                <CardHead title="Biggest UK major projects by published cost" share={specBiggest} />
                <ol className="space-y-3">
                  {biggest.map((r, i) => {
                    const k = "big-" + r.key;
                    const isOpen = riskOpen === k;
                    return (
                    <li key={r.key}>
                      <button type="button" aria-expanded={isOpen} onClick={() => setRiskOpen((o) => (o === k ? null : k))} className="grid w-full grid-cols-[1.25rem_minmax(0,1fr)_5rem] items-center gap-3 text-left text-sm md:grid-cols-[1.25rem_26rem_1fr_5.5rem]">
                      <span className="text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 font-medium" title={r.name}><span className="truncate">{r.name}</span><ChevronDown className={"h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform " + (isOpen ? "rotate-180" : "")} /></span>
                        <span className="block text-xs text-muted-foreground">{r.dept}</span>
                      </span>
                      <div className="hidden h-2.5 overflow-hidden rounded-full bg-muted md:block">
                        <div className={"h-full rounded-full " + rBg(r.rating)} style={{ width: ((r.wlc as number) / biggestMax) * 100 + "%" }} />
                      </div>
                      <span className="text-right font-semibold tabular-nums">{fm(r.wlc as number)}</span>
                      </button>
                      {isOpen ? (
                        <div className="mt-2 space-y-2 rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
                          <p><span className="font-semibold text-foreground">Rated {r.rating}</span>{r.start ? " · started " + format(r.start, "MMM yyyy") : ""}{r.ben !== null ? " · expected benefits " + fm(r.ben as number) : ""}</p>
                          {r.desc ? <p>{clip(r.desc, 500)}</p> : null}
                          {r.schedText ? <p><span className="font-semibold text-foreground">On timing: </span>{clip(r.schedText, 350)}</p> : null}
                        </div>
                      ) : null}
                    </li>
                    );
                  })}
                </ol>
                <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
                  Bar colour shows the rating:
                  {["Green", "Amber", "Red", "Exempt"].map((r) => (
                    <span key={r} className="flex items-center gap-1.5">
                      <span className={"inline-block h-2.5 w-2.5 rounded-full " + rBg(r)} />
                      {r}
                    </span>
                  ))}
                </p>
                <SrcFoot url={meta.source} />
              </div>
            </section>

            {/* RISKS */}
            {redRows.length > 0 || overRows.length > 0 ? (
            <section className="space-y-4">
              <div className="max-w-3xl">
                <h3 className="text-xl font-bold tracking-tight">Where the Risks Are</h3>
                <p className="mt-1 text-sm text-muted-foreground">Projects the government rates Red, and projects forecast to spend more than their budget in 2025-26. Tap a project to read what the department says.</p>
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <div data-share-id="red-projects" className="rounded-[22px] border bg-card p-5 shadow-sm">
                  <CardHead title={"Rated Red: " + redRows.length + " projects"} share={specRed} />
                  <p className="mb-3 text-sm text-muted-foreground">Red means major problems that put delivery at significant risk. It is a warning, not a verdict that the project has failed.{redCost > 0 ? " Their published whole-life costs add up to " + fm(redCost) + "." : ""}</p>
                  <ul className="divide-y">
                    {redRows.map((r) => {
                      const k = "red-" + r.key;
                      const isOpen = riskOpen === k;
                      return (
                        <li key={k} className="py-2">
                          <button type="button" aria-expanded={isOpen} onClick={() => setRiskOpen((o) => (o === k ? null : k))} className="flex w-full items-start justify-between gap-3 text-left text-sm">
                            <span className="min-w-0">
                              <span className="flex items-center gap-1.5 font-medium">{r.name}<ChevronDown className={"h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform " + (isOpen ? "rotate-180" : "")} /></span>
                              <span className="block text-xs text-muted-foreground">{r.dept}</span>
                            </span>
                            <span className="shrink-0 text-right font-semibold tabular-nums">{r.wlc !== null ? fm(r.wlc as number) : costLabel(r.costNote)}</span>
                          </button>
                          {isOpen ? (
                            <div className="mt-2 space-y-2 rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
                              {r.ratingText ? <p><span className="font-semibold text-foreground">Why it is rated Red: </span>{clip(r.ratingText)}</p> : <p>The department did not publish a reason for the rating.</p>}
                              {r.costText ? <p><span className="font-semibold text-foreground">On cost: </span>{clip(r.costText, 400)}</p> : null}
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                  <SrcFoot url={meta.source} />
                </div>
                <div data-share-id="over-budget" className="rounded-[22px] border bg-card p-5 shadow-sm">
                  <CardHead title="Spending more than planned in 2025-26" share={specOver} />
                  <p className="mb-3 text-sm text-muted-foreground">{overRows.length} projects forecast spending more in 2025-26 than the budget agreed for that year, {fm(overSum)} more in total. This is spending in the year, not the project's whole-life cost, and some projects spend early because work is ahead of plan.{overRows.length > overShown.length ? " The " + overShown.length + " largest are shown." : ""}</p>
                  <ul className="divide-y">
                    {overShown.map((r) => {
                      const k = "over-" + r.key;
                      const isOpen = riskOpen === k;
                      return (
                        <li key={k} className="py-2">
                          <button type="button" aria-expanded={isOpen} onClick={() => setRiskOpen((o) => (o === k ? null : k))} className="flex w-full items-start justify-between gap-3 text-left text-sm">
                            <span className="min-w-0">
                              <span className="flex items-center gap-1.5 font-medium">{r.name}<ChevronDown className={"h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform " + (isOpen ? "rotate-180" : "")} /></span>
                              <span className="block text-xs text-muted-foreground">{r.dept} · rated {r.rating}</span>
                            </span>
                            <span className="shrink-0 text-right font-semibold tabular-nums">+{fm(r.over)}<span className="block text-xs font-normal text-muted-foreground">{r.overPct.toFixed(0)}% over</span></span>
                          </button>
                          {isOpen ? (
                            <div className="mt-2 space-y-2 rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
                              <p><span className="font-semibold text-foreground">2025-26 budget {fm(r.fyb as number)}, forecast {fm(r.fyf as number)}.</span></p>
                              {r.costText ? <p><span className="font-semibold text-foreground">What the department says: </span>{clip(r.costText)}</p> : null}
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                  <SrcFoot url={meta.source} />
                </div>
              </div>
            </section>
            ) : null}

            {/* EXPLORER */}
            <section id="gmpp-explorer" className="space-y-4 scroll-mt-24">
              <div className="max-w-3xl">
                <h3 className="text-xl font-bold tracking-tight">Every Project</h3>
                <p className="mt-1 text-sm text-muted-foreground">Search all {rows.length} projects. Open any row to read what it is, why it has its rating and what the department says about cost and timing.</p>
              </div>
              <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap">
                <div className="relative min-w-0 flex-1 lg:min-w-[18rem]">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    aria-label="Search projects"
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    placeholder="Search by project, department, owner or keyword"
                    className="h-11 w-full rounded-full border-2 bg-card pl-10 pr-4 text-base shadow-sm outline-none focus:border-primary sm:text-sm"
                  />
                </div>
                <select value={fDept} onChange={(e) => setFDept(e.target.value)} aria-label="Department" className="h-11 rounded-full border bg-card px-4 text-sm outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="all">All departments</option>
                  {depts.map((d) => (
                    <option key={d.dept} value={d.dept}>
                      {d.dept} ({d.n})
                    </option>
                  ))}
                </select>
                <select value={fRating} onChange={(e) => setFRating(e.target.value)} aria-label="Rating" className="h-11 rounded-full border bg-card px-4 text-sm outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="all">All ratings</option>
                  {ratingsPresent.map((r) => (
                    <option key={r} value={r}>
                      {r} ({counts[r]})
                    </option>
                  ))}
                </select>
                <select value={fCat} onChange={(e) => setFCat(e.target.value)} aria-label="Type of project" className="h-11 rounded-full border bg-card px-4 text-sm outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="all">All types</option>
                  {cats.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort by" className="h-11 rounded-full border bg-card px-4 text-sm outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="cost">Sort by cost</option>
                  <option value="rating">Sort by risk (Red first)</option>
                  <option value="name">Sort by name</option>
                </select>
              </div>

              <div className="overflow-hidden rounded-[22px] border bg-card shadow-sm">
                <ul>
                  {filtered.slice(0, shown).map((r) => {
                    const isOpen = open === r.key;
                    return (
                      <Fragment key={r.key}>
                        <li>
                          <button onClick={() => setOpen(isOpen ? null : r.key)} className="grid w-full grid-cols-[minmax(0,1fr)_5.5rem_1rem] items-center gap-3 border-b px-4 py-3 text-left hover:bg-muted/30 md:grid-cols-[minmax(0,1fr)_7rem_7rem_1rem]">
                            <span className="min-w-0">
                              <span className="block truncate font-medium">{r.name}</span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {r.dept} · {r.cat}
                              </span>
                            </span>
                            <span className={"hidden w-fit rounded-full px-2.5 py-0.5 text-xs font-medium md:inline-block " + rPill(r.rating)}>{r.rating}</span>
                            <span className="text-right text-sm tabular-nums">
                              {r.wlc !== null ? (
                                <span className="font-semibold">{fm(r.wlc)}</span>
                              ) : (
                                <span className="text-xs text-muted-foreground">{r.costNote.startsWith("Range") ? "Range given" : "Not published"}</span>
                              )}
                              <span className={"mt-1 block w-fit rounded-full px-2 py-0.5 text-[11px] font-medium md:hidden " + rPill(r.rating)}>{r.rating}</span>
                            </span>
                            <ChevronDown className={"h-4 w-4 text-muted-foreground transition-transform " + (isOpen ? "rotate-180" : "")} />
                          </button>
                        </li>
                        {isOpen && (
                          <li className="space-y-4 border-b bg-muted/20 px-4 py-5 text-sm">
                            {r.desc && !withheld(r.desc) && <p>{r.desc}</p>}
                            <dl className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
                              <div className="flex justify-between gap-3 sm:block">
                                <dt className="text-muted-foreground">Responsible owner</dt>
                                <dd className="font-medium">{r.sro || "Not published"}</dd>
                              </div>
                              <div className="flex justify-between gap-3 sm:block">
                                <dt className="text-muted-foreground">Started</dt>
                                <dd className="font-medium">{r.start ? format(r.start, "d MMM yyyy") : "Not published"}</dd>
                              </div>
                              <div className="flex justify-between gap-3 sm:block">
                                <dt className="text-muted-foreground">Whole-life cost</dt>
                                <dd className="font-medium">{r.wlc !== null ? fm(r.wlc) : r.costNote || "Not published"}</dd>
                              </div>
                              <div className="flex justify-between gap-3 sm:block">
                                <dt className="text-muted-foreground">Expected benefits</dt>
                                <dd className="font-medium">{r.ben !== null ? fm(r.ben) : "Not published"}</dd>
                              </div>
                              {r.fyb !== null && r.fyf !== null && (
                                <div className="flex justify-between gap-3 sm:col-span-2 sm:block">
                                  <dt className="text-muted-foreground">2025-26 in-year cost</dt>
                                  <dd className="font-medium">
                                    Baseline {fm(r.fyb)} · forecast {fm(r.fyf)}
                                  </dd>
                                </div>
                              )}
                              {r.schedNote && (
                                <div className="sm:col-span-2">
                                  <dt className="text-muted-foreground">Timing</dt>
                                  <dd className="font-medium">{r.schedNote}</dd>
                                </div>
                              )}
                            </dl>
                            {r.ratingNote && <p className="text-muted-foreground">{r.ratingNote}</p>}
                            {[
                              ["Why it has this rating", r.ratingText],
                              ["Timing, in the department's words", r.schedText],
                              ["Cost, in the department's words", r.costText],
                            ]
                              .filter(([, t]) => t && !withheld(t))
                              .map(([h, t]) => (
                                <div key={h}>
                                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{h}</p>
                                  <p className="mt-1 whitespace-pre-line text-muted-foreground">{t}</p>
                                </div>
                              ))}
                          </li>
                        )}
                      </Fragment>
                    );
                  })}
                  {filtered.length === 0 && <li className="px-4 py-10 text-center text-muted-foreground">No projects match your search.</li>}
                </ul>
                {filtered.length > shown ? (
                  <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-muted-foreground">
                    <span>
                      Showing {shown} of {filtered.length} projects
                    </span>
                    <Button variant="outline" size="sm" className="rounded-full" onClick={() => setShown(shown + PAGE)}>
                      Show More
                    </Button>
                  </div>
                ) : (
                  <div className="px-4 py-3 text-sm text-muted-foreground">Showing all {filtered.length} projects</div>
                )}
              </div>
            </section>

            <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
              <CardHead title="What these terms mean" />
              <ExpandInfo q="What is the Government Major Projects Portfolio?">
                The list of the government's largest, most innovative and riskiest projects, such as new railways, warships, IT systems and hospital building. Each one is checked by the National Infrastructure and Service Transformation Authority (NISTA), which publishes an annual report on how they are going.
              </ExpandInfo>
              <ExpandInfo q="What is whole-life cost?">
                The total expected cost of a project over its whole life, from planning and building through to running it, as agreed by the department. It is shown in 2024/25 prices so that projects started in different years can be compared.
              </ExpandInfo>
              <ExpandInfo q="What do the ratings mean?">
                Each rating is the government's own Delivery Confidence Assessment at the end of March 2026. Green means delivery on time and to budget looks highly likely; Amber means it is feasible but has issues to manage; Red means major problems that put delivery at significant risk. A Red rating is a warning, not a verdict that the project has failed.
              </ExpandInfo>
              <ExpandInfo q="Why are some costs or ratings 'not published' or 'exempt'?">
                Departments can withhold figures for national security reasons (for example defence projects) or because publishing them could harm the government's position in commercial negotiations. They are left out of the totals here rather than guessed.
              </ExpandInfo>
              <ExpandInfo q="Who is the 'responsible owner'?">
                The Senior Responsible Owner (SRO) is the named senior official accountable for making sure the project delivers what it promised.
              </ExpandInfo>
              <p className="pt-3 text-sm text-muted-foreground">
                See what departments spend overall on the <a href="/spending-page" className={LINK}>Spending page</a>, rail and roads on the <a href="/transport-infrastructure-page" className={LINK}>Transport page</a>, and the armed forces on the <a href="/defence-resilience-page" className={LINK}>Defence page</a>.
              </p>
              <BrandStrip pad="p5" />
            </div>

            <p className="text-xs text-muted-foreground">
              {footnote}
              {meta.source ? " " : ""}
              {meta.source ? (
                <a className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline" href={meta.source} target="_blank" rel="noreferrer">
                  Official report and data <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
