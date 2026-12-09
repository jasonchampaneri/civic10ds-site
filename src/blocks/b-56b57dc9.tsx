import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowUp, ArrowDown, Minus, ArrowRight, Share2, Link2, Image as ImageIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Same sheets and fields as the Polling Snapshot and Where the Money Goes blocks this replaces.
const ds = datasource.define({ polling: "polling", spending: "spending" });

const pollSelect = q.select({
  party: "Party",
  share: "Vote Share (%)",
  change: "7-Day Change",
  source: "Methodology / Source",
});
const spendSelect = q.select({
  order: "Order",
  line: "Line",
  level: "Level",
  year: "Latest Year",
  latest: "Latest (£bn)",
  chgPct: "Change (%)",
  share: "Share of TME (%)",
  gdp: "Per Cent Of GDP",
  prev: "Previous (£bn)",
});

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}
const clean = (v: string) => v.replace(/[\s,;:]+$/, "");

const GREEN = "var(--c-ink)";
const BRASS = "var(--c-signal)";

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
const SHARE_TOPIC = "Polling";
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

// Party colours are used only here, where they mean parties.
function partyColor(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("labour")) return "#E4003B";
  if (n.includes("conservative")) return "#0087DC";
  if (n.includes("reform")) return "#12B6CF";
  if (n.includes("liberal") || n.includes("lib dem")) return "#FAA61A";
  if (n.includes("green")) return "#02A95B";
  if (n.includes("snp")) return "#E8C547";
  if (n.includes("plaid")) return "#005B54";
  return "var(--c-comp)";
}

import { useEffect as useEffectMD, useState as useStateMD } from "react";

// More detail: this section starts closed so the page stays short. It opens when tapped, or when the page is opened at #money.
const MD_ANCHOR = "money";
const MD_TITLE = "Polls and money";
const MD_SUB = "Voting intention, and where public money goes";

export default function Block() {
  const [open, setOpen] = useStateMD(false);
  useEffectMD(() => {
    const check = () => { if (MD_ANCHOR && window.location.hash === "#" + MD_ANCHOR) setOpen(true); };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);
  return (
    <>
      <div className="container" style={{ background: "var(--c-bg)" }}>
        <div className="content py-2" id={open ? undefined : MD_ANCHOR || undefined} style={{ scrollMarginTop: 80 }}>
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-4 rounded-2xl border bg-white px-5 py-4 text-left transition-colors hover:bg-black/[0.03]"
            style={{ borderColor: "var(--c-line)", color: "var(--c-ink)" }}>
            <span className="min-w-0">
              <span className="block text-base font-bold">{MD_TITLE}</span>
              <span className="block text-sm" style={{ color: "var(--c-muted)" }}>{MD_SUB}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--c-ink)" }}>
              {open ? "Hide" : "Show"}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }}><path d="M6 9l6 6 6-6" /></svg>
            </span>
          </button>
        </div>
      </div>
      {open ? <BlockInner /> : null}
    </>
  );
}

