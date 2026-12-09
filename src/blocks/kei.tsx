import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";

const GREEN = "var(--c-ink)";
const BRASS = "var(--c-s3)"; // mint, the second colour (was mustard)

// ---------- The Civic 10DS card look (as on the Immigration page) ----------
const MINT = "var(--c-s3)";
const CREAM = "var(--c-card)";
const LEAD_CSS = ".c10-lead{background:var(--c-ink) !important;border-color:var(--c-ink) !important;color:var(--c-card)}.c10-lead .text-muted-foreground{color:var(--c-raised) !important}.c10-lead .text-foreground,.c10-lead .text-card-foreground{color:var(--c-card) !important}.c10-lead button{color:var(--c-raised)}.c10-lead .bg-card.shadow-lg{color:var(--c-ink)}.c10-lead .bg-card.shadow-lg button{color:var(--c-ink) !important}.c10-lead .bg-card.shadow-lg [style*='color']{color:var(--c-ink) !important}.c10-lead .bg-card.shadow-lg [class*='bg-muted']{background:transparent !important}.c10-lead .bg-card.shadow-lg button:hover{background:var(--c-raised) !important}";
function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: GREEN }}>
      <span className="inline-block h-[3px] w-5 rounded" style={{ background: MINT }} />
      {children}
    </div>
  );
}
/** Green footer on every card: the 10 mark, the name, and where the figures come from. pad matches the card's own padding. */
function BrandStrip({ source, href, pad = "p5", dark, compact }: { source?: string; href?: string; pad?: "p4" | "p5" | "p5s" | "none"; dark?: boolean; compact?: boolean }) {
  const m = pad === "p4" ? "-mx-4 -mb-4 px-4 md:-mx-5 md:-mb-5 md:px-5" : pad === "p5" ? "-mx-5 -mb-5 px-5 md:-mx-6 md:-mb-6 md:px-6" : pad === "p5s" ? "-mx-5 -mb-5 px-5" : "px-5 md:px-6";
  const cls = (compact ? "" : "ml-auto text-right ") + "min-w-0 truncate text-[11px]";
  return (
    <div className="mt-auto pt-5">
      <div className={"flex items-center gap-2 rounded-b-[22px] py-2.5 " + m} style={{ background: dark ? "var(--c-ink)" : GREEN }}>
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-white text-[10px] font-extrabold" style={{ color: GREEN }}>10</span>
        {compact ? null : <span className="whitespace-nowrap text-[12px] font-bold text-white">Civic 10 Downing Street</span>}
        {source ? (href ? <a href={href} target="_blank" rel="noreferrer" className={cls + " underline-offset-2 hover:underline"} style={{ color: "var(--c-comp)" }}>{source}</a> : <span className={cls} style={{ color: "var(--c-comp)" }}>{source}</span>) : null}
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
const SHARE_TOPIC = "Economy";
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
    const n = Math.max(1, Math.min(spec.bars.length, Math.floor((bottom - top) / 40)));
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
const LINK = "font-medium text-foreground underline underline-offset-2";

const ds = datasource.define({ macro: "macro", holders: "holders", trend: "trend", pms: "pms" });
const pmSelect = q.select({ pm: "Prime Minister", party: "Party", start: "Took Office", end: "Left Office" });
// sheet dates can arrive as "1979-05-04" or a timestamp; noon UTC keeps the calendar day whatever the time zone
function pmDay(v: unknown): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  const t = Date.parse(s);
  if (isNaN(t)) return null;
  const d = new Date(t + 12 * 3600000);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12);
}
type PmT = { name: string; party: string; start: number; end: number | null };
const holderSelect = q.select({ order: "Order", holder: "Holder", label: "Plain label", value: "Value £bn", share: "Share %", note: "Note", period: "Period", source: "Source" });
const trendSelect = q.select({ year: "Year (end March)", pension: "Pension funds and insurers %", overseas: "Overseas %", boe: "Bank of England %" });
const URL_DMO = "https://www.dmo.gov.uk/data/gilt-market/";
const URL_DMO_QR = "https://dmo.gov.uk/media/r2ejghpr/apr-jun-2026a.pdf";
// More detail shown when a row in "Who the UK's debt is owed to" is tapped, keyed by Order in Debt_Holders
const HOLDER_MORE: Record<number, string> = {
  1: "Anyone based outside the UK: foreign central banks and governments, sovereign wealth funds, pension funds, insurers and investment funds. The UK does not publish which countries these investors are in. Many gilts are held through banks and settlement systems in financial centres such as Luxembourg and Belgium, so even international surveys cannot reliably say who the final owners are. The overseas share was about a quarter in 2006 and has crept up to about a third.",
  2: "UK pension schemes, especially final-salary (defined benefit) schemes, and life insurers buy gilts, often long-dated and inflation-linked ones, to match payments they will owe people decades from now. They used to be the biggest holders by far, with 57% in 2006. Their share has fallen as final-salary schemes have closed to new members and shrunk.",
  3: "Investment funds, unit trusts, hedge funds, other financial companies and ordinary UK businesses. Hedge funds trade gilts actively, so this group's holdings can change quickly.",
  4: "The Bank of England bought gilts between 2009 and 2021 under quantitative easing (QE), to push down borrowing costs and support the economy. Since 2022 it has been shrinking those holdings, known as quantitative tightening, by letting gilts mature and selling some. Its share peaked at about a third in 2022 and 2023. The Treasury covers any losses the Bank makes on these gilts.",
  5: "UK banks and building societies hold gilts because they are safe and easy to sell quickly. Rules require banks to keep a stock of assets like this so they can pay out if lots of customers withdraw money at once.",
  6: "Very few gilts are owned directly by people, for example through a share-dealing account. Most people's stake is indirect, through their pension or investment funds. Money in NS&I accounts and Premium Bonds is also government borrowing, but it is counted separately and is not part of these figures.",
  7: "Councils and publicly owned companies hold very few gilts.",
};


const macroSelect = q.select({ id: "Series ID", label: "Label", unit: "Unit", freq: "Frequency", source: "Source", period: "Latest Period", value: "Latest Value", status: "Status", fetched: "Fetched At", data: "Data (JSON)" });

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const fmt = (v: number) => nf(0, 0).format(v);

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
type Ser = { name: string; pts: TP[]; color?: string; dash?: boolean };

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

function useWidth() {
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
  return { wrap, cw };
}

