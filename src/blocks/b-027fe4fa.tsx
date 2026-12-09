import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";

const OECD_URL = "https://www.oecd.org/en/topics/policy-issues/labour-taxation.html";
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
  xTicks?: { x: number; label: string }[]; // lines: pts x = any increasing number (e.g. a timestamp), labelled at these ticks
  yFmt?: (v: number) => string;
  marker?: { x: number; y: number; label: string }; // e.g. same point last year
  legend?: { label: string; color: string; dashed?: boolean }[];
  table?: { head: string[]; rows: string[][]; hi?: number; align?: ("left" | "right")[] };
  foot: string; // "Source: X · detail" (used when source/status are not given)
  source?: string;
  status?: string; // e.g. "Official statistics · as at 28 Oct 2026 · provisional"
};
const SHARE_TOPIC = "Cost of living";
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

const ds = datasource.define({ cap: "cap", meta: "meta" });

const capSelect = q.select({
  code: "Country Code", country: "Country", capital: "Capital", taxYear: "Tax Year",
  gross: "Gross Pay (US$)", net: "Take-home Pay (US$)", tax: "Tax Paid (US$)",
  grossPpp: "Gross Pay (US$ PPP)", netPpp: "Take-home Pay (US$ PPP)",
  rate: "Tax Rate (%)", itr: "Income Tax Rate (%)", ssc: "Employee Social Security Rate (%)", wedge: "Tax Wedge (%)",
  plAll: "Price Level: All", plFood: "Price Level: Food", plHouse: "Price Level: Housing and Energy",
  plTrans: "Price Level: Transport", plRest: "Price Level: Restaurants and Hotels",
  priceYear: "Price Year", fx: "Exchange Rate (per US$)", cur: "Currency", status: "Status",
});
const metaSelect = q.select({ key: "Key", value: "Value" });

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const usd = (v: number) => "$" + nf(0, 0).format(Math.round(v));
const pct = (v: number) => nf(1, 1).format(v) + "%";
const idx = (v: number) => nf(0, 0).format(Math.round(v));
const str = (v: unknown) => String(v ?? "").trim();
const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, ""));
  return isNaN(n) ? null : n;
};
const ord = (n: number) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
// country name for use in a sentence: "in the United Kingdom", "in France"
const inC = (c: string) => (/^(United |Netherlands|Czech Republic|Slovak Republic)/.test(c) ? "the " : "") + c;

function useAll(query: any): { rows: any[]; ready: boolean; failed: boolean } {
  const { data, status, hasNextPage, fetchNextPage, isFetching } = query;
  useEffect(() => { if (hasNextPage && !isFetching) fetchNextPage(); }, [hasNextPage, isFetching]);
  const rows = useMemo(() => (data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any), [data]);
  return { rows, ready: status === "success" && !hasNextPage, failed: status === "error" };
}

const C = { green: "var(--c-ink)", blue: "var(--c-ink)", red: "var(--c-ink)", yellow: "var(--c-ink)", teal: "var(--c-ink)", purple: "var(--c-ink)", orange: "var(--c-ink)", grey: "var(--c-comp)" };

type R = {
  code: string; country: string; capital: string; taxYear: number | null;
  gross: number | null; net: number | null; tax: number | null; grossPpp: number | null; netPpp: number | null;
  rate: number | null; itr: number | null; ssc: number | null; wedge: number | null;
  plAll: number | null; plFood: number | null; plHouse: number | null; plTrans: number | null; plRest: number | null;
  priceYear: number | null; fx: number | null; cur: string;
};