function BlockInner() {
  const pollTitle = useTextSetting({ name: "pollTitle", label: "Polling title", initialValue: "Voting Intention" });
  const pollLinkText = useTextSetting({ name: "pollLinkText", label: "Polling link text", initialValue: "Full polling tracker" });
  const pollLinkUrl = useTextSetting({ name: "pollLinkUrl", label: "Polling link address", initialValue: "/parliament-polling-legislation-tracker-page" });
  const moneyTitle = useTextSetting({ name: "moneyTitle", label: "Spending title", initialValue: "Where the Money Goes" });
  const moneyLinkUrl = useTextSetting({ name: "moneyLinkUrl", label: "Spending link address", initialValue: "/spending-page" });

  const [allMoney, setAllMoney] = useState(false);

  // ---------- polling (logic from the Polling Snapshot block) ----------
  const pQ = useRecords({ from: ds.polling, select: pollSelect, count: 30 });
  const raw = (pQ.data?.pages.flatMap((p) => p.items) ?? []).map((item: any) => {
    const f = item.fields as any;
    return { id: String(item.id), name: String(f.party ?? "").trim(), share: toNum(f.share), change: toNum(f.change), source: String(f.source ?? "").trim() };
  });
  const rawTotal = raw.reduce((s, r) => s + (r.share ?? 0), 0);
  const scale = rawTotal > 0 && rawTotal <= 2 ? 100 : 1;
  const parties = raw.filter((r) => r.name && r.share !== null).map((r) => ({ id: r.id, name: r.name, share: (r.share as number) * scale, change: r.change }));
  const isOthers = (n: string) => n.toLowerCase().startsWith("other");
  const sorted = [...parties].sort((a, b) => {
    if (isOthers(a.name) !== isOthers(b.name)) return isOthers(a.name) ? 1 : -1;
    return b.share - a.share;
  });
  const ranked = sorted.filter((p) => !isOthers(p.name));
  const top = ranked.slice(0, 4);
  const restParties = sorted.filter((p) => !top.includes(p));
  const totalShare = sorted.reduce((s, p) => s + p.share, 0) || 100;
  const sourceNote = raw.find((r) => r.source)?.source ?? "";

  // ---------- spending (logic from the Where the Money Goes block) ----------
  const sQ = useRecords({ from: ds.spending, select: spendSelect, count: 100 });
  const all = (sQ.data?.pages.flatMap((p) => p.items) ?? []).map((item: any) => {
    const f = item.fields as any;
    return {
      id: String(item.id), line: String(f.line ?? "").trim(), level: String(f.level ?? "").trim(), year: String(f.year ?? "").trim(),
      bn: toNum(f.latest), chg: toNum(f.chgPct), share: toNum(f.share), gdp: toNum(f.gdp), prev: toNum(f.prev),
    };
  });
  const total = all.filter((r) => r.level === "Total").find((r) => /managed/i.test(r.line)) || all.filter((r) => r.level === "Total")[0];
  const rows = all
    .filter((r) => r.level === "Function" && r.line && r.bn !== null && r.share !== null)
    .sort((a, b) => (b.bn as number) - (a.bn as number));
  const maxShare = Math.max(...rows.map((r) => Math.abs(r.share as number)), 1);
  const year = (total && total.year) || (rows[0] && rows[0].year) || "";
  const shownRows = allMoney ? rows : rows.slice(0, 5);

  const card = "flex min-w-0 flex-col rounded-2xl border border-t-4 border-t-[var(--c-ink)] bg-card p-4 md:rounded-[18px] md:p-6";

  // ---------- what each card's share image shows ----------
  const pollMethod = sourceNote.split(/\s*Source:\s*/)[0].replace(/\s*\([^)]*\)/, "").trim();
  const pollSrc = (sourceNote.split(/Source:\s*/)[1] || "").split(".")[0].trim();
  const leader = ranked.length > 1 && ranked[0].share > ranked[1].share ? ranked[0] : null;
  const specPoll = (): ShareSpec => ({
    id: "voting-intention",
    title: pollTitle,
    headline: leader ? `${leader.name} has the largest share of voting intention, at ${nf(1, 1).format(leader.share)}%` : undefined,
    topic: "Polling",
    // dates come from the method note, e.g. "... 22 Oct 2026 to 26 Oct 2026"; no subtitle so every party's bar fits
    date: (pollMethod.match(/\d{1,2} [A-Z][a-z]{2} \d{4}(?![\s\S]*\d{1,2} [A-Z][a-z]{2} \d{4})/) || [])[0] ? "Polls to " + (pollMethod.match(/\d{1,2} [A-Z][a-z]{2} \d{4}(?![\s\S]*\d{1,2} [A-Z][a-z]{2} \d{4})/) as RegExpMatchArray)[0] : undefined,
    bars: sorted.map((p) => ({ label: isOthers(p.name) ? "Others" : p.name, value: p.share, text: nf(1, 1).format(p.share) + "%", color: partyColor(p.name) })),
    foot: pollSrc ? "Source: " + pollSrc + (pollMethod ? " · " + pollMethod : "") : "civic10ds.co.uk",
  });
  const biggest = rows.length ? rows[0] : null;
  const specMoney = (): ShareSpec => ({
    id: "where-the-money-goes",
    title: moneyTitle,
    headline: biggest ? `${clean(biggest.line)} is the largest area of public spending, at £${nf(1, 1).format(biggest.bn as number)}bn` : undefined,
    topic: "Public spending",
    date: year || undefined,
    subtitle:
      total && total.bn !== null
        ? "£" + nf(1, 1).format(total.bn) + "bn of public spending, " + year + (total.gdp !== null ? " · " + nf(1, 1).format(total.gdp) + "% of GDP" : "")
        : undefined,
    bars: shownRows.map((r) => ({ label: clean(r.line), value: Math.abs(r.share as number), text: ((r.bn as number) < 0 ? "−" : "") + "£" + nf(1, 1).format(Math.abs(r.bn as number)) + "bn" })),
    foot: "Source: HM Treasury, PESA 2026 · Cash amounts, bars show share of total managed expenditure",
  });

  // Open a shared link: scroll to the card and highlight it briefly
  const loading = pQ.status !== "success" || sQ.status !== "success";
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
    <div ref={rootRef} className="container py-4 md:py-6">
      <section id="money" style={{ scrollMarginTop: 80 }} className="content grid gap-3.5 md:grid-cols-2 md:gap-5">
        {/* Voting intention */}
        <div className={card + " gap-3 md:gap-3.5"}>
          <div data-share-id="voting-intention" className="flex items-start justify-between gap-2">
            <h2 className="text-[19px] font-bold tracking-tight md:text-xl">{pollTitle}</h2>
            {pQ.status === "success" && sorted.length > 0 ? (
              <div className="-my-1.5 -mr-1.5">
                <ShareMenu spec={specPoll} />
              </div>
            ) : null}
          </div>
          {pQ.status === "pending" && <Skeleton className="h-28 rounded-xl" />}
          {pQ.status === "error" && <p className="text-sm text-muted-foreground">The latest polling couldn't be loaded. Please refresh the page.</p>}
          {pQ.status === "success" && sorted.length > 0 && (
            <>
              <div className="flex h-4 w-full overflow-hidden rounded-full bg-muted md:h-[18px]">
                {sorted.map((p) => (
                  <div key={p.id} title={p.name + " " + nf(1, 1).format(p.share) + "%"} style={{ width: (p.share / totalShare) * 100 + "%", backgroundColor: partyColor(p.name) }} />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                {top.map((p) => {
                  const abs = p.change === null ? null : Math.abs(p.change);
                  const dir = p.change === null || (abs !== null && abs < 0.05) ? 0 : p.change > 0 ? 1 : -1;
                  return (
                    <div key={p.id} className="flex min-w-0 flex-col">
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="h-[9px] w-[9px] shrink-0 rounded-full" style={{ backgroundColor: partyColor(p.name) }} />
                        <span className="truncate">{p.name}</span>
                      </span>
                      <span className="text-xl font-bold tabular-nums md:text-[22px]">{nf(1, 1).format(p.share)}%</span>
                      {p.change !== null && (
                        <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                          {dir > 0 ? <ArrowUp className="h-3 w-3" /> : dir < 0 ? <ArrowDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                          {dir === 0 ? "No change" : nf(1, 1).format(abs as number) + " pts"}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              {restParties.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Plus {restParties.map((p) => (isOthers(p.name) ? "others" : p.name) + " " + nf(1, 1).format(p.share) + "%").join(", ")}. Changes are vs 7 days ago. Polls are surveys, not results.
                </p>
              )}
              {sourceNote && <p className="hidden text-xs text-muted-foreground md:block">{sourceNote}</p>}
              <a href={pollLinkUrl} className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-[var(--c-ink)] no-underline hover:underline">
                {pollLinkText}
                <ArrowRight className="h-4 w-4" />
              </a>
            </>
          )}
        </div>

        {/* Where the money goes */}
        <div className={card + " gap-2.5 md:gap-3"}>
          <div data-share-id="where-the-money-goes">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-[19px] font-bold tracking-tight md:text-xl">{moneyTitle}</h2>
              {sQ.status === "success" && rows.length > 0 ? (
                <div className="-my-1.5 -mr-1.5">
                  <ShareMenu spec={specMoney} />
                </div>
              ) : null}
            </div>
            {total && total.bn !== null && (
              <p className="mt-1 text-xs text-muted-foreground md:text-[13px]">
                £{nf(1, 1).format(total.bn)}bn of public spending, {year}
                {total.gdp !== null ? " · " + nf(1, 1).format(total.gdp) + "% of GDP" : ""}
              </p>
            )}
          </div>
          {sQ.status === "pending" && <Skeleton className="h-40 rounded-xl" />}
          {sQ.status === "error" && <p className="text-sm text-muted-foreground">The spending figures couldn't be loaded. Please refresh the page.</p>}
          {sQ.status === "success" &&
            shownRows.map((r) => (
              <div key={r.id}>
                <div className="flex items-baseline justify-between gap-2.5 text-[13px] md:text-sm">
                  <span className="min-w-0">{clean(r.line)}</span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {(r.bn as number) < 0 ? "−" : ""}£{nf(1, 1).format(Math.abs(r.bn as number))}bn
                    <span className="font-normal text-muted-foreground"> · {nf(1, 1).format(r.share as number)}%</span>
                  </span>
                </div>
                <div className="mt-1 h-[7px] overflow-hidden rounded-full bg-[var(--c-raised)] md:h-2">
                  <div className="h-full rounded-full bg-[var(--c-ink)]" style={{ width: Math.max((Math.abs(r.share as number) / maxShare) * 100, 1.5) + "%" }} />
                </div>
              </div>
            ))}
          {sQ.status === "success" && (
            <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-1">
              {rows.length > 5 ? (
                <button type="button" onClick={() => setAllMoney(!allMoney)} className="h-11 text-sm font-semibold text-[var(--c-ink)] md:h-auto">
                  {allMoney ? "Show top 5" : "Show all " + rows.length + " areas"}
                </button>
              ) : (
                <span />
              )}
              <a href={moneyLinkUrl} className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--c-ink)] no-underline hover:underline">
                Full spending breakdown
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          )}
          {sQ.status === "success" && (
            <p className="text-[11px] leading-snug text-muted-foreground">Share of total managed expenditure. Cash amounts. Source: HM Treasury, PESA 2026.</p>
          )}
        </div>
      </section>
    </div>
  );
}