function LineChart({ series, fmtTick, fmtTip, label, height = 220 }: { series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; label: string; height?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const { wrap, cw } = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.pts);
  if (all.length < 2) return <p className="py-8 text-center text-sm text-muted-foreground">Not enough data to chart.</p>;
  const W = Math.max(240, cw), H = height, L = 58, R = 14, T = 14, B = 28;
  const xs = all.map((p) => p.x);
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const vmin = Math.min(...all.map((p) => p.v)), vmax = Math.max(...all.map((p) => p.v));
  const pad = (vmax - vmin) * 0.12 || Math.abs(vmax) * 0.05 || 1;
  const lo0 = vmin - pad, hi0 = vmax + pad;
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
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? "stroke-muted-foreground" : "stroke-border"} strokeWidth={1} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground" fontSize={10.5}>{fmtTick(v)}</text>
          </g>
        ))}
        {labelIdx.map((i) => (
          <text key={uniq[i][1]} x={x(uniq[i][0])} y={H - 8} textAnchor={i === 0 ? "start" : i === uniq.length - 1 ? "end" : "middle"} className="fill-muted-foreground" fontSize={10.5}>{uniq[i][1]}</text>
        ))}
        {series.map((s) => {
          const d = smoothPath(s.pts.map((p) => ({ px: x(p.x), py: y(p.v) })));
          const col = s.color || "currentColor";
          return (
            <g key={s.name}>
              <path d={d} fill="none" stroke={col} strokeDasharray={s.dash ? "6 4" : undefined} strokeWidth={s.dash ? 1.8 : 2.5} strokeLinejoin="round" strokeLinecap="round" />
              {!dense && !s.dash && s.pts.map((p) => <circle key={p.x} cx={x(p.x)} cy={y(p.v)} r={2.5} fill={col} />)}
              {!s.dash && s.pts.length > 0 && <circle cx={x(s.pts[s.pts.length - 1].x)} cy={y(s.pts[s.pts.length - 1].v)} r={4.5} fill={col} />}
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

function BarChart({ pts, fmtTick, fmtTip, label, height = 220, pos, neg, pms }: { pts: TP[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; label: string; height?: number; pos: string; neg: string; pms?: PmT[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const { wrap, cw } = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  if (pts.length < 2) return <p className="py-8 text-center text-sm text-muted-foreground">Not enough data to chart.</p>;
  const W = Math.max(240, cw), H = height, L = 58, R = 14, T = 14, B = 28;
  const vmin = Math.min(0, ...pts.map((p) => p.v)), vmax = Math.max(0, ...pts.map((p) => p.v));
  const step = niceStep((vmax - vmin || 1) / 4);
  const lo = Math.floor(vmin / step) * step, hi = Math.ceil(vmax / step) * step;
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const slot = (W - L - R) / pts.length;
  const bw = Math.max(1.5, slot * 0.72);
  const bx = (i: number) => L + slot * i + (slot - bw) / 2;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  // who was prime minister in the middle of each quarter (bars are dated by the first day of the quarter)
  const pmOf = (x: number) => (pms || []).filter((p) => p.start <= x + 45.5 * 86400000 && (p.end === null || x + 45.5 * 86400000 < p.end)).slice(-1)[0];
  const marks: { i: number; name: string; showLabel: boolean; row: number; left: boolean }[] = [];
  if (pms && pms.length) {
    const lastEnd = [-1e9, -1e9];
    pts.forEach((p, i) => {
      if (i === 0) return;
      const a = pmOf(pts[i - 1].x), b = pmOf(p.x);
      if (b && a !== b) {
        const x = L + slot * i;
        const nm = b.name.split(" ").slice(-1)[0];
        const w = nm.length * 6.2;
        const left = x + 3 + w > W - R + 4;
        const from = left ? x - 3 - w : x + 3, to = left ? x - 3 : x + 3 + w;
        const row = from > lastEnd[0] + 6 ? 0 : from > lastEnd[1] + 6 ? 1 : -1;
        if (row >= 0) lastEnd[row] = to;
        marks.push({ i, name: nm, showLabel: row >= 0, row: Math.max(0, row), left });
      }
    });
  }
  const nLab = Math.min(W < 380 ? 3 : 4, pts.length);
  const labelIdx = Array.from(new Set(Array.from({ length: nLab }, (_, i) => Math.round((i * (pts.length - 1)) / (nLab - 1 || 1)))));
  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.min(pts.length - 1, Math.max(0, Math.floor((px - L) / slot))));
  };
  return (
    <div className="relative" ref={wrap}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label={label}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? "stroke-muted-foreground" : "stroke-border"} strokeWidth={1} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground" fontSize={10.5}>{fmtTick(v)}</text>
          </g>
        ))}
        {labelIdx.map((i) => (
          <text key={pts[i].label + i} x={bx(i) + bw / 2} y={H - 8} textAnchor={i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle"} className="fill-muted-foreground" fontSize={10.5}>{pts[i].label}</text>
        ))}
        {pts.map((p, i) => (
          <rect key={p.x} x={bx(i)} width={bw} y={Math.min(y(0), y(p.v))} height={Math.max(1, Math.abs(y(p.v) - y(0)))} rx={bw > 6 ? 2 : 0} fill={p.v >= 0 ? pos : neg} opacity={hover === null || hover === i ? 1 : 0.55} />
        ))}
        {marks.map((m) => (
          <g key={"pm" + m.i}>
            <line x1={L + slot * m.i} x2={L + slot * m.i} y1={T - 2} y2={H - B} stroke="var(--c-muted)" strokeWidth={1} strokeDasharray="3 3" />
            {m.showLabel ? <text x={L + slot * m.i + (m.left ? -3 : 3)} y={T + 6 + m.row * 12} textAnchor={m.left ? "end" : "start"} className="fill-muted-foreground" fontSize={10}>{m.name}</text> : null}
          </g>
        ))}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-md" style={{ left: Math.min(Math.max(((bx(hover) + bw / 2) / W) * 100, 16), 84) + "%", transform: "translateX(-50%)" }}>
          <p className="font-semibold">{pts[hover].label}</p>
          <p className="tabular-nums">{fmtTip(pts[hover].v)}</p>
          {pmOf(pts[hover].x) ? <p className="text-muted-foreground">Prime minister: {pmOf(pts[hover].x)!.name}</p> : null}
        </div>
      )}
    </div>
  );
}

function Legend({ series }: { series: Ser[] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
      {series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ backgroundColor: s.color }} />{s.name}</span>)}
    </div>
  );
}

function ChartCard({ title, big, sub, children, legend, source, url, note, accent, share, shareId }: { share?: () => ShareSpec; shareId?: string; accent?: string; title: string; big?: string; sub?: string; children: React.ReactNode; legend?: Ser[]; source: string; url?: string; note?: string }) {
  return (
    <div data-share-id={shareId} className="flex h-full min-w-0 flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={{ borderTop: "4px solid " + (accent || GREEN) }}>
      <CardHead title={/\bUK\b/.test(title) ? title : "UK " + (title.charAt(1) === title.charAt(1).toUpperCase() || /^Bank Rate/.test(title) ? title : title.charAt(0).toLowerCase() + title.slice(1))} share={share} />
      {big ? (
        <div className="mt-2.5 flex items-end gap-3">
          <p className="text-3xl font-bold leading-none tracking-tight tabular-nums">{big}</p>
          {sub ? <p className="pb-0.5 text-[13px] text-muted-foreground">{sub}</p> : null}
        </div>
      ) : null}
      <div className="mt-3 min-w-0 flex-1">{children}</div>
      {legend && legend.length > 1 ? <Legend series={legend} /> : null}
      {note ? <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{note}</p> : null}
      <BrandStrip source={source} href={url} pad="p5s" />
    </div>
  );
}

