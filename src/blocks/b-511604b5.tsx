import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";

const IMF_URL = "https://www.imf.org/external/datamapper";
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
type ShareLine = { pts: { x: number; y: number }[]; color: string; dashed?: boolean; label: string; w?: number }; // w: line width (e.g. thin comparison lines)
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
const SHARE_TOPIC = "UK vs the world";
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
      ctx.lineWidth = s.w || (s.dashed ? 4 : 6);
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
      ctx.arc(sx(e.x), sy(e.y), s.w && s.w < 4 ? 4 : s.dashed ? 6 : 8, 0, Math.PI * 2);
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

const ds = datasource.define({ world: "world", meta: "meta", g7: "g7", g7q: "g7q", pms: "pms" });
const g7qSelect = q.select({ q: "Quarter", code: "Country Code", qoq: "Growth on Previous Quarter" });
const pmSelect = q.select({ pm: "Prime Minister", party: "Party", start: "Took Office", end: "Left Office", note: "Note" });

const worldSelect = q.select({ ind: "Indicator ID", label: "Indicator", unit: "Unit", code: "Country Code", country: "Country", group: "Group", status: "Status", data: "Data (JSON)" });
const metaSelect = q.select({ key: "Key", value: "Value" });

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const fmt = (v: number) => nf(0, 0).format(v);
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
type Ser = { name: string; pts: TP[]; color: string; w?: number; faint?: boolean };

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

function LineChart({ series, fmtTick, fmtTip, label, height = 300, marker, tipSuffix }: { series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; label: string; height?: number; marker?: number; tipSuffix?: (x: number) => string }) {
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
  const W = Math.max(240, cw), H = height, L = 58, R = 14, T = 14, B = 28;
  const xs = all.map((p) => p.x);
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const vmin = Math.min(...all.map((p) => p.v)), vmax = Math.max(...all.map((p) => p.v));
  const pad = (vmax - vmin) * 0.1 || Math.abs(vmax) * 0.05 || 1;
  const lo0 = vmin - pad, hi0 = vmax + pad;
  const step = niceStep((hi0 - lo0) / 5);
  const lo = Math.floor(lo0 / step) * step, hi = Math.ceil(hi0 / step) * step;
  const x = (v: number) => L + ((v - xmin) / (xmax - xmin || 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  const uniq = Array.from(new Map(all.map((p) => [p.x, p.label])).entries()).sort((a, b) => a[0] - b[0]);
  const nLab = Math.min(W < 380 ? 3 : 5, uniq.length);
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
  const ordered = series.slice().sort((a, b) => (a.faint ? 0 : 1) - (b.faint ? 0 : 1));
  return (
    <div className="relative" ref={wrap}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label={label}>
        {marker !== undefined && marker > xmin && marker <= xmax && <rect x={x(marker)} y={T} width={W - R - x(marker)} height={H - T - B} className="fill-muted" opacity={0.5} />}
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? "stroke-muted-foreground" : "stroke-border"} strokeWidth={1} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground" fontSize={10.5}>{fmtTick(v)}</text>
          </g>
        ))}
        {labelIdx.map((i) => (
          <text key={uniq[i][1]} x={x(uniq[i][0])} y={H - 8} textAnchor={i === 0 ? "start" : i === uniq.length - 1 ? "end" : "middle"} className="fill-muted-foreground" fontSize={10.5}>{uniq[i][1]}</text>
        ))}
        {ordered.map((s) => {
          const d = smoothPath(s.pts.map((p) => ({ px: x(p.x), py: y(p.v) })));
          return <path key={s.name} d={d} fill="none" stroke={s.color} strokeWidth={s.w ?? 1.8} opacity={s.faint ? 0.75 : 1} strokeLinejoin="round" strokeLinecap="round" />;
        })}
        {hx !== null && <line x1={x(hx)} x2={x(hx)} y1={T} y2={H - B} className="stroke-muted-foreground" strokeDasharray="3 3" />}
      </svg>
      {hx !== null && (
        <div className="pointer-events-none absolute top-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-md" style={{ left: Math.min(Math.max((x(hx) / W) * 100, 18), 82) + "%", transform: "translateX(-50%)" }}>
          <p className="font-semibold">{uniq[hover as number][1]}{tipSuffix ? tipSuffix(hx) : ""}</p>
          {series.map((s) => {
            const p = s.pts.find((pp) => pp.x === hx);
            return p ? <p key={s.name} className="flex items-center gap-1.5 tabular-nums"><span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />{s.name}: {fmtTip(p.v)}</p> : null;
          })}
        </div>
      )}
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

