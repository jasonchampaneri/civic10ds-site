import { datasource, useRecords, q } from "@/lib/datasource";
import { Skeleton } from "@/components/ui/skeleton";
import { Share2, Link2, Image as ImageIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
  yAuto?: boolean; // lines: axis fitted to the data instead of starting at zero
  marker?: { x: number; y: number; label: string }; // e.g. same point last year
  legend?: { label: string; color: string; dashed?: boolean }[];
  table?: { head: string[]; rows: string[][]; hi?: number; align?: ("left" | "right")[] };
  foot: string; // "Source: X · detail" (used when source/status are not given)
  source?: string;
  status?: string; // e.g. "Official statistics · as at 28 Oct 2026 · provisional"
};
const SHARE_TOPIC = "UK government data";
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
    const nice = spec.yAuto ? sNice(Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.y))) : sNice(Math.min(0, ...all.map((p) => p.y)), Math.max(...all.map((p) => p.y)));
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
      sHalo(ctx, sFit(ctx, l.s.label, room), l.x, l.y, l.s.color || SV.ink);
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

// ---------- More small boats figures ----------
const GREEN = "var(--c-ink)";

// ---------- The Civic 10DS card look (as on the Immigration page) ----------
const MINT = "var(--c-s3)";
function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: GREEN }}>
      <span className="inline-block h-[3px] w-5 rounded" style={{ background: MINT }} />
      {children}
    </div>
  );
}
/** Green footer on every card: the 10 mark, the name, and where the figures come from. */
function BrandStrip({ source }: { source?: string }) {
  return (
    <div className="mt-auto pt-5">
      <div className="-mx-5 -mb-5 flex items-center gap-2 rounded-b-[22px] px-5 py-2.5 md:-mx-6 md:-mb-6 md:px-6" style={{ background: GREEN }}>
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-white text-[10px] font-extrabold" style={{ color: GREEN }}>10</span>
        <span className="whitespace-nowrap text-[12px] font-bold text-white">Civic 10 Downing Street</span>
        {source ? <span className="ml-auto min-w-0 truncate text-right text-[11px]" style={{ color: "var(--c-comp)" }}>{source}</span> : null}
      </div>
    </div>
  );
}