// A closed section shows its title and a Show charts button, so the page stays short. It opens when tapped,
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
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-semibold shadow-sm hover:bg-muted/40" style={{ color: GREEN }}>
            {open ? "Hide charts" : "Show charts"}
            <ChevronDown className={"h-4 w-4 transition-transform " + (open ? "rotate-180" : "")} />
          </button>
        ) : null}
      </div>
      {open ? children : null}
    </section>
  );
}

function Stat({ accent, label, big, delta, period, note, source, url, share, shareId, lead }: { accent: string; label: string; big: string; delta?: string; period: string; note?: string; source: string; url: string; share?: () => ShareSpec; shareId?: string; lead?: boolean }) {
  return (
    <div data-share-id={shareId} className={"flex h-full min-w-0 flex-col rounded-[22px] border border-t-4 bg-card p-5 text-card-foreground shadow-sm" + (lead ? " c10-lead" : "")} style={{ borderTopColor: lead ? GREEN : accent }}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          {share ? <div className="-my-2.5 -mr-2"><ShareMenu spec={share} /></div> : null}
        </div>
        <p className="mt-2.5 text-4xl font-bold leading-none tracking-tight tabular-nums">{big}</p>
        {delta ? <p className="mt-2 text-[13px] font-medium text-muted-foreground">{delta}</p> : <p className="mt-2 h-4" />}
        {note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{note}</p> : null}
      </div>
      <BrandStrip source={period + " · " + source} href={url} pad="p5s" compact dark={lead} />
    </div>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={"rounded-full border px-3 py-1 text-xs font-medium transition-colors " + (on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground")}>{children}</button>;
}

/* ---------- page ---------- */
const C = { green: "var(--c-ink)", charcoal: "var(--c-ink)", stone: "var(--c-comp)", warn: "var(--c-warn)", grey: "var(--c-muted)" };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const URL_ONS = "https://www.ons.gov.uk";
const URL_BOE = "https://www.bankofengland.co.uk/boeapps/database/";
const URL_HPI = "https://www.gov.uk/government/collections/uk-house-price-index-reports";
const URL_CPI = "https://www.ons.gov.uk/economy/inflationandpriceindices";
const URL_GDP = "https://www.ons.gov.uk/economy/grossdomesticproductgdp";
const URL_UNE = "https://www.ons.gov.uk/employmentandlabourmarket/peoplenotinwork/unemployment";
const URL_PSF = "https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance";
const URL_EARN = "https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/earningsandworkinghours";
const pct1 = (v: number) => nf(1, 1).format(v) + "%";
const pts1 = (d: number) => (d > 0 ? "▲ " : d < 0 ? "▼ " : "• ") + nf(1, 2).format(Math.abs(d)) + " pts";
const gbp = (v: number) => "£" + fmt(v);
const bnF = (v: number) => (v < 0 ? "−" : "") + "£" + fmt(Math.abs(v)) + "bn";
const RANGES: { key: string; label: string; years: number }[] = [{ key: "5", label: "5 years", years: 5 }, { key: "10", label: "10 years", years: 10 }, { key: "25", label: "25 years", years: 25 }, { key: "all", label: "All data", years: 0 }];

type SeriesInfo = { id: string; label: string; unit: string; source: string; period: string; value: number | null; status: string; fetched: string; pts: TP[] };

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Key Economic Indicators" });
  const subtitle = useTextSetting({ name: "subtitle", label: "Section subtitle", initialValue: "Inflation, growth, debt, interest rates, jobs, pay and house prices over time. Every line comes from official statistics and updates automatically." });

  const mQ = useAll(useRecords({ from: ds.macro, select: macroSelect, count: 100 }));
  const pmQ = useAll(useRecords({ from: ds.pms, select: pmSelect, count: 50 }));
  const pmTerms = useMemo(() => pmQ.rows.map((r) => ({ name: str(r.pm), party: str(r.party), start: pmDay(r.start) as number, end: pmDay(r.end) })).filter((p) => p.name && p.start).sort((a, b) => a.start - b.start) as PmT[], [pmQ.rows]);
  const loading = !mQ.ready && !mQ.failed;
  const failed = mQ.failed;
  // Who holds UK government bonds (gilts): DMO Quarterly Review, gilt holdings by sector (ONS data)
  const hQ = useAll(useRecords({ from: ds.holders, select: holderSelect, count: 20 }));
  const tQ = useAll(useRecords({ from: ds.trend, select: trendSelect, count: 60 }));
  const holders = useMemo(
    () =>
      hQ.rows
        .map((r) => ({ order: toNum(r.order) ?? 99, label: str(r.label) || str(r.holder), note: str(r.note), value: toNum(r.value), share: toNum(r.share), period: str(r.period) }))
        .filter((h) => h.label && h.value !== null && h.share !== null && (h.share as number) >= 0.05)
        .sort((a, b) => a.order - b.order),
    [hQ.rows]
  );
  const holdersTotal = holders.reduce((s, h) => s + (h.value as number), 0);
  const holdersPeriod = holders.length ? holders[0].period : "";
  const trendSeries: Ser[] = useMemo(() => {
    const rows = tQ.rows
      .map((r) => ({ y: toNum(r.year), p: toNum(r.pension), o: toNum(r.overseas), b: toNum(r.boe) }))
      .filter((r) => r.y !== null)
      .sort((a, b) => (a.y as number) - (b.y as number));
    const mk = (k: "p" | "o" | "b"): TP[] => rows.filter((r) => r[k] !== null).map((r) => ({ x: Date.UTC(r.y as number, 2, 31), label: "Mar " + r.y, v: r[k] as number }));
    return [
      { name: "Overseas investors", pts: mk("o"), color: C.green },
      { name: "UK pension funds and insurers", pts: mk("p"), color: BRASS },
      { name: "Bank of England", pts: mk("b"), color: C.stone },
    ].filter((s) => s.pts.length > 1);
  }, [tQ.rows]);
  const maxShare = Math.max(1, ...holders.map((h) => h.share as number));
  const [openHolder, setOpenHolder] = useState<number | null>(null);
  const shareHolders = (): ShareSpec => {
    const top = holders[0];
    return {
      id: "debt-holders",
      title: "Who holds UK government debt",
      topic: "Economy",
      date: holdersPeriod,
      headline: top ? nf(1, 1).format(top.share as number) + "% of UK government bonds are held by " + top.label.toLowerCase() : undefined,
      subtitle: "Gilts by holder, market value, £" + nf(2, 2).format(holdersTotal / 1000) + "tn in total",
      bars: holders.map((h, i) => ({ label: h.label, value: h.share as number, text: nf(1, 1).format(h.share as number) + "%", hi: i === 0 })),
      foot: "Source: Debt Management Office, Quarterly Review (ONS data) · gilt holdings by sector, market values",
    };
  };

  const S = useMemo(() => {
    const m: Record<string, SeriesInfo> = {};
    mQ.rows.forEach((r) => {
      let raw: any[] = [];
      try { raw = JSON.parse(str(r.data) || "[]"); } catch (e) { raw = []; }
      const pts: TP[] = raw.map((p: any) => {
        const ts = Date.parse(String(p[0]));
        const d = new Date(ts);
        return { x: ts, label: isNaN(ts) ? String(p[0]) : MON[d.getUTCMonth()] + " " + d.getUTCFullYear(), v: Number(p[1]) };
      }).filter((p: TP) => !isNaN(p.x) && !isNaN(p.v)).sort((a: TP, b: TP) => a.x - b.x);
      let fetched = str(r.fetched);
      const fd = Date.parse(fetched);
      if (!isNaN(fd) && /^\d{4}-/.test(fetched)) fetched = new Date(fd).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      m[str(r.id)] = { id: str(r.id), label: str(r.label), unit: str(r.unit), source: str(r.source), period: str(r.period), value: toNum(r.value), status: str(r.status), fetched, pts };
    });
    return m;
  }, [mQ.rows]);

  const [rng, setRng] = useState<string>("10");
  const years = (RANGES.find((r) => r.key === rng) || RANGES[1]).years;
  const win = (pts: TP[]): TP[] => {
    if (!years || !pts.length) return pts;
    const cut = pts[pts.length - 1].x - years * 365.25 * 86400000;
    return pts.filter((p) => p.x >= cut);
  };
  const last = (id: string) => { const s = S[id]; return s && s.pts.length ? s.pts[s.pts.length - 1] : undefined; };
  const has = (id: string) => !!(S[id] && S[id].pts.length > 1);
  const target = (id: string): TP[] => win(S[id] ? S[id].pts : []).map((p) => ({ x: p.x, label: p.label, v: 2 }));
  // share images: built from the same windowed series each chart draws
  const sTicks = (pts: TP[]) => { const n = Math.min(5, pts.length); return Array.from(new Set(Array.from({ length: n }, (_, i) => Math.round((i * (pts.length - 1)) / (n - 1 || 1))))).map((i) => ({ x: pts[i].x, label: pts[i].label })); };
  const lastOf = (pts: TP[]) => (pts.length ? pts[pts.length - 1].v : 0);
  const kLine = (id: string, title: string, foot: string, yFmt: (v: number) => string, lines: { pts: TP[]; color: string; dashed?: boolean; label: string }[], hl?: { headline?: string; change?: string }) => (): ShareSpec => {
    const base = lines[0].pts;
    return { id, title, topic: "Economy", date: base.length ? base[base.length - 1].label : undefined, headline: hl && hl.headline, change: hl && hl.change, subtitle: base.length ? base[0].label + " to " + base[base.length - 1].label : undefined, lines: lines.map((l) => ({ pts: l.pts.map((p) => ({ x: p.x, y: p.v })), color: l.color, dashed: l.dashed, label: l.label })), xTicks: sTicks(base), yFmt, foot };
  };
  // share headlines: plain change over the window the chart shows
  const ptsW = (v: number) => nf(1, 2).format(v) + " points";
  const since = (pts: TP[], f: (v: number) => string, pre: string): { headline?: string; change?: string } => {
    if (pts.length < 2) return { headline: pre };
    const a = pts[0], b = pts[pts.length - 1], d = b.v - a.v;
    if (d === 0) return { headline: pre + ", unchanged since " + a.label, change: "• unchanged since " + a.label };
    return { headline: pre + ", " + (d > 0 ? "up " : "down ") + f(Math.abs(d)) + " since " + a.label, change: (d > 0 ? "▲ " : "▼ ") + f(Math.abs(d)) + " since " + a.label };
  };
  const pctTick = (v: number) => nf(0, 1).format(v) + "%";

  const upd = useMemo(() => {
    const f = Object.values(S).map((s) => s.fetched).filter(Boolean) as string[];
    return f.length ? f.reduce((a, b) => ((Date.parse(b) || 0) > (Date.parse(a) || 0) ? b : a), f[0]) : "";
  }, [S]);
  const stale = Object.values(S).filter((s) => s.status === "stale" || s.status === "check").map((s) => s.label);

  const cpi = S["cpi"], gdp = S["gdp_qoq"], une = S["unemployment"], dgdp = S["debt_gdp"], dbn = S["debt_bn"], bor = S["borrowing_12m"], br = S["bank_rate"], gilt = S["gilt_10y"], earn = S["earnings"], hp = S["house_price"], hpc = S["house_price_chg"];
  const stat = (s: SeriesInfo | undefined, accent: string, label: string, kind: "pct" | "pct2" | "bn" | "gbp", note: string, url: string) => {
    if (!s || s.value === null) return null;
    const pv = s.pts.length > 1 ? s.pts[s.pts.length - 2].v : null;
    const big = kind === "pct2" ? nf(2, 2).format(s.value) + "%" : kind === "pct" ? pct1(s.value) : kind === "bn" ? "£" + fmt(s.value) + "bn" : gbp(s.value);
    const delta = pv === null ? undefined : kind === "gbp" ? (s.value >= pv ? "▲ " : "▼ ") + pct1(Math.abs(((s.value - pv) / pv) * 100)) + " on previous month" : kind === "bn" ? (s.value >= pv ? "▲ £" : "▼ £") + fmt(Math.abs(s.value - pv)) + "bn on previous month" : pts1(s.value - pv) + " on previous period";
    const sid = "kpi-" + s.id.replace(/_/g, "-");
    const tl = label.charAt(1) === label.charAt(1).toUpperCase() || /^Bank/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1);
    const spec = (): ShareSpec => {
      const n = s.pts.length;
      const fmtV = (v: number) => (kind === "pct2" ? nf(2, 2).format(v) + "%" : kind === "pct" ? pct1(v) : kind === "bn" ? "£" + fmt(v) + "bn" : gbp(v));
      const subj = "UK " + tl;
      let headline: string | undefined = subj + " is " + big;
      let change: string | undefined;
      const val = s.value as number;
      if (s.id === "bank_rate" && n > 1) {
        // the change since the rate last moved
        let k = n - 1;
        while (k > 0 && s.pts[k - 1].v === s.pts[n - 1].v) k--;
        if (k > 0) {
          const d = s.pts[n - 1].v - s.pts[k - 1].v;
          const when = s.pts[k].label;
          change = (d > 0 ? "▲ " : "▼ ") + nf(0, 2).format(Math.abs(d)) + " points since " + when;
          headline = "Bank Rate is " + big + ", " + (d > 0 ? "up " : "down ") + nf(0, 2).format(Math.abs(d)) + " points since " + when;
        } else headline = "Bank Rate is " + big;
      } else if (pv !== null && n > 1) {
        const per = s.pts[n - 1].x - s.pts[n - 2].x > 60 * 86400000 ? "quarter" : "month";
        const d = val - pv;
        if (kind === "gbp" || kind === "bn") {
          const dt = kind === "gbp" ? pct1(Math.abs((d / pv) * 100)) : "£" + fmt(Math.abs(d)) + "bn";
          change = (d >= 0 ? "▲ " : "▼ ") + dt + " on the previous " + per;
          headline = d === 0 ? subj + " is " + big + ", unchanged on the previous " + per : subj + " is " + big + ", " + (d > 0 ? "up " : "down ") + dt + " on the previous " + per;
        } else {
          change = d === 0 ? "• unchanged on the previous " + per : (d > 0 ? "▲ " : "▼ ") + ptsW(Math.abs(d)) + " on the previous " + per;
          headline = d === 0 ? subj + " is " + big + ", unchanged on the previous " + per : subj + " is " + big + ", " + (d > 0 ? "up " : "down ") + ptsW(Math.abs(d)) + " on the previous " + per;
        }
      }
      if (headline && headline.length > 95) headline = subj + " is " + big;
      let spark: { x: number; y: number }[] | undefined;
      let sparkLabel: string | undefined;
      if (n > 2) {
        const from = s.id === "bank_rate" ? Date.UTC(2021, 0, 1) : s.pts[n - 1].x - 5 * 365.25 * 86400000;
        const sp = s.pts.filter((p) => p.x >= from);
        if (sp.length > 2) {
          spark = sp.map((p) => ({ x: p.x, y: p.v }));
          sparkLabel = label + " since " + new Date(sp[0].x).getUTCFullYear();
        }
      }
      return { id: sid, title: "UK " + tl, topic: "Economy", date: s.period, headline, change, subtitle: s.period, figure: big, figureNote: note, spark, sparkLabel, sparkFmt: fmtV, sparkXFmt: (x: number) => String(new Date(x).getUTCFullYear()), foot: "Source: " + s.source + " · " + s.period };
    };
    return <Stat lead={label === "Inflation (CPI)"} key={s.id} shareId={sid} share={spec} accent={accent} label={label} big={big} delta={delta} period={s.period} note={note} source={s.source} url={url} />;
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

  const rangeBar = (
    <div className="flex flex-wrap items-center gap-2 rounded-[22px] border bg-card p-4 text-sm shadow-sm">
      <span className="mr-1 font-medium">Time range</span>
      {RANGES.map((r) => <Pill key={r.key} on={rng === r.key} onClick={() => setRng(r.key)}>{r.label}</Pill>)}
      <span className="text-xs text-muted-foreground">Applies to every chart on this page.</span>
    </div>
  );

  return (
    <div ref={rootRef} className="container py-8 md:py-10">
      <div className="content space-y-12">
        <style>{LEAD_CSS}</style>
        <div>
          <Eyebrow>Economy</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        )}
        {!loading && failed && <p className="rounded-2xl border p-6 text-sm text-muted-foreground">The economic figures could not be loaded just now. Please try again shortly.</p>}

        {!loading && !failed && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {stat(cpi, C.green, "Inflation (CPI)", "pct", "How fast prices are rising compared with a year ago. The Bank of England aims for 2%.", URL_CPI)}
              {stat(br, C.green, "Bank Rate", "pct2", "The Bank of England's main interest rate. It shapes mortgage and savings rates.", URL_BOE)}
              {stat(gdp, C.green, "GDP growth", "pct", "How much the economy grew in the latest quarter compared with the one before.", URL_GDP)}
              {stat(une, C.green, "Unemployment", "pct", "Share of people aged 16 and over who are out of work and looking for a job, three-month average.", URL_UNE)}
              {stat(dgdp, C.green, "Debt as a share of GDP", "pct", "Public sector net debt, excluding public sector banks, against the size of the economy.", URL_PSF)}
              {stat(gilt, C.green, "10-year gilt yield", "pct2", "The interest rate the government pays to borrow money for ten years.", URL_BOE)}
            </div>

            {rangeBar}

            <Section title="Prices and Interest Rates" intro="Inflation is the pace at which prices rise. The Bank of England raises Bank Rate to slow it and cuts it to support the economy.">
              <div className="grid gap-4 md:grid-cols-2">
                {has("cpi") && (
                  <ChartCard shareId="inflation" share={kLine("inflation", "UK inflation (CPI, annual rate)", "Source: ONS · " + cpi.label, pctTick, [{ pts: win(cpi.pts), color: C.green, label: "CPI " + pct1(lastOf(win(cpi.pts))) }, { pts: target("cpi"), color: C.grey, dashed: true, label: "2% target" }], { headline: "UK inflation is " + pct1(lastOf(win(cpi.pts))) + ", against the Bank of England's 2% target" })} accent={C.green} title="Inflation (CPI, annual rate)" big={last("cpi") ? pct1(last("cpi")!.v) : undefined} sub={cpi.period} legend={[{ name: "CPI inflation", pts: [], color: C.green }, { name: "2% target", pts: [], color: C.grey, dash: true }]} source={"ONS: " + cpi.label} url={URL_CPI} note="CPI measures how much more a typical basket of goods and services costs than it did a year earlier. The Bank of England's target is 2%.">
                    <LineChart label="Inflation over time" series={[{ name: "CPI inflation", pts: win(cpi.pts), color: C.green }, { name: "2% target", pts: target("cpi"), color: C.grey, dash: true }]} fmtTick={(v) => nf(0, 1).format(v) + "%"} fmtTip={pct1} />
                  </ChartCard>
                )}
                {has("bank_rate") && has("gilt_10y") && (
                  <ChartCard shareId="bank-rate-gilts" share={kLine("bank-rate-gilts", "UK Bank Rate and the 10-year gilt yield", "Source: Bank of England database · month-end figures", pctTick, [{ pts: win(br.pts), color: C.green, label: "Bank Rate " + nf(2, 2).format(lastOf(win(br.pts))) + "%" }, { pts: win(gilt.pts), color: C.charcoal, label: "10-year gilt " + nf(2, 2).format(lastOf(win(gilt.pts))) + "%" }], { headline: "Bank Rate is " + nf(2, 2).format(lastOf(win(br.pts))) + "% and the 10-year gilt yield is " + nf(2, 2).format(lastOf(win(gilt.pts))) + "%" })} accent={C.green} title="Bank Rate and the 10-year gilt yield" legend={[{ name: "Bank Rate", pts: [], color: C.green }, { name: "10-year gilt yield", pts: [], color: C.charcoal }]} source="Bank of England database" url={URL_BOE} note="Bank Rate is set by the Bank of England. The gilt yield is set by lenders in the market and shows what it costs the government to borrow for ten years. Month-end figures.">
                    <LineChart label="Bank Rate and gilt yield over time" series={[{ name: "Bank Rate", pts: win(br.pts), color: C.green }, { name: "10-year gilt yield", pts: win(gilt.pts), color: C.charcoal }]} fmtTick={(v) => nf(0, 1).format(v) + "%"} fmtTip={(v) => nf(2, 2).format(v) + "%"} />
                  </ChartCard>
                )}
              </div>
            </Section>

            <Section closed ids={["gdp-growth", "unemployment", "pay-vs-inflation"]} title="Growth, Jobs and Pay" intro="How fast the economy is growing, how many people are out of work, and whether pay is keeping up with prices.">
              <div className="grid gap-4 md:grid-cols-2">
                {has("gdp_qoq") && (
                  <ChartCard shareId="gdp-growth" share={kLine("gdp-growth", "UK GDP growth, quarter on quarter", "Source: ONS · " + gdp.label, pctTick, [{ pts: win(gdp.pts), color: C.green, label: pct1(lastOf(win(gdp.pts))) }], { headline: lastOf(win(gdp.pts)) > 0 ? "The UK economy grew by " + pct1(lastOf(win(gdp.pts))) + " in the latest quarter" : lastOf(win(gdp.pts)) < 0 ? "The UK economy shrank by " + pct1(Math.abs(lastOf(win(gdp.pts)))) + " in the latest quarter" : "The UK economy was flat in the latest quarter" })} accent={C.green} title="GDP growth, quarter on quarter" big={last("gdp_qoq") ? pct1(last("gdp_qoq")!.v) : undefined} sub={gdp.period} source={"ONS: " + gdp.label} url={URL_GDP} note={"Each bar shows how much the economy grew (green) or shrank (red) compared with the previous quarter. Two shrinking quarters in a row is a common definition of a recession." + (pmTerms.length ? " Dashed lines mark a change of prime minister; each quarter belongs to whoever was in office in the middle of it. A government does not control the whole economy, and world events and earlier decisions also play a part. To compare growth under each government with the rest of the G7, see UK vs the World." : "")}>
                    <BarChart label="GDP growth by quarter" pts={win(gdp.pts)} pms={pmTerms} pos={C.green} neg={C.warn} fmtTick={(v) => nf(0, 1).format(v) + "%"} fmtTip={(v) => (v > 0 ? "+" : v < 0 ? "−" : "") + pct1(Math.abs(v))} />
                  </ChartCard>
                )}
                {has("unemployment") && (
                  <ChartCard shareId="unemployment" share={kLine("unemployment", "UK unemployment rate", "Source: ONS · " + une.label, pctTick, [{ pts: win(une.pts), color: C.green, label: pct1(lastOf(win(une.pts))) }], since(win(une.pts), ptsW, "UK unemployment is " + pct1(lastOf(win(une.pts)))))} accent={C.green} title="Unemployment rate" big={last("unemployment") ? pct1(last("unemployment")!.v) : undefined} sub={une.period} source={"ONS: " + une.label} url={URL_UNE} note="The share of people aged 16 and over who are without a job and looking for one. Figures are three-month averages from the Labour Force Survey.">
                    <LineChart label="Unemployment over time" series={[{ name: "Unemployment", pts: win(une.pts), color: C.green }]} fmtTick={(v) => nf(0, 1).format(v) + "%"} fmtTip={pct1} />
                  </ChartCard>
                )}
                {has("earnings") && has("cpi") && (
                  <div className="md:col-span-2">
                    <ChartCard shareId="pay-vs-inflation" share={kLine("pay-vs-inflation", "UK pay growth against inflation", "Source: ONS · " + earn.label, pctTick, [{ pts: win(earn.pts), color: C.green, label: "Pay growth " + pct1(lastOf(win(earn.pts))) }, { pts: win(cpi.pts).filter((p) => earn.pts.length > 0 && p.x >= earn.pts[0].x), color: C.grey, label: "CPI inflation " + pct1(lastOf(win(cpi.pts))) }], { headline: "Regular pay is growing by " + pct1(lastOf(win(earn.pts))) + " a year, with inflation at " + pct1(lastOf(win(cpi.pts))) })} accent={C.green} title="Pay growth against inflation" legend={[{ name: "Pay growth (regular pay)", pts: [], color: C.green }, { name: "CPI inflation", pts: [], color: C.grey }]} source={"ONS: " + earn.label} url={URL_EARN} note="When the green line is above the grey line, pay is rising faster than prices, so people are better off in real terms. When it is below, prices are outpacing pay. Pay growth is the three-month average year on year, excluding bonuses.">
                      <LineChart label="Pay growth and inflation over time" series={[{ name: "Pay growth (regular pay)", pts: win(earn.pts), color: C.green }, { name: "CPI inflation", pts: win(cpi.pts).filter((p) => earn.pts.length > 0 && p.x >= earn.pts[0].x), color: C.grey }]} fmtTick={(v) => nf(0, 1).format(v) + "%"} fmtTip={pct1} />
                    </ChartCard>
                  </div>
                )}
              </div>
            </Section>

            <Section closed ids={["debt-share-of-gdp", "net-debt", "borrowing", "debt-holders"]} title="Government Debt and Borrowing" intro="Borrowing is the gap between what the government spends and what it receives in a year. Debt is the total built up over time.">
              <div className="grid gap-4 md:grid-cols-3">
                {has("debt_gdp") && (
                  <ChartCard shareId="debt-share-of-gdp" share={kLine("debt-share-of-gdp", "UK debt as a share of GDP", "Source: ONS · " + dgdp.label, (v) => fmt(v) + "%", [{ pts: win(dgdp.pts), color: C.green, label: pct1(lastOf(win(dgdp.pts))) }], since(win(dgdp.pts), ptsW, "UK debt is " + pct1(lastOf(win(dgdp.pts))) + " of GDP"))} accent={C.green} title="Debt as a share of GDP" big={last("debt_gdp") ? pct1(last("debt_gdp")!.v) : undefined} sub={dgdp.period} source={"ONS: " + dgdp.label} url={URL_PSF} note="Public sector net debt, excluding public sector banks, compared with the size of the economy.">
                    <LineChart label="Debt as a share of GDP" height={200} series={[{ name: "Debt share of GDP", pts: win(dgdp.pts), color: C.green }]} fmtTick={(v) => fmt(v) + "%"} fmtTip={pct1} />
                  </ChartCard>
                )}
                {has("debt_bn") && (
                  <ChartCard shareId="net-debt" share={kLine("net-debt", "UK public sector net debt", "Source: ONS · " + dbn.label, (v) => "£" + fmt(v) + "bn", [{ pts: win(dbn.pts), color: C.green, label: bnF(lastOf(win(dbn.pts))) }], since(win(dbn.pts), bnF, "UK public sector net debt is " + bnF(lastOf(win(dbn.pts)))))} accent={C.green} title="Public sector net debt" big={last("debt_bn") ? bnF(last("debt_bn")!.v) : undefined} sub={dbn.period} source={"ONS: " + dbn.label} url={URL_PSF} note="What the public sector owes, less its liquid assets, in cash terms. Not adjusted for inflation.">
                    <LineChart label="Public sector net debt" height={200} series={[{ name: "Net debt", pts: win(dbn.pts), color: C.green }]} fmtTick={(v) => "£" + fmt(v) + "bn"} fmtTip={bnF} />
                  </ChartCard>
                )}
                {has("borrowing_12m") && (
                  <ChartCard shareId="borrowing" share={kLine("borrowing", "UK government borrowing, last 12 months", "Source: ONS · " + bor.label, (v) => "£" + fmt(v) + "bn", [{ pts: win(bor.pts), color: C.green, label: bnF(lastOf(win(bor.pts))) }], { headline: win(bor.pts).length ? (lastOf(win(bor.pts)) >= 0 ? "The UK government borrowed " + bnF(lastOf(win(bor.pts))) : "The UK government ran a surplus of " + bnF(Math.abs(lastOf(win(bor.pts))))) + " in the 12 months to " + win(bor.pts)[win(bor.pts).length - 1].label : undefined })} accent={C.green} title="Borrowing, last 12 months" big={last("borrowing_12m") ? bnF(last("borrowing_12m")!.v) : undefined} sub={bor.period} source={"ONS: " + bor.label} url={URL_PSF} note="Each point adds up the 12 months to that date. Above zero means the government borrowed; below zero means it ran a surplus.">
                    <LineChart label="Government borrowing over 12 months" height={200} series={[{ name: "Borrowing", pts: win(bor.pts), color: C.green }]} fmtTick={(v) => "£" + fmt(v) + "bn"} fmtTip={bnF} />
                  </ChartCard>
                )}
              </div>
              {holders.length > 0 && (
                <div id="debt-holders" data-share-id="debt-holders" className="flex min-w-0 flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={{ borderTop: "4px solid " + C.green, scrollMarginTop: 80 }}>
                  <CardHead title="Who the UK's debt is owed to" share={shareHolders} />
                  <div className="mt-2.5 flex flex-wrap items-end gap-x-3 gap-y-1">
                    <p className="text-3xl font-bold leading-none tracking-tight tabular-nums">£{nf(2, 2).format(holdersTotal / 1000)}tn</p>
                    <p className="pb-0.5 text-[13px] text-muted-foreground">of government bonds (gilts), by who holds them{holdersPeriod ? ", " + holdersPeriod.charAt(0).toLowerCase() + holdersPeriod.slice(1) : ""}</p>
                  </div>
                  <div className="mt-5 grid gap-8 lg:grid-cols-2">
                    <div className="space-y-3.5">
                      <p className="text-xs text-muted-foreground">Tap a row for more</p>
                      {holders.map((h, i) => {
                        const more = HOLDER_MORE[h.order];
                        const open = openHolder === h.order;
                        return (
                          <div key={h.label}>
                            <button type="button" onClick={() => more && setOpenHolder(open ? null : h.order)} aria-expanded={more ? open : undefined} className={"-mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-1 text-left transition-colors" + (more ? " cursor-pointer hover:bg-muted/60" : " cursor-default")}>
                              <div className="flex items-baseline justify-between gap-3 text-sm">
                                <span className="min-w-0 font-medium">
                                  {h.label}
                                  {more ? <span aria-hidden="true" className="ml-1.5 inline-block text-xs text-muted-foreground transition-transform" style={{ transform: open ? "rotate(90deg)" : "none" }}>›</span> : null}
                                </span>
                                <span className="shrink-0 tabular-nums"><span className="font-semibold">{nf(1, 1).format(h.share as number)}%</span> <span className="text-muted-foreground">· £{fmt(h.value as number)}bn</span></span>
                              </div>
                              <div className="mt-1.5 h-2.5 rounded-full bg-muted">
                                <div className="h-2.5 rounded-full" style={{ width: ((h.share as number) / maxShare) * 100 + "%", backgroundColor: i === 0 ? C.green : "var(--c-s2)" }} />
                              </div>
                              {h.note ? <p className="mt-1 text-xs text-muted-foreground">{h.note}</p> : null}
                            </button>
                            {open && more ? (
                              <div className="mt-2 rounded-lg border-l-4 bg-muted/40 px-3 py-2.5 text-[13px] leading-relaxed" style={{ borderLeftColor: C.green }}>
                                {more}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                    {trendSeries.length > 0 && (
                      <div className="min-w-0">
                        <p className="text-sm font-medium">How it has changed</p>
                        <p className="text-xs text-muted-foreground">Share of gilts held, end of March each year</p>
                        <div className="mt-2">
                          <LineChart label="Share of UK gilts held by sector" height={220} series={trendSeries} fmtTick={(v) => fmt(v) + "%"} fmtTip={(v) => fmt(v) + "%"} />
                        </div>
                        <Legend series={trendSeries} />
                      </div>
                    )}
                  </div>
                  <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                    Gilts are the bonds the government sells to borrow money, and they make up most of the £3 trillion of public sector net debt. The rest is mainly money the public holds in National Savings &amp; Investments (NS&amp;I) accounts, short-term Treasury bills and other liabilities. The Bank of England's share comes from bonds it bought under quantitative easing, which it is now reducing. Amounts are market values, so they move with gilt prices.
                  </p>
                  <div className="mt-4 text-[11px] text-muted-foreground">
                    <a href={URL_DMO_QR} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">Debt Management Office, Quarterly Review April to June 2026</a> (gilt holdings by sector, from ONS data). <a href={URL_DMO} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">DMO gilt market data</a>. Updated each quarter.
                  </div>
                  <BrandStrip source="Debt Management Office" href={URL_DMO_QR} pad="p5s" />
                </div>
              )}
            </Section>

            <Section closed ids={["house-price", "house-price-change"]} title="House Prices" intro="Average prices paid for homes across the whole UK, from HM Land Registry and the ONS UK House Price Index. The most recent months are often revised.">
              <div className="grid gap-4 md:grid-cols-2">
                {has("house_price") && (
                  <ChartCard shareId="house-price" share={kLine("house-price", "Average UK house price", "Source: HM Land Registry · " + hp.label, (v) => "£" + fmt(v / 1000) + "k", [{ pts: win(hp.pts), color: C.green, label: gbp(lastOf(win(hp.pts))) }], since(win(hp.pts), gbp, "The average UK house price is " + gbp(lastOf(win(hp.pts)))))} accent={C.green} title="Average UK house price" big={last("house_price") ? gbp(last("house_price")!.v) : undefined} sub={hp.period} source={"HM Land Registry: " + hp.label} url={URL_HPI} note="The average price across all types of property, in cash terms. Not adjusted for inflation.">
                    <LineChart label="Average UK house price" series={[{ name: "Average price", pts: win(hp.pts), color: C.green }]} fmtTick={(v) => "£" + fmt(v / 1000) + "k"} fmtTip={gbp} />
                  </ChartCard>
                )}
                {has("house_price_chg") && (
                  <ChartCard shareId="house-price-change" share={kLine("house-price-change", "UK house prices, change on a year earlier", "Source: HM Land Registry · " + hpc.label, (v) => nf(0, 0).format(v) + "%", [{ pts: win(hpc.pts), color: C.green, label: pct1(lastOf(win(hpc.pts))) }], { headline: win(hpc.pts).length ? (lastOf(win(hpc.pts)) === 0 ? "UK house prices are unchanged on a year earlier" : "UK house prices are " + (lastOf(win(hpc.pts)) > 0 ? "up " : "down ") + pct1(Math.abs(lastOf(win(hpc.pts)))) + " on a year earlier") : undefined })} accent={C.green} title="House prices, change on a year earlier" big={last("house_price_chg") ? pct1(last("house_price_chg")!.v) : undefined} sub={hpc.period} source={"HM Land Registry: " + hpc.label} url={URL_HPI} note="How much the average price has risen (green) or fallen (grey) compared with the same month a year before.">
                    <BarChart label="Annual change in house prices" pts={win(hpc.pts)} pos={C.green} neg={C.stone} fmtTick={(v) => nf(0, 0).format(v) + "%"} fmtTip={(v) => (v > 0 ? "+" : v < 0 ? "−" : "") + pct1(Math.abs(v))} />
                  </ChartCard>
                )}
              </div>
            </Section>

            <section className="rounded-[22px] p-5 md:p-6" style={{ background: CREAM }}>
              <h2 className="text-lg font-bold">About These Figures</h2>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed">
              <ExpandInfo plain q="What is the difference between borrowing and debt?">
                Borrowing (the deficit) is how much more the government spends than it raises in one year. Debt is the total owed, built up from all the years of borrowing. So debt keeps rising in any year the government borrows, even if borrowing is falling. See what the money is spent on and where it comes from on our <a href="/spending-page" className={LINK}>Spending</a> and <a href="/tax-page" className={LINK}>Tax</a> pages.
              </ExpandInfo>
              <ExpandInfo plain q="What does 'in real terms' mean?">
                Prices rise over time, so £1 buys less each year. A figure 'in real terms' has had inflation taken out, so you can tell whether something has really grown. The money figures on this page are cash amounts and are not adjusted for inflation.
              </ExpandInfo>
              <ExpandInfo plain q="What is a recession?">
                A common definition is two quarters in a row in which the economy shrinks. On the GDP chart, that would be two red bars next to each other.
              </ExpandInfo>
              <ExpandInfo plain q="Why do gilt yields matter?">
                Gilts are the bonds the government sells to borrow money. When yields rise, new borrowing costs the government more, and mortgage rates often rise too, because lenders price fixed-rate deals partly off the same markets.
              </ExpandInfo>
              <ExpandInfo plain q="Why do the latest figures sometimes change?">
                The ONS publishes first estimates quickly and then revises them as more information arrives. GDP and the most recent house prices are revised most often, sometimes months later. Inflation (CPI) is the exception: the ONS does not revise it and does not publish a provisional version, so the rate first published is final. This page always shows the latest published version.
              </ExpandInfo>
              <ExpandInfo plain q="Why does this page use CPI for inflation?">
                The ONS publishes two main measures of consumer price inflation. CPI is the headline rate, and it is the measure behind the Bank of England's 2% target. It is the percentage change in prices compared with the same month a year earlier. CPIH is the same, but it also includes council tax and the housing costs of people who own their home. The ONS uses CPIH when it adjusts pay for inflation, so the Jobs, Pay and Prices page uses CPIH for pay after inflation.{" "}
                <a href="https://www.ons.gov.uk/economy/inflationandpriceindices/articles/consumerpriceindicesabriefguide/latest" className={LINK} target="_blank" rel="noopener noreferrer">The ONS brief guide to its inflation measures</a>.
              </ExpandInfo>
              </ul>
              <p className="pt-3 text-sm text-muted-foreground">
                For jobs and pay by region, see <a href="/labour-welfare-unemployment-living-standards" className={LINK}>Jobs, Pay & Prices</a>. For how the UK compares with other countries, see <a href="/uk-vs-the-world" className={LINK}>UK vs the World</a>.
              </p>
              <p className="pt-2 text-sm text-muted-foreground">
                Words on this page, explained in the <a href="/glossary" className={LINK}>Glossary</a>: <a href="/glossary#inflation" className={LINK}>inflation</a>{" · "}<a href="/glossary#cpi" className={LINK}>CPI</a>{" · "}<a href="/glossary#cpih" className={LINK}>CPIH</a>{" · "}<a href="/glossary#gdp" className={LINK}>GDP</a>{" · "}<a href="/glossary#bank-rate" className={LINK}>Bank Rate</a>{" · "}<a href="/glossary#gilt-yield" className={LINK}>gilt yields</a>{" · "}<a href="/glossary#borrowing" className={LINK}>borrowing</a>{" · "}<a href="/glossary#debt" className={LINK}>net debt</a>{" · "}<a href="/glossary#revision" className={LINK}>revisions</a>{" · "}<a href="/glossary#seasonally-adjusted" className={LINK}>seasonally adjusted</a>.
              </p>
            </section>

            <div className="max-w-4xl space-y-2 text-xs leading-relaxed text-muted-foreground">
              {stale.length > 0 ? <p>Some figures could not be refreshed at the last update and may be out of date: {stale.join(", ")}.</p> : null}
              <p>Sources: <a href={URL_ONS} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">Office for National Statistics</a> (inflation, GDP, unemployment, pay, public sector finances), <a href={URL_BOE} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">Bank of England</a> (Bank Rate, gilt yields) and <a href={URL_HPI} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">HM Land Registry</a> (house prices). {upd ? "Checked for updates on " + upd + "." : ""}</p>
              <p>Debt figures exclude public sector banks. Money amounts are cash amounts and are not adjusted for inflation. Bank Rate and gilt yields are month-end figures, with the latest month showing the most recent day.</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