function Panel({ title, children, foot, share, shareId }: { title: string; children: React.ReactNode; foot?: React.ReactNode; share?: () => ShareSpec; shareId?: string }) {
  return (
    <div data-share-id={shareId} className="flex h-full min-w-0 flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        {share ? <div className="-my-2.5 -mr-2"><ShareMenu spec={share} /></div> : null}
      </div>
      <div className="mt-3 flex-1">{children}</div>
      <BrandStrip pad="p5s" compact><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
        <div className="max-w-full">{foot}</div>
      </div></BrandStrip>
    </div>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={"rounded-full border px-3 py-1 text-xs font-medium transition-colors " + (on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground")}>{children}</button>;
}

function Stat({ accent, label, big, line1, line2, share, shareId }: { accent: string; label: string; big: string; line1?: string; line2?: string; share?: () => ShareSpec; shareId?: string }) {
  return (
    <div data-share-id={shareId} className="flex h-full min-w-0 flex-col justify-between rounded-[22px] border border-t-4 bg-card p-5 text-card-foreground shadow-sm" style={{ borderTopColor: accent }}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          {share ? <div className="-my-2.5 -mr-2"><ShareMenu spec={share} /></div> : null}
        </div>
        <p className="mt-2.5 text-4xl font-bold leading-none tracking-tight tabular-nums">{big}</p>
        {line1 ? <p className="mt-2 text-[13px] font-medium">{line1}</p> : null}
        {line2 ? <p className="mt-1 text-xs text-muted-foreground">{line2}</p> : null}
      </div>
      <BrandStrip pad="p5s" compact><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
        <a href={IMF_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">IMF World Economic Outlook</a>
      </div></BrandStrip>
    </div>
  );
}

/* ---------- page ---------- */
const C = { green: "var(--c-ink)", blue: "var(--c-ink)", red: "var(--c-ink)", yellow: "var(--c-ink)", teal: "var(--c-ink)", purple: "var(--c-ink)", orange: "var(--c-ink)", grey: "var(--c-comp)", dark: "var(--c-ink)" };
const CCOL: Record<string, string> = { GBR: "var(--c-s3)", USA: "var(--c-ink)", CAN: "var(--c-ink)", FRA: "var(--c-s2)", DEU: "var(--c-comp)", ITA: "var(--c-muted)", JPN: "var(--c-comp)", CHN: "#3E5C4C", IND: "#CFCBBF" };
const ORDER = ["GBR", "USA", "CAN", "FRA", "DEU", "ITA", "JPN", "CHN", "IND"];
const G7 = ["GBR", "USA", "CAN", "FRA", "DEU", "ITA", "JPN"];
const NAMES: Record<string, string> = { GBR: "United Kingdom", USA: "United States", CAN: "Canada", FRA: "France", DEU: "Germany", ITA: "Italy", JPN: "Japan", CHN: "China", IND: "India" };

type Metric = { id: string; short: string; title: string; kind: "pct" | "usd"; note: string; tile?: string; accent: string };
const METRICS: Metric[] = [
  { id: "NGDP_RPCH", short: "Growth", title: "Economic growth (real GDP)", kind: "pct", accent: C.green, tile: "Economic growth", note: "How much each country's economy grew in the year, after allowing for price rises." },
  { id: "PCPIPCH", short: "Inflation", title: "Inflation", kind: "pct", accent: C.red, tile: "Inflation", note: "The average rise in consumer prices over the year." },
  { id: "LUR", short: "Unemployment", title: "Unemployment rate", kind: "pct", accent: C.orange, tile: "Unemployment", note: "The share of the workforce without a job. Countries measure this in slightly different ways." },
  { id: "GGXWDG_NGDP", short: "Gov. debt", title: "Government gross debt, share of GDP", kind: "pct", accent: C.purple, tile: "Government debt", note: "Everything the government owes, compared with the size of the economy. This is gross debt, so it differs from the ONS net debt figure on the Key Economic Indicators page." },
  { id: "GGXCNL_NGDP", short: "Deficit", title: "Government deficit (-) or surplus (+)", kind: "pct", accent: C.blue, tile: "Government deficit", note: "Negative means the government spent more than it received that year." },
  { id: "GGR_G01_GDP_PT", short: "Gov. revenue", title: "Government revenue, share of GDP", kind: "pct", accent: C.teal, tile: "Government revenue", note: "Everything governments collect, mostly taxes, as a share of the economy. It shows how much of a country's output the state takes, not the tax a typical person pays." },
  { id: "G_X_G01_GDP_PT", short: "Gov. spending", title: "Government spending, share of GDP", kind: "pct", accent: C.yellow, tile: "Government spending", note: "Everything governments spend, as a share of the economy." },
  { id: "NGDPDPC", short: "GDP per person ($)", title: "GDP per person (US dollars)", kind: "usd", accent: C.green, note: "Economic output per head at market exchange rates. Exchange rate swings move this a lot." },
  { id: "PPPPC", short: "GDP per person (prices)", title: "GDP per person (adjusted for prices)", kind: "usd", accent: C.blue, note: "Economic output per head, adjusted for what money buys in each country. A fairer guide to living standards than the dollar figure." }
];
const HEADLINES = ["NGDP_RPCH", "PCPIPCH", "LUR", "GGXWDG_NGDP", "GGXCNL_NGDP", "GGR_G01_GDP_PT"];

const fval = (m: Metric, v: number) => m.kind === "usd" ? "$" + fmt(v) : (v < 0 ? "−" : "") + nf(1, 1).format(Math.abs(v)) + "%";
const ftick = (m: Metric) => (v: number) => m.kind === "usd" ? "$" + fmt(v / 1000) + "k" : nf(0, 0).format(v) + "%";
const ord = (n: number) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

/* ---------- G7 growth, latest quarter (OECD quarterly GDP, tab G7_Summary) ---------- */
const QSHORT = ["Jan to Mar", "Apr to Jun", "Jul to Sep", "Oct to Dec"];
const qShort = (q: string) => { const m = /^(\d{4})-Q([1-4])$/.exec(q || ""); return m ? QSHORT[Number(m[2]) - 1] + " " + m[1] : q; };
const pjson = (s: string): any[] => { try { const v = JSON.parse(s || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const gpct = (v: number) => (v < 0 ? "−" : "") + nf(1, 1).format(Math.abs(v)) + "%";
// rank with ties: 1 + how many are strictly higher; "joint" when another country has the same figure
function tieRank(vals: number[], v: number, dp: number) {
  const r = (x: number) => Math.round(x * Math.pow(10, dp));
  const pos = 1 + vals.filter((x) => r(x) > r(v)).length;
  const joint = vals.filter((x) => r(x) === r(v)).length > 1;
  return (joint ? "joint " : "") + ord(pos);
}

function G7Growth({ g }: { g: Record<string, string> }) {
  const [mode, setMode] = useState<"q" | "y">("q");
  const ranking = pjson(g["Ranking"]).map((r: any) => ({ code: String(r[0]), name: String(r[1]), q: Number(r[2]), y: Number(r[3]) })).filter((r) => !isNaN(r.q));
  if (!ranking.length) return null;
  const hist = pjson(g["UK Rank History"]).map((r: any) => ({ q: String(r[0]), rank: Number(r[1]), v: Number(r[2]) }));
  const imf = pjson(g["IMF Ranking"]).map((r: any) => ({ code: String(r[0]), name: String(r[1]), v: Number(r[2]) })).filter((r) => !isNaN(r.v));
  const label = g["Latest Quarter Label"] || qShort(g["Latest Quarter"]);
  const uk = ranking.filter((r) => r.code === "GBR")[0];
  const g7v = Number(g["G7 Growth"]);
  const sorted = ranking.slice().sort((a, b) => (mode === "q" ? b.q - a.q : b.y - a.y));
  const val = (r: { q: number; y: number }) => (mode === "q" ? r.q : r.y);
  const max = Math.max(1e-9, ...sorted.map((r) => Math.abs(val(r))));
  const qRank = uk ? tieRank(ranking.map((r) => r.q), uk.q, 2) : "";
  const yRank = uk && !isNaN(uk.y) ? tieRank(ranking.map((r) => r.y), uk.y, 2) : "";
  const fastestY = ranking.slice().sort((a, b) => b.y - a.y)[0];
  const imfUk = imf.filter((r) => r.code === "GBR")[0];
  const imfRank = imfUk ? tieRank(imf.map((r) => r.v), imfUk.v, 1) : "";
  const fastestN = Number(g["UK Fastest in Last 8 Quarters"] || 0);
  const src = g["Source Link"] || "https://www.oecd.org/en/data/datasets/gdp-and-non-financial-accounts.html";
  const srcLink = <a href={src} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">OECD</a>;
  const headline = g["Headline"] || "";

  const shareRank = (): ShareSpec => ({
    id: "g7-growth", title: "G7 economic growth, " + label, topic: "UK vs the world", date: label,
    headline: uk ? (mode === "q" ? "UK economy grew " + gpct(uk.q) + " in " + label + ", the " + qRank + " fastest in the G7" : "UK economy was " + gpct(uk.y) + " larger than a year earlier in " + label + ", the " + yRank + " fastest in the G7") : headline,
    subtitle: (mode === "q" ? "Growth on the previous three months" : "Growth on the same three months a year earlier") + ", real GDP, seasonally adjusted. The UK is in light green.",
    bars: sorted.map((r) => ({ label: r.name, value: val(r), text: gpct(val(r)), hi: r.code === "GBR", color: r.code === "GBR" ? BRASS : SV.stone })),
    foot: "Source: OECD Quarterly National Accounts · " + label
  });
  const shareHist = (): ShareSpec => ({
    id: "g7-history", title: "UK's place in the G7 for growth, last " + hist.length + " quarters", topic: "UK vs the world", date: hist.length ? qShort(hist[0].q) + " to " + qShort(hist[hist.length - 1].q) : undefined,
    headline: "The UK had the fastest growth in the G7 in " + fastestN + " of the last " + hist.length + " quarters",
    subtitle: "UK growth on the previous three months, real GDP. Its rank among the seven is shown on each bar.",
    bars: hist.map((h) => ({ label: qShort(h.q) + " (" + ord(h.rank) + ")", value: h.v, text: gpct(h.v), hi: h.rank === 1, color: h.rank === 1 ? BRASS : SV.stone })),
    foot: "Source: OECD Quarterly National Accounts"
  });

  return (
    <Section title="Is the UK the fastest-growing economy in the G7?" intro={headline + " The answer depends on the period and the measure, so this section shows the latest quarter, growth over a year, the last two years and the IMF forecast."}>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        <TileG7 lead shareId="g7-latest" headline={uk ? "UK economy grew " + gpct(uk.q) + " in " + label + ", the " + qRank + " fastest in the G7" : undefined} label={"Latest quarter, " + label} big={uk ? gpct(uk.q) : "–"} line1={qRank ? qRank + " fastest of 7" : ""} line2={"G7 as a whole " + (isNaN(g7v) ? "–" : gpct(g7v)) + ". Fastest: " + (g["Fastest Country"] || "") + " " + gpct(Number(g["Fastest Growth"]))} foot={srcLink} />
        <TileG7 shareId="g7-year" headline={uk && !isNaN(uk.y) ? "UK economy was " + gpct(uk.y) + " larger than a year earlier in " + label + ", the " + yRank + " fastest in the G7" : undefined} label={"On a year earlier, " + label} big={uk && !isNaN(uk.y) ? gpct(uk.y) : "–"} line1={yRank ? yRank + " fastest of 7" : ""} line2={fastestY ? "Fastest: " + fastestY.name + " " + gpct(fastestY.y) : ""} foot={srcLink} />
        <TileG7 shareId="g7-fastest" headline={"The UK had the fastest growth in the G7 in " + fastestN + " of the last " + (hist.length || 8) + " quarters"} label={"Fastest in the G7, last " + (hist.length || 8) + " quarters"} big={fastestN + " of " + (hist.length || 8)} line1={fastestN === 1 ? "quarter with the UK fastest" : "quarters with the UK fastest"} line2={hist.length ? "Rank ranged from " + ord(Math.min(...hist.map((h) => h.rank))) + " to " + ord(Math.max(...hist.map((h) => h.rank))) : ""} foot={srcLink} />
        <TileG7 shareId="g7-imf" src="IMF World Economic Outlook" headline={imfUk ? "The IMF forecasts UK growth of " + gpct(imfUk.v) + " in " + (g["IMF Year"] || "") + ", " + imfRank + " fastest in the G7" : undefined} label={"IMF forecast, whole of " + (g["IMF Year"] || "")} big={imfUk ? gpct(imfUk.v) : "–"} line1={imfRank ? imfRank + " fastest of 7" : ""} line2={(g["IMF Fastest Country"] ? "Fastest: " + g["IMF Fastest Country"] + " " + gpct(Number(g["IMF Fastest Growth"])) + ". " : "") + (g["IMF UK Rank Next Year"] ? ord(Number(g["IMF UK Rank Next Year"])) + " in " + (g["IMF Next Year"] || "next year") + "." : "")} foot={<a href={IMF_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">IMF World Economic Outlook</a>} />
      </div>
      <div className="grid gap-4 md:grid-cols-5">
        <div className="md:col-span-3">
          <Panel shareId="g7-growth" share={shareRank} title={"G7 economic growth, " + label} foot={<span>{g["Measure Note"] || ""} Source: {srcLink}, real GDP, seasonally adjusted.</span>}>
            <div className="mb-3 flex flex-wrap gap-2">
              <Pill on={mode === "q"} onClick={() => setMode("q")}>On the previous quarter</Pill>
              <Pill on={mode === "y"} onClick={() => setMode("y")}>On a year earlier</Pill>
            </div>
            <div className="space-y-2.5">
              {sorted.map((r, i) => (
                <div key={r.code}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className={"truncate " + (r.code === "GBR" ? "font-semibold" : "")}><span className="mr-2 inline-block w-4 text-xs tabular-nums text-muted-foreground">{i + 1}</span>{r.name}</span>
                    <span className={"shrink-0 tabular-nums " + (r.code === "GBR" ? "font-bold" : "font-semibold")}>{gpct(val(r))}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-muted">
                    <div className="h-2 rounded-full" style={{ backgroundColor: r.code === "GBR" ? BRASS : C.grey, width: Math.max(1.5, Math.min(100, (Math.abs(val(r)) / max) * 100)) + "%" }} />
                  </div>
                </div>
              ))}
            </div>
            {mode === "q" && !isNaN(g7v) ? <p className="mt-3 text-xs text-muted-foreground">The G7 as a whole grew {gpct(g7v)}.</p> : null}
          </Panel>
        </div>
        <div className="md:col-span-2">
          <Panel shareId="g7-history" share={shareHist} title="UK's place in the G7, quarter by quarter" foot={<span>1st means the fastest growth of the seven that quarter. Source: {srcLink}.</span>}>
            <div className="space-y-1.5">
              {hist.slice().reverse().map((h) => (
                <div key={h.q} className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0 text-muted-foreground">{qShort(h.q)}</span>
                  <span className="flex-1">
                    <span className="flex gap-1">
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => <span key={n} className="h-2.5 flex-1 rounded-sm" style={{ backgroundColor: n === h.rank ? (h.rank === 1 ? GREEN : BRASS) : "var(--c-line)" }} />)}
                    </span>
                  </span>
                  <span className={"w-9 shrink-0 text-right tabular-nums " + (h.rank === 1 ? "font-bold" : "font-medium")}>{ord(h.rank)}</span>
                  <span className="w-12 shrink-0 text-right tabular-nums text-muted-foreground">{gpct(h.v)}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Each row is one quarter. The coloured square shows the UK's place, from 1st (left) to 7th (right). Green marks a quarter when the UK grew fastest.</p>
          </Panel>
        </div>
      </div>
      {g["Newer Quarter Note"] ? <p className="text-xs text-muted-foreground">{g["Newer Quarter Note"]} The ranking above uses the latest quarter all seven have reported. {g["Last Checked"] ? "Checked for updates on " + g["Last Checked"] + "." : ""}</p> : null}
    </Section>
  );
}

function TileG7({ label, big, line1, line2, foot, shareId, headline, src, lead }: { label: string; big: string; line1?: string; line2?: string; foot: React.ReactNode; shareId?: string; headline?: string; src?: string; lead?: boolean }) {
  const spec = (): ShareSpec => ({ id: shareId || "g7-tile", title: label, topic: "UK vs the world", headline: headline || undefined, figure: big, figureNote: [line1, line2].filter(Boolean).join(". "), foot: "Source: " + (src || "OECD Quarterly National Accounts") });
  return (
    <div data-share-id={shareId} className={"flex h-full min-w-0 flex-col justify-between rounded-[22px] border border-t-4 bg-card p-5 text-card-foreground shadow-sm" + (lead ? " c10-lead" : "")} style={{ borderTopColor: GREEN }}>
      <div>
        <div className="flex items-start justify-between gap-1">
          <p className="min-w-0 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-[11px] sm:tracking-wider">{label}</p>
          {shareId ? <div className="-my-2.5 -mr-2 shrink-0"><ShareMenu spec={spec} /></div> : null}
        </div>
        <p className="mt-2 text-[28px] font-bold leading-none tracking-tight tabular-nums sm:mt-2.5 sm:text-4xl">{big}</p>
        {line1 ? <p className="mt-2 text-[13px] font-medium">{line1}</p> : null}
        {line2 ? <p className="mt-1 text-xs text-muted-foreground">{line2}</p> : null}
      </div>
      <BrandStrip pad="p5s" compact dark={lead}><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">{foot}</div></BrandStrip>
    </div>
  );
}

/* ---------- growth under each prime minister and government (G7_Growth + PM_Terms) ---------- */
const G7_ORDER = ["GBR", "USA", "CAN", "FRA", "DEU", "ITA", "JPN"];
const G7_NAMES: Record<string, string> = { GBR: "United Kingdom", USA: "United States", CAN: "Canada", FRA: "France", DEU: "Germany", ITA: "Italy", JPN: "Japan", G7: "G7 as a whole" };
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
type PmTerm = { name: string; party: string; start: number; end: number | null; note: string };
type Period = { key: string; kind: "pm" | "gov"; label: string; title: string; start: number; end: number | null; quarters: string[]; pending: string[]; note: string };
// sheet dates can arrive as "1979-05-04" or a timestamp; noon UTC keeps the calendar day whatever the time zone
function dayOf(v: unknown): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  const t = Date.parse(s);
  if (isNaN(t)) return null;
  const d = new Date(t + 12 * 3600000);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12);
}
const dayText = (t: number) => { const d = new Date(t); return d.getUTCDate() + " " + MONTHS_LONG[d.getUTCMonth()] + " " + d.getUTCFullYear(); };
const monthYear = (t: number) => { const d = new Date(t); return MONTHS_LONG[d.getUTCMonth()] + " " + d.getUTCFullYear(); };
const qMid = (q: string) => { const m = /^(\d{4})-Q([1-4])$/.exec(q); return m ? Date.UTC(Number(m[1]), (Number(m[2]) - 1) * 3, 1) + 45.5 * 86400000 : NaN; };
const qStart = (q: string) => { const m = /^(\d{4})-Q([1-4])$/.exec(q); return m ? Date.UTC(Number(m[1]), (Number(m[2]) - 1) * 3, 1) : NaN; };
const surname = (n: string) => n.split(" ").slice(-1)[0];
const yy = (t: number) => String(new Date(t).getUTCFullYear());

function GrowthByTerm({ rows, pmRows }: { rows: any[]; pmRows: any[] }) {
  const [sel, setSel] = useState<string>("");
  const data = useMemo(() => {
    const byQ: Record<string, Record<string, number>> = {};
    rows.forEach((r) => {
      const q = str(r.q), c = str(r.code), v = Number(r.qoq);
      if (!q || !c || r.qoq === null || r.qoq === undefined || str(r.qoq) === "" || isNaN(v)) return;
      (byQ[q] = byQ[q] || {})[c] = v;
    });
    const all = Object.keys(byQ).sort();
    const complete = all.filter((q) => G7_ORDER.every((c) => byQ[q][c] !== undefined));
    const pms: PmTerm[] = pmRows.map((r) => ({ name: str(r.pm), party: str(r.party), start: dayOf(r.start) as number, end: dayOf(r.end), note: str(r.note) })).filter((p) => p.name && p.start).sort((a, b) => a.start - b.start);
    const firstData = all.length ? qStart(all[0]) : Infinity;
    const at = (t: number) => pms.filter((p) => p.start <= t && (p.end === null || t < p.end)).slice(-1)[0];
    const qsFor = (from: number, to: number | null) => {
      const inside = (q: string) => { const m = qMid(q); return m >= from && (to === null || m < to); };
      return { quarters: complete.filter(inside), pending: all.filter((q) => inside(q) && complete.indexOf(q) < 0) };
    };
    const periods: Period[] = [];
    // governments: unbroken runs of prime ministers from the same party
    const runs: PmTerm[][] = [];
    pms.forEach((p) => { const last = runs[runs.length - 1]; if (last && last[last.length - 1].party === p.party) last.push(p); else runs.push([p]); });
    runs.forEach((run) => {
      const s = run[0].start, e = run[run.length - 1].end;
      if (s < firstData) return;
      const { quarters, pending } = qsFor(s, e);
      const note = run.map((p) => p.note).filter(Boolean).join(" ");
      periods.push({ key: "gov-" + s, kind: "gov", label: run[0].party + " " + yy(s) + (e ? "–" + yy(e).slice(2) : " on"), title: run[0].party + " government, " + (e ? monthYear(s) + " to " + monthYear(e) : "since " + monthYear(s)), start: s, end: e, quarters, pending, note: (note ? note + ". " : "") + "Prime ministers: " + run.map((p) => p.name).join(", ") + "." });
    });
    pms.forEach((p) => {
      if (p.start < firstData) return;
      const { quarters, pending } = qsFor(p.start, p.end);
      periods.push({ key: "pm-" + p.start, kind: "pm", label: surname(p.name) + " " + yy(p.start) + (p.end ? (yy(p.end) !== yy(p.start) ? "–" + yy(p.end).slice(2) : "") : " on"), title: p.name + ", " + (p.end ? dayText(p.start) + " to " + dayText(p.end) : "prime minister since " + dayText(p.start)), start: p.start, end: p.end, quarters, pending, note: p.note ? p.note + "." : "" });
    });
    const current = at(Date.now());
    return { byQ, periods, current };
  }, [rows, pmRows]);

  if (!data.periods.length) return null;
  const curPm = data.current ? data.periods.filter((p) => p.kind === "pm" && p.start === data.current!.start)[0] : undefined;
  const curGov = data.periods.filter((p) => p.kind === "gov" && p.end === null)[0];
  const def = curPm && curPm.quarters.length ? curPm : curGov || data.periods[data.periods.length - 1];
  const p = data.periods.filter((x) => x.key === sel)[0] || def;
  const n = p.quarters.length;
  const res = n ? G7_ORDER.concat(["G7"]).map((c) => {
    const vals = p.quarters.map((q) => data.byQ[q][c]).filter((v) => v !== undefined);
    if (vals.length !== n) return null;
    const total = (vals.reduce((a, v) => a * (1 + v / 100), 1) - 1) * 100;
    const yr = (Math.pow(1 + total / 100, 4 / n) - 1) * 100;
    return { code: c, name: G7_NAMES[c], total, yr };
  }).filter(Boolean) as { code: string; name: string; total: number; yr: number }[] : [];
  const countries = res.filter((r) => r.code !== "G7").sort((a, b) => b.total - a.total);
  const g7 = res.filter((r) => r.code === "G7")[0];
  const uk = countries.filter((r) => r.code === "GBR")[0];
  const ukPos = uk ? countries.indexOf(uk) + 1 : 0;
  const max = Math.max(1e-9, ...countries.map((r) => Math.abs(r.total)));
  const qMon = (q: string, end: boolean) => { const t = qStart(q); const d = new Date(t); return MONTHS_LONG[d.getUTCMonth() + (end ? 2 : 0)] + " " + d.getUTCFullYear(); };
  const span = n ? qMon(p.quarters[0], false) + " to " + qMon(p.quarters[n - 1], true) : "";
  const days = Math.round(((p.end || Date.now()) - p.start) / 86400000);
  const govs = data.periods.filter((x) => x.kind === "gov");
  const pms = data.periods.filter((x) => x.kind === "pm");
  const share = (): ShareSpec => ({
    id: "g7-terms", title: "G7 growth: " + p.title, topic: "UK vs the world", date: span,
    headline: uk ? "The UK economy grew " + gpct(uk.total) + " over " + span + ", " + ord(ukPos) + " of the G7 over the same period" : p.title,
    subtitle: "Total growth in real GDP over the " + n + " quarter" + (n === 1 ? "" : "s") + " counted for " + p.title + ". The UK is in light green.",
    bars: countries.map((r) => ({ label: r.name, value: r.total, text: gpct(r.total), hi: r.code === "GBR", color: r.code === "GBR" ? BRASS : SV.stone })),
    foot: "Source: OECD Quarterly National Accounts · civic10ds.co.uk"
  });

  return (
    <Section title="Growth Under Each Government and Prime Minister" intro="How much each G7 economy grew while each UK government and prime minister was in office, measured over exactly the same quarters so the UK can be compared with similar countries. Pick a period below.">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2"><span className="w-full text-xs font-medium text-muted-foreground sm:w-28">Governments</span>{govs.map((x) => <Pill key={x.key} on={p.key === x.key} onClick={() => setSel(x.key)}>{x.label}</Pill>)}</div>
        <div className="flex flex-wrap items-center gap-2"><span className="w-full text-xs font-medium text-muted-foreground sm:w-28">Prime ministers</span>{pms.map((x) => <Pill key={x.key} on={p.key === x.key} onClick={() => setSel(x.key)}>{x.label}</Pill>)}</div>
      </div>
      <Panel shareId="g7-terms" share={n ? share : undefined} title={p.title} foot={<span>Real GDP, seasonally adjusted. Each quarter is counted for whoever was prime minister in the middle of it (mid-February, mid-May, mid-August or mid-November). Only quarters all seven countries have reported are used. Source: <a href="https://www.oecd.org/en/data/datasets/gdp-and-non-financial-accounts.html" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">OECD</a>.</span>}>
        {n ? (
          <>
            <p className="mb-4 max-w-3xl text-sm">{uk ? <>Over {span} ({n} quarter{n === 1 ? "" : "s"}), the UK economy grew <span className="font-semibold">{gpct(uk.total)}</span> in total, {gpct(uk.yr)} a year on average. That was {ord(ukPos)} of the seven. {g7 ? "The G7 as a whole grew " + gpct(g7.total) + "." : ""}</> : null}</p>
            <div className="mb-1.5 flex justify-end gap-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"><span className="w-16 text-right">Total</span><span className="w-16 text-right">Per year</span></div>
            <div className="space-y-2.5">
              {countries.map((r, i) => (
                <div key={r.code}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className={"min-w-0 truncate " + (r.code === "GBR" ? "font-semibold" : "")}><span className="mr-2 inline-block w-4 text-xs tabular-nums text-muted-foreground">{i + 1}</span>{r.name}</span>
                    <span className="flex shrink-0 gap-4 tabular-nums"><span className={"w-16 text-right " + (r.code === "GBR" ? "font-bold" : "font-semibold")}>{gpct(r.total)}</span><span className="w-16 text-right text-muted-foreground">{gpct(r.yr)}</span></span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-muted">
                    <div className="h-2 rounded-full" style={{ backgroundColor: r.code === "GBR" ? BRASS : C.grey, width: Math.max(1.5, Math.min(100, (Math.abs(r.total) / max) * 100)) + "%" }} />
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {p.pending.length
              ? "No complete quarter yet. " + p.pending.map(qShort).join(", ") + " will appear here once all seven countries have reported it."
              : p.kind === "pm" && days < 92
                ? p.title.split(",")[0] + " was prime minister for " + days + " days, not long enough to be in office in the middle of any quarter, so no quarter is counted. Those months are counted for the prime ministers either side."
                : "No quarters to show for this period."}
          </p>
        )}
        {n && p.pending.length ? <p className="mt-3 text-xs text-muted-foreground">{p.pending.map(qShort).join(", ")} is not included yet because not all seven countries have reported it.</p> : null}
        {p.note ? <p className="mt-3 text-xs text-muted-foreground">{p.note}</p> : null}
      </Panel>
      <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">A government does not control the whole economy. World events, energy prices, interest rates set by the Bank of England, and decisions made before it took office all play a part, and their effects can take years to show. Short periods are affected more by one-off events. These figures show what happened while each was in office, not what caused it. Growth figures are revised, sometimes years later; this page uses the latest published.</p>
    </Section>
  );
}

type CRow = { name: string; group: string; pts: Record<number, number> };

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "UK vs the world" });
  const subtitle = useTextSetting({ name: "subtitle", label: "Section subtitle", initialValue: "How the UK compares with the other G7 economies, China and India on growth, prices, jobs, debt, tax and spending. All figures come from one source, the International Monetary Fund, so they are comparable." });

  const wQ = useAll(useRecords({ from: ds.world, select: worldSelect, count: 100 }));
  const mQ = useAll(useRecords({ from: ds.meta, select: metaSelect, count: 100 }));
  const loading = !(wQ.ready && mQ.ready) && !(wQ.failed || mQ.failed);
  const failed = wQ.failed || mQ.failed;

  const gQ = useAll(useRecords({ from: ds.g7, select: metaSelect, count: 100 }));
  const g7qQ = useAll(useRecords({ from: ds.g7q, select: g7qSelect, count: 500 }));
  const pmQ = useAll(useRecords({ from: ds.pms, select: pmSelect, count: 50 }));
  const g7 = useMemo(() => { const m: Record<string, string> = {}; gQ.rows.forEach((r) => { m[str(r.key)] = str(r.value); }); return m; }, [gQ.rows]);
  const meta = useMemo(() => { const m: Record<string, string> = {}; mQ.rows.forEach((r) => { m[str(r.key)] = str(r.value); }); return m; }, [mQ.rows]);

  const D = useMemo(() => {
    const m: Record<string, Record<string, CRow>> = {};
    wQ.rows.forEach((r) => {
      let raw: any[] = [];
      try { raw = JSON.parse(str(r.data) || "[]"); } catch (e) { raw = []; }
      const pts: Record<number, number> = {};
      raw.forEach((p: any) => { const yr = Number(p[0]), v = Number(p[1]); if (!isNaN(yr) && !isNaN(v)) pts[yr] = v; });
      const id = str(r.ind), code = str(r.code);
      if (!m[id]) m[id] = {};
      m[id][code] = { name: str(r.country) || NAMES[code] || code, group: str(r.group), pts };
    });
    return m;
  }, [wQ.rows]);

  const nowYear = new Date().getFullYear();
  const years = useMemo(() => {
    const ys = new Set<number>();
    Object.values(D).forEach((byC) => Object.values(byC).forEach((c) => Object.keys(c.pts).forEach((k) => ys.add(Number(k)))));
    return Array.from(ys).filter((y) => y >= 2005).sort((a, b) => b - a);
  }, [D]);
  const [yearSel, setYearSel] = useState<number>(0);
  const year = yearSel || (years.indexOf(nowYear - 1) >= 0 ? nowYear - 1 : years[0] || nowYear - 1);
  const isForecast = year >= nowYear;

  const [metricId, setMetricId] = useState<string>("NGDP_RPCH");
  const metric = METRICS.filter((m) => m.id === metricId)[0] || METRICS[0];
  const [from, setFrom] = useState<number>(2005);

  const valueAt = (id: string, code: string, yr: number): number | null => {
    const c = D[id] && D[id][code];
    if (!c) return null;
    const v = c.pts[yr];
    return v === undefined ? null : v;
  };
  const ranked = (id: string, yr: number) => ORDER.map((code) => ({ code, v: valueAt(id, code, yr) })).filter((r) => r.v !== null).sort((a, b) => (b.v as number) - (a.v as number)) as { code: string; v: number }[];
  const g7avg = (id: string, yr: number) => {
    const vs = G7.map((c) => valueAt(id, c, yr)).filter((v) => v !== null) as number[];
    return vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
  };

  const rk = ranked(metric.id, year);
  // share headlines: the UK's figure for a year, plus its rank where "highest" reads plainly
  const ukHead = (m: Metric, v: number, yr: number, pos: number, n: number): string => {
    const verb = yr >= nowYear ? " is forecast at " : " was ";
    if (m.id === "GGXCNL_NGDP") return "The UK government's " + (v < 0 ? "deficit" : "surplus") + (yr >= nowYear ? " is forecast at " : " was ") + nf(1, 1).format(Math.abs(v)) + "% of GDP in " + yr;
    const nm = m.id === "NGDPDPC" ? "GDP per person" : m.id === "PPPPC" ? "GDP per person, adjusted for prices," : (m.tile || m.short).toLowerCase();
    const val = fval(m, v) + (m.kind === "pct" && /GDP/.test(m.id) && m.id !== "NGDP_RPCH" ? " of GDP" : "");
    const base = "UK " + nm + verb + val + " in " + yr;
    const withRank = pos && n ? base + ", the " + (pos === 1 ? "highest" : ord(pos) + " highest") + " of " + n : base;
    return withRank.length > 95 ? base : withRank;
  };
  const rkMax = rk.length ? Math.max(...rk.map((r) => Math.abs(r.v))) : 1;

  const lineSeries: Ser[] = ORDER.filter((c) => D[metric.id] && D[metric.id][c]).map((c) => ({
    name: NAMES[c], color: CCOL[c], w: c === "GBR" ? 3.5 : 1.7, faint: c !== "GBR",
    pts: Object.keys(D[metric.id][c].pts).map(Number).filter((yr) => yr >= from).sort((a, b) => a - b).map((yr) => ({ x: yr, label: String(yr), v: D[metric.id][c].pts[yr] }))
  }));

  const [sortId, setSortId] = useState<string>("country");
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const TCOLS = METRICS.filter((m) => m.id !== "NGDPDPC");
  const tableRows = useMemo(() => {
    const rows = ORDER.map((code) => ({ code, name: NAMES[code], vals: TCOLS.map((m) => valueAt(m.id, code, year)) }));
    rows.sort((a, b) => {
      if (sortId === "country") return a.name.localeCompare(b.name) * sortDir;
      const i = TCOLS.findIndex((m) => m.id === sortId);
      const x = a.vals[i], y = b.vals[i];
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return (x - y) * sortDir;
    });
    return rows;
  }, [D, year, sortId, sortDir]);
  const onSort = (id: string) => { if (id === sortId) setSortDir(sortDir === 1 ? -1 : 1); else { setSortId(id); setSortDir(id === "country" ? 1 : -1); } };

  const srcUrl = meta["Source Link"] || "https://www.imf.org/external/datamapper";
  const ukCount = ORDER.length;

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
          <Eyebrow>UK and the world</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        )}
        {!loading && failed && <p className="rounded-[22px] border p-6 text-sm text-muted-foreground">The comparison figures could not be loaded just now. Please try again shortly.</p>}

        {!loading && !failed && (
          <>
            {gQ.ready && g7["Ranking"] ? <G7Growth g={g7} /> : null}
            {g7qQ.ready && pmQ.ready && g7qQ.rows.length && pmQ.rows.length ? <GrowthByTerm rows={g7qQ.rows} pmRows={pmQ.rows} /> : null}

            <div className="flex flex-wrap items-center gap-3 rounded-[22px] border bg-card p-4 text-sm shadow-sm">
              <label htmlFor="wy" className="font-medium">Year</label>
              <select id="wy" value={year} onChange={(e) => setYearSel(Number(e.target.value))} className="h-11 w-full min-w-0 rounded-xl border-2 bg-background px-3 text-base font-medium sm:w-auto sm:text-sm">
                {years.map((y) => <option key={y} value={y}>{y}{y >= nowYear ? " (IMF forecast)" : ""}</option>)}
              </select>
              <span className="text-xs text-muted-foreground">{isForecast ? "These figures are IMF estimates or forecasts and will be revised." : "Latest full year of figures."}</span>
            </div>

            <Section title={"How the UK Ranks in " + year} intro={"The UK's figure for each measure, where it ranks among the " + ukCount + " countries, and the average for the G7 (the UK, US, Canada, France, Germany, Italy and Japan). Rank 1 means the highest figure, which is not always the best result."}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {HEADLINES.map((id) => {
                  const m = METRICS.filter((x) => x.id === id)[0];
                  const v = valueAt(id, "GBR", year);
                  if (v === null) return null;
                  const r = ranked(id, year);
                  const pos = r.findIndex((x) => x.code === "GBR") + 1;
                  const av = g7avg(id, year);
                  const lbl = "UK " + (m.tile || m.short).toLowerCase() + ", " + year;
                  const l1 = pos ? ord(pos) + " highest of " + r.length : undefined;
                  const l2 = av !== null ? "G7 average " + fval(m, av) : undefined;
                  const sid = "uk-" + (m.tile || m.short).toLowerCase().replace(/[^a-z0-9]+/g, "-");
                  const spec = (): ShareSpec => ({ id: sid, title: lbl, topic: "UK vs the world", date: String(year), headline: ukHead(m, v, year, pos, r.length), subtitle: (isForecast ? "IMF estimate or forecast. " : "") + "Compared with the rest of the G7, China and India", figure: fval(m, v), figureNote: [l1 ? l1 + " (1st is the highest figure, not always the best result)." : "", l2 ? l2 + "." : ""].filter(Boolean).join(" "), foot: "Source: IMF World Economic Outlook · " + (isForecast ? year + " figures are IMF estimates or forecasts" : String(year)) });
                  return <Stat key={id} shareId={sid} share={spec} accent={m.accent} label={lbl} big={fval(m, v)} line1={l1} line2={l2} />;
                })}
              </div>
            </Section>

            <Section title="All Countries Side by Side" intro={"Every measure for " + year + ". Click a heading to sort. The UK row is highlighted."}>
              <div className="overflow-x-auto rounded-[22px] border bg-card shadow-sm">
                <table className="w-full min-w-[820px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-3 font-semibold"><button type="button" onClick={() => onSort("country")} className="uppercase tracking-wider hover:text-foreground">Country{sortId === "country" ? (sortDir === 1 ? " ▲" : " ▼") : ""}</button></th>
                      {TCOLS.map((m) => (
                        <th key={m.id} className="px-3 py-3 text-right font-semibold"><button type="button" onClick={() => onSort(m.id)} className="uppercase tracking-wider hover:text-foreground">{m.short}{sortId === m.id ? (sortDir === 1 ? " ▲" : " ▼") : ""}</button></th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.map((r) => (
                      <tr key={r.code} className={"border-b last:border-0 " + (r.code === "GBR" ? "bg-[var(--c-raised)] font-semibold dark:bg-white/10" : "")}>
                        <td className="px-4 py-2.5"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: CCOL[r.code] }} />{r.name}</td>
                        {r.vals.map((v, i) => <td key={TCOLS[i].id} className="px-3 py-2.5 text-right tabular-nums">{v !== null ? fval(TCOLS[i], v) : "–"}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <p className="max-w-full text-xs leading-relaxed text-muted-foreground">GDP per person (US dollars) is in the chart section below. A dash means the IMF has no figure for that year. On a phone, swipe the table sideways to see every column.</p>
              </div>
            </Section>

            <Section title="Compare One Measure" intro="Pick a measure to see the ranking for the chosen year and how every country has moved over time. The UK is the thick light green line.">
              <div className="flex flex-wrap gap-2">
                {METRICS.map((m) => <Pill key={m.id} on={metricId === m.id} onClick={() => setMetricId(m.id)}>{m.short}</Pill>)}
              </div>
              <div className="grid gap-4 md:grid-cols-5">
                <div className="md:col-span-2">
                  <Panel shareId="ranking" share={() => {
                    const pos = rk.findIndex((r) => r.code === "GBR") + 1;
                    const ukv = pos ? rk[pos - 1].v : null;
                    return { id: "ranking", title: "UK vs the world: " + metric.title + ", " + year, topic: "UK vs the world", date: String(year), headline: ukv !== null ? ukHead(metric, ukv, year, pos, rk.length) : undefined, subtitle: (isForecast ? "IMF estimates or forecasts. " : "") + "Highest to lowest. The UK is in light green.", bars: rk.map((r) => ({ label: NAMES[r.code], value: r.v, text: fval(metric, r.v), hi: r.code === "GBR", color: r.code === "GBR" ? BRASS : SV.stone })), foot: "Source: IMF World Economic Outlook · " + (isForecast ? year + " figures are IMF estimates or forecasts" : String(year)) };
                  }} title={"UK vs the world: " + metric.title.charAt(0).toLowerCase() + metric.title.slice(1) + ", " + year} foot={<span>{metric.note} Source: <a href={srcUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">IMF</a>.</span>}>
                    <div className="space-y-2.5">
                      {rk.map((r) => (
                        <div key={r.code}>
                          <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className={"truncate " + (r.code === "GBR" ? "font-semibold" : "")}>{NAMES[r.code]}</span>
                            <span className={"shrink-0 tabular-nums " + (r.code === "GBR" ? "font-bold" : "font-semibold")}>{fval(metric, r.v)}</span>
                          </div>
                          <div className="mt-1 h-2 rounded-full bg-muted">
                            <div className="h-2 rounded-full" style={{ backgroundColor: r.code === "GBR" ? "var(--c-s3)" : C.grey, width: Math.max(1.5, Math.min(100, (Math.abs(r.v) / (rkMax || 1)) * 100)) + "%" }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </Panel>
                </div>
                <div className="md:col-span-3">
                  <Panel shareId="over-time" share={() => {
                    const ser = lineSeries.filter((s) => s.pts.length);
                    const uk = ser.filter((s) => s.name === NAMES.GBR)[0];
                    const base = (uk || ser[0]).pts;
                    const n = Math.min(5, base.length);
                    const ticks = Array.from(new Set(Array.from({ length: n }, (_, i) => Math.round((i * (base.length - 1)) / (n - 1 || 1))))).map((i) => ({ x: base[i].x, label: base[i].label }));
                    const ordered = ser.filter((s) => s !== uk).concat(uk ? [uk] : []);
                    const ue = uk && uk.pts.length ? uk.pts[uk.pts.length - 1] : null;
                    return { id: "over-time", title: "UK vs the world: " + metric.title + " over time", topic: "UK vs the world", date: base.length ? base[0].label + " to " + base[base.length - 1].label : undefined, headline: ue ? ukHead(metric, ue.v, ue.x, 0, 0) : undefined, subtitle: "The UK (light green) against the rest of the G7, China and India, from " + from + ". " + nowYear + " onwards: IMF estimates and forecasts.", lines: ordered.map((s) => { const e = s.pts[s.pts.length - 1]; return { pts: s.pts.map((p) => ({ x: p.x, y: p.v })), color: s.color, w: s === uk ? 6 : 2.5, label: s === uk ? "UK " + fval(metric, e.v) + " (" + e.label + (e.x >= nowYear ? ", forecast" : "") + ")" : "" }; }), xTicks: ticks, yFmt: ftick(metric), foot: "Source: IMF World Economic Outlook · " + nowYear + " onwards: IMF estimates and forecasts" };
                  }} title={"UK vs the world: " + metric.title.charAt(0).toLowerCase() + metric.title.slice(1) + " over time"} foot={<span>Shaded area: IMF estimates and forecasts. Source: <a href={srcUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">IMF</a>.</span>}>
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium">From</span>
                      {[2000, 2005, 2010, 2015, 2020].map((y) => <Pill key={y} on={from === y} onClick={() => setFrom(y)}>{String(y)}</Pill>)}
                    </div>
                    <LineChart label={metric.title + " over time"} series={lineSeries} fmtTick={ftick(metric)} fmtTip={(v) => fval(metric, v)} marker={nowYear} tipSuffix={(xv) => (xv >= nowYear ? " (forecast)" : "")} />
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      {ORDER.map((c) => <span key={c} className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ backgroundColor: CCOL[c], height: c === "GBR" ? 3 : 2 }} />{NAMES[c]}</span>)}
                    </div>
                  </Panel>
                </div>
              </div>
            </Section>

            <div className="rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">What these figures mean</p>
              </div>
              <ExpandInfo q="What is the G7?">
                A group of seven large, wealthy democracies: the UK, the United States, Canada, France, Germany, Italy and Japan. China and India are shown too because they are among the world's biggest economies, but they are not in the G7 average.
              </ExpandInfo>
              <ExpandInfo q="Why do people say different things about the UK being the fastest-growing G7 economy?">
                Because it depends on what is measured. Quarterly growth (one quarter on the one before) moves around a lot, so the UK can be fastest one quarter and further down the next. Growth on a year earlier, and the IMF's forecast for the whole year, can give a different order. Growth figures are also first estimates and are often revised. The section at the top of this page shows all of these side by side.
              </ExpandInfo>
              <ExpandInfo q="What does 'real' GDP growth mean?">
                GDP measures everything an economy produces. 'Real' growth strips out price rises, so it shows whether the economy is actually producing more, not just charging more.
              </ExpandInfo>
              <ExpandInfo q="Why is the UK's debt different from the ONS figure?">
                The IMF uses gross debt (everything the government owes) so that countries can be compared on the same basis. The ONS headline on the Key Economic Indicators page is net debt, which subtracts some of the government's cash and liquid assets, so it is lower.
              </ExpandInfo>
              <ExpandInfo q="What is the deficit?">
                The gap between what a government spends and what it collects in a year. A deficit (shown as a negative number) has to be covered by borrowing, which adds to debt.
              </ExpandInfo>
              <ExpandInfo q="Why are some years marked as forecasts?">
                The IMF publishes estimates for the current year and forecasts for future years, updated each April and October. They are its best guess and are often revised.
              </ExpandInfo>
              <p className="pt-3 text-sm text-muted-foreground">
                See the latest official UK figures on <a href="/tax-fiscal-spending-key-economic-indicators-page" className={LINK}>Key Economic Indicators</a>, take-home pay and prices by country in <a href="/cost-of-living-by-capital" className={LINK}>Cost of Living by Capital</a>, and UK defence spending against NATO allies on the <a href="/defence-resilience-page" className={LINK}>Defence page</a>.
              </p>
            </div>

            <section className="space-y-2 rounded-[22px] p-5 text-sm leading-relaxed md:p-6" style={{ background: CREAM }}>
              <h2 className="text-lg font-bold">About These Figures</h2>
              <p>Source: <a href={srcUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{meta["Source"] || "International Monetary Fund"}</a>. {meta["Last Checked"] ? "Checked for updates on " + meta["Last Checked"] + ". " : ""}The IMF updates its forecasts in April and October.</p>
              <p>{meta["Forecast Note"] || "Years from the current year onwards are IMF estimates or forecasts."} Countries define and measure some figures differently, for example unemployment, so treat small gaps with care, particularly for China and India.</p>
              <p>{meta["Debt Note"] || ""}</p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