type M = { id: string; short: string; title: string; get: (r: R) => number | null; fmt: (v: number) => string; note: string; accent: string; highGood?: boolean };
const METRICS: M[] = [
  { id: "net", short: "Take-home pay ($)", title: "Take-home pay, US dollars", get: (r) => r.net, fmt: usd, accent: C.green, note: "What an average single worker keeps after income tax and social security, converted at the market exchange rate." },
  { id: "netPpp", short: "Take-home (prices)", title: "Take-home pay, adjusted for prices", get: (r) => r.netPpp, fmt: usd, accent: C.blue, note: "The same take-home pay, adjusted for what money buys in each country (purchasing power). A fairer guide to living standards than the plain dollar figure." },
  { id: "gross", short: "Gross pay ($)", title: "Average pay before tax, US dollars", get: (r) => r.gross, fmt: usd, accent: C.teal, note: "The average full-time wage before any tax, at the market exchange rate." },
  { id: "rate", short: "Tax rate", title: "Share of pay paid in income tax and social security", get: (r) => r.rate, fmt: pct, accent: C.red, note: "Income tax plus the worker's own social security contributions, as a share of gross pay." },
  { id: "wedge", short: "Tax wedge", title: "Tax wedge, share of total employment cost", get: (r) => r.wedge, fmt: pct, accent: C.purple, note: "Including the employer's contributions, how much of the full cost of employing someone goes to the state rather than the worker." },
  { id: "plAll", short: "Prices: all", title: "Overall price level (US = 100)", get: (r) => r.plAll, fmt: idx, accent: C.orange, note: "How expensive everyday life is compared with the United States, after converting at purchasing power parity. Above 100 is dearer than the US." },
  { id: "plRest", short: "Prices: eating out and hotels", title: "Restaurants and hotels price level (US = 100)", get: (r) => r.plRest, fmt: idx, accent: C.yellow, note: "How costly restaurants and accommodation are compared with the US. A guide to what a visit costs." },
  { id: "plHouse", short: "Prices: housing and energy", title: "Housing and energy price level (US = 100)", get: (r) => r.plHouse, fmt: idx, accent: C.blue, note: "Rents, utilities and fuel for the home, compared with the US." },
];
const PRICE_ROWS: { key: keyof R; label: string }[] = [
  { key: "plAll", label: "Everything" }, { key: "plFood", label: "Food" }, { key: "plHouse", label: "Housing and energy" },
  { key: "plTrans", label: "Transport" }, { key: "plRest", label: "Eating out and hotels" },
];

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
        <div className="max-w-full">{foot ? <>{foot} </> : null}Source: <a href={OECD_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">OECD</a>.</div>
      </div></BrandStrip>
    </div>
  );
}
function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={"rounded-full border px-3 py-1 text-xs font-medium transition-colors " + (on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground")}>{children}</button>;
}
function Stat({ accent, label, big, line1, line2, shareId, shareSub, shareHead, shareDate, lead }: { accent: string; label: string; big: string; line1?: string; line2?: string; shareId?: string; shareSub?: string; shareHead?: string; shareDate?: string; lead?: boolean }) {
  // share image: the same figures the tile shows; a long headline drops its rank clause, then falls back to the title
  const hd = shareHead && shareHead.length > 95 && shareHead.lastIndexOf(", the ") > 0 ? shareHead.slice(0, shareHead.lastIndexOf(", the ")) : shareHead;
  const spec = (): ShareSpec => ({ id: shareId as string, title: label, topic: "Cost of living", date: shareDate, headline: hd && hd.length <= 95 ? hd : undefined, subtitle: shareSub, figure: big, figureNote: [line1, line2].filter(Boolean).join(". ") + (line1 || line2 ? "." : ""), foot: "Source: OECD Taxing Wages" + (shareDate ? " · " + shareDate.toLowerCase() + ", average single worker" : "") });
  return (
    <div data-share-id={shareId} className={"flex h-full min-w-0 flex-col justify-between rounded-[22px] border border-t-4 bg-card p-5 text-card-foreground shadow-sm" + (lead ? " c10-lead" : "")} style={{ borderTopColor: accent }}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          {shareId ? <div className="-my-2.5 -mr-2"><ShareMenu spec={spec} /></div> : null}
        </div>
        <p className="mt-2.5 text-4xl font-bold leading-none tracking-tight tabular-nums">{big}</p>
        {line1 ? <p className="mt-2 text-[13px] font-medium">{line1}</p> : null}
        {line2 ? <p className="mt-1 text-xs text-muted-foreground">{line2}</p> : null}
      </div>
      <BrandStrip pad="p5s" compact dark={lead}><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
        <a href={OECD_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">OECD Taxing Wages</a>
      </div></BrandStrip>
    </div>
  );
}

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Cost of Living by Capital" });
  const subtitle = useTextSetting({ name: "subtitle", label: "Section subtitle", initialValue: "What an average worker earns, pays in tax and takes home in each country's capital city, in US dollars, and how prices compare with the United States. All figures are from the OECD, so they can be compared." });

  const cQ = useAll(useRecords({ from: ds.cap, select: capSelect, count: 100 }));
  const mQ = useAll(useRecords({ from: ds.meta, select: metaSelect, count: 100 }));
  const loading = !(cQ.ready && mQ.ready) && !(cQ.failed || mQ.failed);
  const failed = cQ.failed || mQ.failed;

  const meta = useMemo(() => { const m: Record<string, string> = {}; mQ.rows.forEach((r) => { m[str(r.key)] = str(r.value); }); return m; }, [mQ.rows]);

  const rows: R[] = useMemo(() => cQ.rows.map((r) => ({
    code: str(r.code), country: str(r.country), capital: str(r.capital), taxYear: num(r.taxYear),
    gross: num(r.gross), net: num(r.net), tax: num(r.tax), grossPpp: num(r.grossPpp), netPpp: num(r.netPpp),
    rate: num(r.rate), itr: num(r.itr), ssc: num(r.ssc), wedge: num(r.wedge),
    plAll: num(r.plAll), plFood: num(r.plFood), plHouse: num(r.plHouse), plTrans: num(r.plTrans), plRest: num(r.plRest),
    priceYear: num(r.priceYear), fx: num(r.fx), cur: str(r.cur),
  })).filter((r) => r.code && r.capital), [cQ.rows]);

  const [sel, setSel] = useState<string>("GBR");
  const cur = rows.filter((r) => r.code === sel)[0] || rows[0];
  const [metricId, setMetricId] = useState<string>("net");
  const metric = METRICS.filter((m) => m.id === metricId)[0] || METRICS[0];

  const sorted = useMemo(() => rows.slice().sort((a, b) => a.capital.localeCompare(b.capital)), [rows]);
  const rankOf = (get: (r: R) => number | null, r: R, high = true) => {
    const vs = rows.map((x) => ({ c: x.code, v: get(x) })).filter((x) => x.v !== null) as { c: string; v: number }[];
    vs.sort((a, b) => (high ? b.v - a.v : a.v - b.v));
    return { pos: vs.findIndex((x) => x.c === r.code) + 1, of: vs.length };
  };

  const rk = rows.map((r) => ({ r, v: metric.get(r) })).filter((x) => x.v !== null).sort((a, b) => (b.v as number) - (a.v as number)) as { r: R; v: number }[];
  const rkMax = rk.length ? Math.max(...rk.map((x) => Math.abs(x.v))) : 1;

  const [sortId, setSortId] = useState<string>("capital");
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const TCOLS = [METRICS[2], METRICS[0], METRICS[1], METRICS[3], METRICS[4], METRICS[5], METRICS[6]];
  const tableRows = useMemo(() => {
    const out = rows.slice();
    out.sort((a, b) => {
      if (sortId === "capital") return a.capital.localeCompare(b.capital) * sortDir;
      const m = TCOLS.filter((x) => x.id === sortId)[0];
      const x = m.get(a), y = m.get(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return (x - y) * sortDir;
    });
    return out;
  }, [rows, sortId, sortDir]);
  const onSort = (id: string) => { if (id === sortId) setSortDir(sortDir === 1 ? -1 : 1); else { setSortId(id); setSortDir(id === "capital" ? 1 : -1); } };

  const srcUrl = meta["Source Link"] || "https://www.oecd.org/en/topics/policy-issues/labour-taxation.html";
  const taxYear = cur && cur.taxYear ? cur.taxYear : meta["Tax Year"];
  const priceYear = cur && cur.priceYear ? cur.priceYear : meta["Price Year"];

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
          <Eyebrow>Cost of living</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        )}
        {!loading && failed && <p className="rounded-[22px] border p-6 text-sm text-muted-foreground">The figures could not be loaded just now. Please try again shortly.</p>}

        {!loading && !failed && cur && (
          <>
            <div className="flex flex-wrap items-center gap-3 rounded-[22px] border bg-card p-4 text-sm shadow-sm">
              <label htmlFor="cc" className="font-medium">Capital</label>
              <select id="cc" value={cur.code} onChange={(e) => setSel(e.target.value)} className="h-11 w-full min-w-0 rounded-xl border-2 bg-background px-3 text-base font-medium sm:w-auto sm:text-sm">
                {sorted.map((r) => <option key={r.code} value={r.code}>{r.capital}, {r.country}</option>)}
              </select>
              <span className="text-xs text-muted-foreground">An average single worker with no children. Tax year {taxYear}; prices {priceYear}. Figures are for the whole country, shown against its capital.</span>
            </div>

            <Section title={cur.capital + ": Pay and Tax"} intro={"What a single worker on the average " + cur.country + " wage earns, pays in tax and keeps. Ranks are among the " + rows.length + " countries covered; 1st means the highest figure, which is not always the best result."}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Stat lead shareId="pay-before-tax" shareDate={"Tax year " + taxYear} shareHead={cur.gross !== null ? "Average pay in " + inC(cur.country) + " is " + usd(cur.gross) + " before tax, the " + ord(rankOf((x) => x.gross, cur).pos) + " highest of " + rankOf((x) => x.gross, cur).of : undefined} shareSub={"Average single worker with no children in " + cur.country + ", tax year " + taxYear} accent={C.teal} label={cur.capital + ": average pay before tax"} big={cur.gross !== null ? usd(cur.gross) : "–"} line1={cur.gross !== null ? ord(rankOf((x) => x.gross, cur).pos) + " highest of " + rankOf((x) => x.gross, cur).of : undefined} line2={cur.fx && cur.cur ? "At " + nf(2, 2).format(cur.fx) + " " + cur.cur + " to the dollar" : undefined} />
                <Stat shareId="tax-paid" shareDate={"Tax year " + taxYear} shareHead={cur.rate !== null ? "An average worker in " + inC(cur.country) + " pays " + pct(cur.rate) + " of their pay in income tax and social security" : undefined} shareSub={"Average single worker with no children in " + cur.country + ", tax year " + taxYear} accent={C.red} label={cur.capital + ": tax and social security paid"} big={cur.tax !== null ? usd(cur.tax) : "–"} line1={cur.rate !== null ? pct(cur.rate) + " of pay" : undefined} line2={cur.itr !== null && cur.ssc !== null ? "Income tax " + pct(cur.itr) + ", social security " + pct(cur.ssc) : undefined} />
                <Stat shareId="take-home" shareDate={"Tax year " + taxYear} shareHead={cur.net !== null ? "Average take-home pay in " + inC(cur.country) + " is " + usd(cur.net) + ", the " + ord(rankOf((x) => x.net, cur).pos) + " highest of " + rankOf((x) => x.net, cur).of : undefined} shareSub={"Average single worker with no children in " + cur.country + ", tax year " + taxYear} accent={C.green} label={cur.capital + ": take-home pay"} big={cur.net !== null ? usd(cur.net) : "–"} line1={cur.net !== null ? ord(rankOf((x) => x.net, cur).pos) + " highest of " + rankOf((x) => x.net, cur).of : undefined} line2="After income tax and social security" />
                <Stat shareId="take-home-prices" shareDate={"Tax year " + taxYear} shareHead={cur.netPpp !== null ? "Adjusted for prices, take-home pay in " + inC(cur.country) + " is " + usd(cur.netPpp) + ", the " + ord(rankOf((x) => x.netPpp, cur).pos) + " highest of " + rankOf((x) => x.netPpp, cur).of : undefined} shareSub={"Average single worker with no children in " + cur.country + ", tax year " + taxYear} accent={C.blue} label={cur.capital + ": take-home, adjusted for prices"} big={cur.netPpp !== null ? usd(cur.netPpp) : "–"} line1={cur.netPpp !== null ? ord(rankOf((x) => x.netPpp, cur).pos) + " highest of " + rankOf((x) => x.netPpp, cur).of : undefined} line2="What the money buys locally" />
              </div>
              {cur.gross !== null && cur.net !== null && cur.tax !== null && (
                <Panel shareId="where-pay-goes" share={() => ({ id: "where-pay-goes", title: "Where an average " + cur.capital + " wage goes", topic: "Cost of living", date: "Tax year " + taxYear, headline: "An average worker in " + inC(cur.country) + " takes home " + usd(cur.net as number) + " of " + usd(cur.gross as number) + " pay", subtitle: "Average pay before tax " + usd(cur.gross as number) + ". Tax wedge " + (cur.wedge !== null ? pct(cur.wedge) : "–") + ", counting the employer's contributions too.", bars: [{ label: "Take-home", value: cur.net as number, text: usd(cur.net as number), color: SV.green }, { label: "Tax and social security", value: cur.tax as number, text: usd(cur.tax as number), color: SV.stone }], foot: "Source: OECD Taxing Wages · tax year " + taxYear + ", average single worker" })} title={"Where an average " + cur.capital + " wage goes"} foot={<span>Tax wedge {cur.wedge !== null ? pct(cur.wedge) : "–"}: counting the employer's contributions too, this share of the full cost of employing the worker goes to the state.</span>}>
                  <div className="flex h-5 w-full overflow-hidden rounded-full bg-muted">
                    <div style={{ width: (cur.net / cur.gross) * 100 + "%", backgroundColor: C.green }} />
                    <div style={{ width: (cur.tax / cur.gross) * 100 + "%", backgroundColor: C.grey }} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                    <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: C.green }} />Take-home {usd(cur.net)}</span>
                    <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: C.grey }} />Tax and social security {usd(cur.tax)}</span>
                  </div>
                </Panel>
              )}
            </Section>

            <Section title={"How expensive is " + cur.capital + "?"} intro={"Prices in " + cur.country + " compared with the United States, which is 100. Above 100 is dearer than the US, below 100 is cheaper. Eating out and hotels is the best guide to what a visit costs."}>
              <Panel shareId="price-level" share={() => ({ id: "price-level", title: "How expensive is " + cur.capital + "? Price level in " + cur.country + ", US = 100", topic: "Cost of living", date: "Prices " + priceYear, headline: cur.plAll !== null ? "Prices in " + inC(cur.country) + (Math.round(cur.plAll) === 100 ? " are about the same as in the US" : " are about " + Math.abs(Math.round(cur.plAll - 100)) + "% " + (cur.plAll > 100 ? "higher" : "lower") + " than in the US") : undefined, subtitle: "Above 100 is dearer than the US, below 100 is cheaper. National averages at purchasing power parity.", bars: PRICE_ROWS.map((p) => ({ label: p.label, v: num((cur as any)[p.key]) })).filter((p) => p.v !== null).map((p) => ({ label: p.label, value: p.v as number, text: idx(p.v as number), color: (p.v as number) > 100 ? SV.stone : SV.green })), foot: "Source: OECD · " + priceYear + " price levels, national averages, US = 100" })} title={"Price level in " + cur.country + ", US = 100"} foot={<span>Prices are national averages converted at purchasing power parity, not prices in the capital alone. {meta["Price Note"] || ""}</span>}>
                <div className="space-y-3">
                  {PRICE_ROWS.map((p) => {
                    const v = num((cur as any)[p.key]);
                    if (v === null) return null;
                    const max = 150;
                    return (
                      <div key={String(p.key)}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span>{p.label}</span>
                          <span className="tabular-nums font-semibold">{idx(v)}</span>
                        </div>
                        <div className="relative mt-1 h-2 rounded-full bg-muted">
                          <div className="h-2 rounded-full" style={{ backgroundColor: v > 100 ? C.grey : C.green, width: Math.max(1.5, Math.min(100, (v / max) * 100)) + "%" }} />
                          <div className="absolute -top-1 h-4 border-l border-dashed border-muted-foreground" style={{ left: (100 / max) * 100 + "%" }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Panel>
            </Section>

            <Section title="All Capitals Side by Side" intro={"Click a heading to sort and a row to see that capital above. The " + cur.capital + " row is highlighted."}>
              <div className="overflow-x-auto rounded-[22px] border bg-card shadow-sm">
                <table className="w-full min-w-[900px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-3 font-semibold"><button type="button" onClick={() => onSort("capital")} className="uppercase tracking-wider hover:text-foreground">Capital{sortId === "capital" ? (sortDir === 1 ? " ▲" : " ▼") : ""}</button></th>
                      {TCOLS.map((m) => (
                        <th key={m.id} className="px-3 py-3 text-right font-semibold"><button type="button" onClick={() => onSort(m.id)} className="uppercase tracking-wider hover:text-foreground">{m.short}{sortId === m.id ? (sortDir === 1 ? " ▲" : " ▼") : ""}</button></th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.map((r) => (
                      <tr key={r.code} onClick={() => setSel(r.code)} className={"cursor-pointer border-b last:border-0 hover:bg-muted/40 " + (r.code === cur.code ? "bg-[var(--c-raised)] font-semibold dark:bg-white/10" : "")}>
                        <td className="px-4 py-2.5">{r.capital}<span className="ml-1.5 text-xs font-normal text-muted-foreground">{r.country}</span></td>
                        {TCOLS.map((m) => { const v = m.get(r); return <td key={m.id} className="px-3 py-2.5 text-right tabular-nums">{v !== null ? m.fmt(v) : "–"}</td>; })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <p className="max-w-full text-xs leading-relaxed text-muted-foreground">A dash means the OECD has no figure. {meta["Coverage Note"] || ""} On a phone, swipe the table sideways to see every column.</p>
              </div>
            </Section>

            <Section title="Compare One Measure" intro="Pick a measure to rank every capital. The selected capital is in light green.">
              <div className="flex flex-wrap gap-2">
                {METRICS.map((m) => <Pill key={m.id} on={metricId === m.id} onClick={() => setMetricId(m.id)}>{m.short}</Pill>)}
              </div>
              <Panel shareId="capitals-compared" share={() => {
                const pos = rk.findIndex((x) => x.r.code === cur.code);
                const top = pos >= 10 ? rk.slice(0, 9).concat([rk[pos]]) : rk.slice(0, 10);
                const hl = pos >= 0 ? cur.capital + " is " + (pos === 0 ? "the highest" : ord(pos + 1) + " highest") + " of " + rk.length + " capitals for " + metric.title.charAt(0).toLowerCase() + metric.title.slice(1) : "";
                return { id: "capitals-compared", title: "Capitals compared: " + metric.title, topic: "Cost of living", date: metric.id.indexOf("pl") === 0 ? "Prices " + priceYear : "Tax year " + taxYear, headline: hl && hl.length <= 95 ? hl : undefined, subtitle: (pos >= 10 ? "Top 9 of " + rk.length + ", plus " + cur.capital + " (" + ord(pos + 1) + ")." : "Top 10 of " + rk.length + " capitals.") + " National figures, shown against each capital.", bars: top.map((x) => ({ label: ord(rk.indexOf(x) + 1) + " " + x.r.capital, value: x.v, text: metric.fmt(x.v), hi: x.r.code === cur.code, color: x.r.code === cur.code ? BRASS : SV.stone })), foot: "Source: OECD · national figures, shown against each capital" };
              }} title={"Capitals compared: " + metric.title.charAt(0).toLowerCase() + metric.title.slice(1)} foot={<span>{metric.note}</span>}>
                <div className="space-y-2">
                  {rk.map((x) => (
                    <div key={x.r.code} className="cursor-pointer" onClick={() => setSel(x.r.code)}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className={"truncate " + (x.r.code === cur.code ? "font-semibold" : "")}>{x.r.capital}<span className="ml-1.5 text-xs text-muted-foreground">{x.r.country}</span></span>
                        <span className={"shrink-0 tabular-nums " + (x.r.code === cur.code ? "font-bold" : "font-semibold")}>{metric.fmt(x.v)}</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-muted">
                        <div className="h-1.5 rounded-full" style={{ backgroundColor: x.r.code === cur.code ? "var(--c-s3)" : C.grey, width: Math.max(1.5, Math.min(100, (Math.abs(x.v) / (rkMax || 1)) * 100)) + "%" }} />
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            </Section>

            <div className="rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">What these figures mean</p>
              </div>
              <ExpandInfo q="Who is the 'average worker'?">
                A single person with no children, working full time and earning the average wage in their country. The OECD uses the same worker everywhere so that tax systems can be compared fairly. Families with children, or people on higher or lower pay, would see different results.
              </ExpandInfo>
              <ExpandInfo q="What does 'adjusted for prices' (purchasing power) mean?">
                $1,000 goes much further in some countries than others. Adjusting for purchasing power converts pay using what money actually buys in each country, rather than the exchange rate, so it is a fairer guide to living standards.
              </ExpandInfo>
              <ExpandInfo q="What is the tax wedge?">
                The share of the full cost of employing someone that goes to the state. It adds the employer's contributions (in the UK, employer National Insurance) to the income tax and social security the worker pays.
              </ExpandInfo>
              <ExpandInfo q="What does 'US = 100' mean?">
                Price levels are shown against the United States. A score of 120 means prices are about 20% higher than in the US; 80 means about 20% lower.
              </ExpandInfo>
              <ExpandInfo q="Why are the figures national rather than for the capital city?">
                No official source publishes wages, taxes and prices city by city for every country in the same way. National averages are shown against each capital so that every country is measured on the same basis.
              </ExpandInfo>
              <p className="pt-3 text-sm text-muted-foreground">
                See how the UK compares on growth, debt and tax in <a href="/uk-vs-the-world" className={LINK}>UK vs the World</a>, what the UK collects in tax on the <a href="/tax-page" className={LINK}>Tax page</a>, and UK pay against inflation on <a href="/labour-welfare-unemployment-living-standards" className={LINK}>Jobs, Pay and Prices</a>.
              </p>
            </div>

            <section className="space-y-2 rounded-[22px] p-5 text-sm leading-relaxed md:p-6" style={{ background: CREAM }}>
              <h2 className="text-lg font-bold">About These Figures</h2>
              <p>Source: <a href={srcUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{meta["Source"] || "OECD"}</a>. {meta["Last Checked"] ? "Checked for updates on " + meta["Last Checked"] + ". " : ""}The OECD publishes these figures once a year.</p>
              <p>{meta["Worker Note"] || ""} {meta["Place Note"] || ""}</p>
              <p>Take-home pay in US dollars uses average exchange rates for the year, so it moves when currencies move. The version adjusted for prices strips that out.</p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