const NEUTRAL = "#7C8B84";
const ds = datasource.define({ terms: "terms", years: "years", records: "records", nat: "nat", outcomes: "outcomes", meta: "meta" });
const termSel = q.select({ type: "Type", name: "Name", party: "Party", start: "Start", end: "End", people: "People", boats: "Boats", dataTo: "Data to", days: "Days", perDay: "Per day", perBoat: "People per boat" });
const yearSel = q.select({ year: "Year", people: "People", boats: "Boats", prevented: "Prevented (French authorities)", perBoat: "People per boat", baseTo: "Base to", arrPrev: "Arrived in prevented weeks" });
const recSel = q.select({ record: "Record", rank: "Rank", date: "Date", people: "People", boats: "Boats", end: "End date" });
const natSel = q.select({ name: "Nationality", latest: "Latest year", prev: "Previous year", label: "Latest label", prevLabel: "Previous label" });
const outSel = q.select({ year: "Year", arrivals: "Arrivals (by arrival date)", claims: "With an asylum claim", share: "Share claiming asylum", returns: "Returns of small boat arrivals" });
const metaSel = q.select({ item: "Item", url: "Source URL", dataTo: "Data to", source: "Source" });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}
function fd(s: unknown): string {
  const str = String(s ?? "").trim();
  if (!str) return "";
  // date-time values may arrive shifted to UTC (e.g. 23:00 the day before), so round to the nearest day
  if (/T\d/.test(str)) {
    const t = Date.parse(str);
    if (!isNaN(t)) {
      const d = new Date(t + 12 * 3600000);
      return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    }
  }
  const m = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return str;
  return `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
}
const n0 = (v: number | null) => (v === null ? "—" : new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 }).format(v));
const n1 = (v: number | null) => (v === null ? "—" : new Intl.NumberFormat("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v));
const pct = (v: number | null) => (v === null ? "—" : Math.round(v * 100) + "%");
const items = (r: any) => (r?.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);

function Card({ id, title, sub, share, children, foot }: { id: string; title: string; sub?: string; share?: () => ShareSpec; children: any; foot?: string }) {
  return (
    <section id={id} data-share-id={id} className="flex min-w-0 flex-col overflow-hidden rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={{ borderTop: "4px solid " + GREEN }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-bold leading-snug md:text-xl">{title}</h3>
          {sub ? <p className="mt-1 text-sm text-muted-foreground">{sub}</p> : null}
        </div>
        {share ? <ShareMenu spec={share} /> : null}
      </div>
      <div className="mt-4">{children}</div>
      {foot ? <p className="mt-4 text-xs text-muted-foreground">{foot}</p> : null}
      <BrandStrip source={(foot && (foot.match(/^Source: ([^.,;(]+)/) || [])[1]) || "Home Office"} />
    </section>
  );
}

function Bars({ rows, fmt, color = GREEN }: { rows: { label: string; value: number; note?: string }[]; fmt: (v: number) => string; color?: string }) {
  const max = Math.max(1e-9, ...rows.map((r) => r.value));
  const hasNotes = rows.some((r) => r.note);
  return (
    <div className="space-y-2.5">
      {rows.map((r) => (
        <div key={r.label} className={"grid items-center gap-3 text-sm " + (hasNotes ? "grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_auto_4.25rem]" : "grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto]")}>
          <span className="truncate font-medium">{r.label}</span>
          <span className="block min-w-0">
            <span className="block h-4 rounded" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, backgroundColor: color }} />
          </span>
          <span className="whitespace-nowrap text-right font-semibold tabular-nums">{fmt(r.value)}</span>
          {hasNotes ? <span className="hidden whitespace-nowrap text-right text-xs tabular-nums text-muted-foreground sm:block">{r.note || ""}</span> : null}
        </div>
      ))}
    </div>
  );
}

function MoreFigures() {
  const tq = useRecords({ from: ds.terms, select: termSel, count: 50 });
  const yq = useRecords({ from: ds.years, select: yearSel, count: 50 });
  const rq = useRecords({ from: ds.records, select: recSel, count: 50 });
  const nq = useRecords({ from: ds.nat, select: natSel, count: 60 });
  const oq = useRecords({ from: ds.outcomes, select: outSel, count: 50 });
  const mq = useRecords({ from: ds.meta, select: metaSel, count: 20 });
  const [termView, setTermView] = useState<"pm" | "party">("pm");

  const terms = items(tq).filter((t: any) => t.name);
  const byStart = (a: any, b: any) => String(a.start).localeCompare(String(b.start));
  const pms = terms.filter((t: any) => String(t.type).trim() === "Prime Minister").sort(byStart);
  const parties = terms.filter((t: any) => String(t.type).trim() === "Party").sort(byStart);
  const years = items(yq)
    .map((y: any) => ({ year: toNum(y.year), people: toNum(y.people), boats: toNum(y.boats), prevented: toNum(y.prevented), perBoat: toNum(y.perBoat), baseTo: y.baseTo, arrPrev: toNum(y.arrPrev) }))
    .filter((y: any) => y.year)
    .sort((a: any, b: any) => a.year - b.year);
  const recs = items(rq);
  const nat = items(nq);
  const outs = items(oq).sort((a: any, b: any) => String(a.year).localeCompare(String(b.year)));
  const meta = items(mq);
  const metaOf = (k: string) => meta.find((m: any) => String(m.item).trim() === k) || {};

  if (tq.status === "pending" && !terms.length) {
    return (
      <div className="container py-6">
        <div className="content space-y-4">
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  const dataTo = pms.length ? String(pms[0].dataTo) : "";
  const thisYear = years.length ? years[years.length - 1].year : new Date().getFullYear();
  const list = termView === "pm" ? pms : parties;

  // ---- share specs ----
  const termSpec = (): ShareSpec => {
    const rows = list.map((t: any) => ({ label: t.name + (!t.end ? (termView === "pm" ? " (in office)" : " (now)") : String(t.start).startsWith("2018-01-01") ? " (from Jan 2018)" : ""), value: toNum(t.perDay) ?? 0, text: n1(toNum(t.perDay)) + " a day", color: NEUTRAL }));
    return {
      id: "by-prime-minister",
      topic: "Small boats",
      date: `To ${fd(dataTo)}`,
      title: termView === "pm" ? "Small boat arrivals by Prime Minister" : "Small boat arrivals by party in government",
      subtitle: "Average people arriving per day in office, since January 2018",
      bars: rows,
      source: "Home Office",
      foot: "Source: Home Office",
      status: "Average per day in office. Crossings also depend on weather and other factors",
    };
  };
  const partySpec = (): ShareSpec => ({
    id: "by-party",
    topic: "Small boats",
    date: `To ${fd(dataTo)}`,
    title: "Small boat arrivals by party in government",
    subtitle: "Average people arriving per day, since January 2018",
    bars: parties.map((t: any) => ({ label: `${t.name}, ${fd(t.start).replace(/^\d+ /, "")} to ${t.end ? fd(t.end).replace(/^\d+ /, "") : "now"}`, value: toNum(t.perDay) ?? 0, text: n1(toNum(t.perDay)) + " a day", color: NEUTRAL })),
    source: "Home Office",
    foot: "Source: Home Office",
    status: `Totals: ${parties.map((t: any) => `${t.name} ${n0(toNum(t.people))}`).join(", ")} people`,
  });
  const perBoatSpec = (): ShareSpec => {
    const first = years[0];
    const last = years[years.length - 1];
    return {
      id: "people-per-boat",
      topic: "Small boats",
      date: `To ${fd(dataTo)}`,
      title: "People per boat, by year",
      headline: first && last ? `Boats now carry ${n0(last.perBoat)} people on average, up from ${n0(first.perBoat)} in ${first.year}` : undefined,
      subtitle: "Average people per boat arriving in the UK",
      bars: years.map((y: any) => ({ label: String(y.year) + (y.year === thisYear ? " so far" : ""), value: y.perBoat ?? 0, text: n1(y.perBoat), hi: y.year === thisYear })),
      source: "Home Office",
      foot: "Source: Home Office",
      status: `Daily figures to ${fd(dataTo)}, provisional`,
    };
  };
  const prevYears = years.filter((y: any) => y.prevented !== null);
  const preventedSpec = (): ShareSpec => ({
    id: "prevented",
    topic: "Small boats",
    date: metaOf("daily").dataTo ? `To ${fd(metaOf("daily").dataTo)}` : undefined,
    title: "Arrivals and Crossings Prevented",
    subtitle: "People who arrived in the UK, and people stopped by the French authorities",
    table: {
      head: ["Year", "Arrived", "Prevented", "Prevented share"],
      rows: prevYears.map((y: any) => { const a = y.arrPrev || y.people; return [String(y.year) + (y.year === thisYear ? " so far" : ""), n0(a), n0(y.prevented), pct(y.prevented && a ? y.prevented / (y.prevented + a) : null)]; }),
    },
    source: "Home Office",
    foot: "Source: Home Office",
    status: "Prevented figures are reported weekly, from 2024",
  });
  const natRows = nat.filter((r: any) => !/^(Total|All other|Not currently)/i.test(String(r.name))).map((r: any) => ({ name: String(r.name), latest: toNum(r.latest) ?? 0, prev: toNum(r.prev) ?? 0 })).sort((a: any, b: any) => b.latest - a.latest).slice(0, 10);
  const natLabel = nat.length ? String(nat[0].label) : "";
  const natTotal = toNum((nat.find((r: any) => String(r.name).trim() === "Total") || {}).latest);
  const natSpec = (): ShareSpec => ({
    id: "nationality",
    topic: "Small boats",
    date: natLabel,
    title: "Small boat arrivals by nationality, top 10",
    headline: natRows.length && natTotal ? `${natRows[0].name} was the most common nationality of small boat arrivals, ${n0(natRows[0].latest)} of ${n0(natTotal)}` : undefined,
    subtitle: natLabel,
    bars: natRows.map((r: any, i: number) => ({ label: r.name, value: r.latest, text: n0(r.latest), hi: i === 0 })),
    source: "Home Office",
    foot: "Source: Home Office",
    status: `Immigration system statistics, ${natLabel.charAt(0).toLowerCase() + natLabel.slice(1)}`,
  });
  const outYears = outs.filter((o: any) => toNum(o.arrivals) !== null);
  const latestOut = outYears[outYears.length - 1];
  const outSpec = (): ShareSpec => ({
    id: "after-arrival",
    topic: "Small boats",
    date: metaOf("returns").dataTo ? `Data to ${metaOf("returns").dataTo}` : undefined,
    title: "After Arrival: asylum claims and returns",
    headline: latestOut ? `${pct(toNum(latestOut.share))} of people who crossed in ${latestOut.year} have claimed asylum` : undefined,
    table: {
      head: ["Year", "Arrived", "Claimed asylum", "Returned"],
      rows: outs.filter((o: any) => toNum(o.arrivals) !== null && toNum(o.share) !== null).slice(-6).map((o: any) => [String(o.year), n0(toNum(o.arrivals)), toNum(o.share) !== null ? `${n0(toNum(o.claims))} (${pct(toNum(o.share))})` : "—", n0(toNum(o.returns))]),
    },
    source: "Home Office",
    foot: "Source: Home Office",
    status: "Asylum claims by year of arrival; returns by date of return (not the same people)",
  });

  const busiest = recs.filter((r: any) => String(r.record).trim() === "Busiest day").sort((a: any, b: any) => (toNum(a.rank) ?? 0) - (toNum(b.rank) ?? 0));
  const runAll = recs.find((r: any) => String(r.record).trim() === "Longest run with no crossings");
  const run20 = recs.find((r: any) => String(r.record).trim() === "Longest run with no crossings since 2020");
  const crossDays = recs.find((r: any) => String(r.record).trim() === "Days with crossings");
  const daysRec = recs.find((r: any) => String(r.record).trim() === "Days recorded");
  const recSpec = (): ShareSpec => ({
    id: "records",
    topic: "Small boats",
    date: daysRec ? `Since ${fd(daysRec.date)}` : undefined,
    title: "Busiest days for small boat crossings",
    headline: busiest[0] ? `The busiest day on record was ${fd(busiest[0].date)}, when ${n0(toNum(busiest[0].people))} people arrived` : undefined,
    table: { head: ["Day", "People", "Boats"], rows: busiest.map((b: any) => [fd(b.date), n0(toNum(b.people)), n0(toNum(b.boats))]) },
    source: "Home Office",
    foot: "Source: Home Office",
    status: daysRec ? `Daily figures, ${fd(daysRec.date)} to ${fd(daysRec.end)}` : "Home Office daily figures",
  });

  return (
    <div className="container py-6 md:py-10">
      <div className="content space-y-6">
        <header>
          <Eyebrow>Small boats</Eyebrow>
          <h2 className="text-2xl font-bold tracking-tight md:text-3xl">More small boat figures</h2>
          <p className="mt-2 text-muted-foreground">Who was in office, who is crossing, and what happens next. All figures from the Home Office.</p>
        </header>

        <Card
          id="by-prime-minister"
          title="Arrivals by Prime Minister"
          sub={`People arriving by small boat during each term, since records began in January 2018. Figures to ${fd(dataTo)}.`}
          share={termSpec}
          foot="Source: Home Office daily figures, provisional. The day a new Prime Minister took office is counted in their term."
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">{termView === "pm" ? "Prime Minister" : "Party"}</th>
                  {termView === "pm" ? <th className="py-2 pr-3 font-semibold">Party</th> : null}
                  <th className="py-2 pr-3 font-semibold">Period counted</th>
                  <th className="py-2 pr-3 text-right font-semibold">Days</th>
                  <th className="py-2 pr-3 text-right font-semibold">People</th>
                  <th className="py-2 pr-3 text-right font-semibold">Boats</th>
                  <th className="py-2 text-right font-semibold">Per day</th>
                </tr>
              </thead>
              <tbody>
                {list.map((t: any) => (
                  <tr key={t.name} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 font-semibold">{t.name}</td>
                    {termView === "pm" ? <td className="py-2.5 pr-3 text-muted-foreground">{t.party}</td> : null}
                    <td className="py-2.5 pr-3 text-muted-foreground">
                      {fd(t.start)} to {t.end ? fd(t.end) : `${fd(t.dataTo)} (in office)`}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{n0(toNum(t.days))}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{n0(toNum(t.people))}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{n0(toNum(t.boats))}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">{n1(toNum(t.perDay))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
            Terms vary in length, from a few weeks to several years, so "per day" is the fairest comparison. Crossings also rise and fall with the weather, French coastal policing, smuggling networks and events abroad, so these figures show what happened during each term, not what caused it. Theresa May's figure covers only January 2018 onwards, when records begin.
          </p>
        </Card>

        <Card id="by-party" title="Arrivals by Party in Government" sub={`Since records began in January 2018. Figures to ${fd(dataTo)}.`} share={partySpec} foot="Source: Home Office daily figures, provisional. Conservative government to 4 July 2024; Labour government from 5 July 2024 (election result).">
          <div className="grid gap-4 sm:grid-cols-2">
            {parties.map((t: any) => (
              <div key={t.name} className="rounded-xl border p-4">
                <p className="text-sm font-semibold text-muted-foreground">{t.name} government</p>
                <p className="text-xs text-muted-foreground">
                  {fd(t.start)} to {t.end ? fd(t.end) : `${fd(t.dataTo)} (in office)`} · {n0(toNum(t.days))} days
                </p>
                <p className="mt-3 text-3xl font-bold tabular-nums">{n0(toNum(t.people))}</p>
                <p className="text-sm text-muted-foreground">people, on {n0(toNum(t.boats))} boats</p>
                <p className="mt-2 text-sm">
                  <span className="font-semibold tabular-nums">{n1(toNum(t.perDay))}</span> a day on average · <span className="font-semibold tabular-nums">{n1(toNum(t.perBoat))}</span> people per boat
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">The same caution applies as for Prime Ministers: crossings depend on many things beyond government policy, and the two periods are different lengths.</p>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card id="records" title="Records" sub="Busiest days and the longest gaps between crossings" share={recSpec} foot={daysRec ? `Source: Home Office daily figures, ${fd(daysRec.date)} to ${fd(daysRec.end)}. Updated weekly.` : "Source: Home Office daily figures."}>
            <ol className="space-y-2 text-sm">
              {busiest.map((b: any, i: number) => (
                <li key={i} className="flex items-baseline justify-between gap-3 border-b pb-2 last:border-0">
                  <span>
                    <span className="mr-2 inline-block w-5 text-muted-foreground">{i + 1}.</span>
                    {fd(b.date)}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {n0(toNum(b.people))} people <span className="font-normal text-muted-foreground">on {n0(toNum(b.boats))} boats</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {run20 ? (
                <div className="rounded-xl bg-muted/60 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Longest gap since 2020</p>
                  <p className="mt-1 text-2xl font-bold" style={{ color: GREEN }}>{n0(toNum(run20.people))} days</p>
                  <p className="text-xs text-muted-foreground">{fd(run20.date)} to {fd(run20.end)}</p>
                </div>
              ) : null}
              {crossDays && daysRec ? (
                <div className="rounded-xl bg-muted/60 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Days with crossings</p>
                  <p className="mt-1 text-2xl font-bold" style={{ color: GREEN }}>{n0(toNum(crossDays.people))}</p>
                  <p className="text-xs text-muted-foreground">of {n0(toNum(daysRec.people))} days since {fd(daysRec.date)}</p>
                </div>
              ) : null}
            </div>
            {runAll ? <p className="mt-3 text-xs text-muted-foreground">Longest gap overall: {n0(toNum(runAll.people))} days, {fd(runAll.date)} to {fd(runAll.end)}, when crossings were still rare.</p> : null}
          </Card>

        <Card id="prevented" title="Arrivals and Crossings Prevented" sub="People who reached the UK, and people the French authorities stopped from crossing" share={preventedSpec} foot="Source: Home Office weekly summary. Prevented figures are published from 2024, a week at a time, so arrivals here cover the same weeks as the prevented figures (for example, the latest week's prevented figure is not out yet). Years are counted by week ending, so totals are approximate at the start and end of each year.">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Year</th>
                  <th className="py-2 pr-3 text-right font-semibold">Arrived</th>
                  <th className="py-2 pr-3 text-right font-semibold">Prevented</th>
                  <th className="py-2 text-right font-semibold">Share prevented</th>
                </tr>
              </thead>
              <tbody>
                {prevYears.map((y: any) => (
                  <tr key={y.year} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 font-semibold">{y.year}{y.year === thisYear ? " so far" : ""}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{n0(y.arrPrev || y.people)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{n0(y.prevented)}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">{pct(y.prevented && (y.arrPrev || y.people) ? y.prevented / (y.prevented + (y.arrPrev || y.people)) : null)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card id="nationality" title="Top 10 Nationalities" sub={`Small boat arrivals, ${natLabel.charAt(0).toLowerCase() + natLabel.slice(1)}`} share={natSpec} foot={`Source: Home Office, Immigration system statistics (${natLabel.charAt(0).toLowerCase() + natLabel.slice(1)}). Updated quarterly. "Refugee" means people travelling on a refugee travel document.`}>
            <Bars rows={natRows.map((r: any) => ({ label: r.name, value: r.latest, note: r.prev ? `${r.latest >= r.prev ? "+" : "−"}${n0(Math.abs(r.latest - r.prev))}` : undefined }))} fmt={(v) => n0(v)} />
            {natTotal ? <p className="mt-3 text-xs text-muted-foreground">Out of {n0(natTotal)} arrivals in total.<span className="hidden sm:inline"> Grey figures show the change on the year before.</span></p> : null}
          </Card>

          <Card id="after-arrival" title="After Arrival" sub="How many claimed asylum, and returns of people who came by small boat" share={outSpec} foot="Source: Home Office, Immigration system statistics. Asylum claims are counted by year of arrival and can still rise for recent years. Returns are counted in the year they happened, so they are not the same people as that year's arrivals.">
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] sm:text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-3 font-semibold">Year</th>
                    <th className="py-2 pr-3 text-right font-semibold">Arrived</th>
                    <th className="py-2 pr-3 text-right font-semibold"><span className="sm:hidden">Asylum</span><span className="hidden sm:inline">Claimed asylum</span></th>
                    <th className="py-2 text-right font-semibold">Returned</th>
                  </tr>
                </thead>
                <tbody>
                  {outs.map((o: any) => (
                    <tr key={String(o.year)} className="border-b last:border-0">
                      <td className="py-2.5 pr-3 font-semibold">{String(o.year).replace(/\s*\(.*\)/, "")}{/\((\w+)-(\w+)\)/.test(String(o.year)) ? <span className="block text-xs font-normal text-muted-foreground">{String(o.year).replace(/.*\((\w+)-(\w+)\).*/, "$1 to $2")}</span> : null}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{n0(toNum(o.arrivals))}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{toNum(o.share) !== null ? `${pct(toNum(o.share))}` : "—"}</td>
                      <td className="py-2.5 text-right tabular-nums">{n0(toNum(o.returns))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ---------- Newsletter sign-up (unchanged) ----------
const ACTION = "https://assets.mailerlite.com/jsonp/2739248/forms/202235841859290675/subscribe";

// To add a topic later: create the group in MailerLite, then add a line here with its group ID.
const TOPICS = [
  { id: "202235725602620663", label: "Small boats" },
  { id: "202235734956967803", label: "Economy & Budget" },
  { id: "202235757442631333", label: "NHS" },
  { id: "202235767333848656", label: "Tax & Spending" },
];

function Newsletter() {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const submitted = useRef(false);

  return (
    <div className="container py-8 md:py-10">
      <div className="content">
        <div className="rounded-2xl border bg-card p-5 shadow-sm md:p-7">
          <div className="grid gap-6 md:grid-cols-5 md:gap-10">
            <div className="md:col-span-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Newsletter</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Know What Happened in the UK This Week</h2>
              <p className="mt-2 text-muted-foreground">
                Get one email a week with the official figures that changed, in plain English, each with its source.
                Independent, with no political spin. Unsubscribe any time.
              </p>
            </div>

            <div className="md:col-span-3">
              {state === "done" ? (
                <div className="rounded-xl border bg-muted/40 p-4">
                  <p className="font-semibold">Thank you!</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Check your inbox and click the link to confirm your sign-up. If it doesn't arrive in a few
                    minutes, look in your spam folder.
                  </p>
                </div>
              ) : (
                <form
                  action={ACTION}
                  method="post"
                  target="ml_hidden_frame"
                  className="space-y-4"
                  onSubmit={() => {
                    submitted.current = true;
                    setState("sending");
                  }}
                >
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <label htmlFor="nl-email" className="sr-only">
                      Email address
                    </label>
                    <input
                      id="nl-email"
                      type="email"
                      name="fields[email]"
                      required
                      autoComplete="email"
                      placeholder="Your email address"
                      className="h-11 w-full flex-1 rounded-lg border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                    <button
                      type="submit"
                      disabled={state === "sending"}
                      className="h-11 shrink-0 rounded-lg bg-[var(--c-ink)] px-6 text-base font-semibold text-white hover:opacity-90 disabled:opacity-60"
                    >
                      {state === "sending" ? "Sending..." : "Subscribe"}
                    </button>
                  </div>

                  <fieldset>
                    <legend className="text-sm font-medium">Topics you most want (optional)</legend>
                    <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 lg:grid-cols-3 xl:grid-cols-4">
                      {TOPICS.map((t) => (
                        <label key={t.id} className="flex cursor-pointer items-center gap-2 text-sm">
                          <input type="checkbox" name="groups[]" value={t.id} className="h-4 w-4 accent-[var(--c-ink)]" />
                          {t.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <input type="hidden" name="ml-submit" value="1" />
                  <input type="hidden" name="anticsrf" value="true" />

                  <p className="text-xs text-muted-foreground">
                    We use MailerLite to send the email. You'll get a confirmation email first, and your email
                    address and chosen topics are kept until you unsubscribe. See our{" "}
                    <a href="/privacy-policy" className="underline">
                      Privacy Policy
                    </a>
                    .
                  </p>
                </form>
              )}
            </div>
          </div>

          <iframe
            name="ml_hidden_frame"
            title="Sign-up submission"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onLoad={() => {
              if (submitted.current) setState("done");
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function Block() {
  return (
    <>
      <MoreFigures />
    </>
  );
}
