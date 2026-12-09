import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowUp, ArrowDown, Minus, ArrowRight, Share2, Link2, Image as ImageIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Same sheets and fields as the seven topic snapshot blocks this replaces.
const ds = datasource.define({
  tax: "tax",
  biz: "biz",
  cs: "cs",
  def: "def",
  nato: "nato",
  just: "just",
  ed: "ed",
  pisa: "pisa",
  tr: "tr",
});

const taxSelect = q.select({ id: "Metric ID", value: "Value", share: "Share of Total (%)", period: "Period", prior: "Prior Value", priorPeriod: "Prior Period", source: "Source" });
const bizSelect = q.select({ key: "Key", value: "Value", prev: "Previous", period: "Period", source: "Source" });
const csSelect = q.select({ metric: "Metric", value: "Value", previous: "Previous", change: "Change", changePct: "Change (%)", period: "Period", prevPeriod: "Previous Period", source: "Source" });
const defSelect = q.select({ id: "Metric ID", value: "Value", of: "Of Total", unit: "Unit", period: "Period", prior: "Prior Value", priorPeriod: "Prior Period", source: "Source" });
const natoSelect = q.select({ country: "Country", year: "Year", share: "Share", est: "Estimate" });
const justSelect = q.select({ key: "Key", value: "Value", prev: "Previous", period: "Period", source: "Source" });
const edSelect = q.select({ metric: "Metric", value: "Value", unit: "Unit", change: "Change", period: "Period", prevPeriod: "Previous Period", source: "Source" });
const pisaSelect = q.select({ subject: "Subject", rank: "Rank", period: "Period", source: "Source" });
const trSelect = q.select({ id: "Metric ID", value: "Value", of: "Of Total", unit: "Unit", period: "Period", prior: "Prior Value", priorPeriod: "Prior Period", source: "Source" });

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const fmt = (v: number) => nf(0, 0).format(v);
function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}
const str = (v: unknown) => String(v ?? "").trim();
const items = (Q: any): any[] => (Q.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);
const sgn = (c: number, eps: number) => (Math.abs(c) < eps ? 0 : c > 0 ? 1 : -1);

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
const SHARE_TOPIC = "Explore by topic";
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

// small: compact icon for tiles. align "left": menu opens to the right on phones (left-column tiles), right-aligned from md up.
function ShareMenu({ spec, small, align }: { spec: () => ShareSpec; small?: boolean; align?: "left" | "right" }) {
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
  const pos = (align === "left" ? "left-0 md:left-auto md:right-0 " : "right-0 ") + (small ? "top-8" : "top-10");
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-label="Share this"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={(small ? "h-7 w-7 " : "h-9 w-9 ") + "inline-flex items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"}
      >
        <Share2 className={small ? "h-3.5 w-3.5" : "h-4 w-4"} />
      </button>
      {open ? (
        <div className={"absolute " + pos + " z-30 w-52 overflow-hidden rounded-xl border bg-card py-1 text-sm normal-case tracking-normal shadow-lg"}>
          <button type="button" onClick={shareImage} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left font-medium hover:bg-muted">
            <ImageIcon className="h-4 w-4 shrink-0" style={{ color: GREEN }} /> Share image
          </button>
          <button type="button" onClick={copyLink} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left font-medium hover:bg-muted">
            <Link2 className="h-4 w-4 shrink-0" style={{ color: GREEN }} /> Copy link to this
          </button>
        </div>
      ) : null}
      {msg ? (
        <span role="status" className={"absolute " + pos + " z-30 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium normal-case tracking-normal text-white shadow"} style={{ backgroundColor: GREEN }}>
          {msg}
        </span>
      ) : null}
    </div>
  );
}

// A card: label, value (+ muted suffix), a change line (arrow + text + comparison) or a note, and a source line.
type C = { l: string; v: string; suf?: string; dir?: number; c?: string; vs?: string; note?: string; extra?: string; s: string };

type Topic = { id: string; name: string; path: string; blurb: string; source: string; status: string; cards: C[] };

function Card({ k, href, sid, i, spec }: { k: C; href: string; sid: string; i: number; spec: () => ShareSpec }) {
  return (
    <div data-share-id={sid} className="relative h-full rounded-xl md:rounded-[14px]">
    <a href={href} className="block h-full no-underline">
      <div className="flex h-full flex-col gap-[3px] rounded-xl border border-t-[3px] border-t-[var(--c-ink)] bg-card px-3 py-[11px] text-card-foreground transition-shadow hover:shadow-md md:gap-1 md:rounded-[14px] md:bg-background md:px-4 md:py-3.5">
        <p className="min-h-[24px] pr-7 text-[10px] font-semibold uppercase leading-tight tracking-[0.05em] text-muted-foreground md:min-h-0 md:text-[11px] md:tracking-[0.06em]">
          {k.l}
        </p>
        <p className="whitespace-nowrap text-xl font-bold leading-tight tracking-tight tabular-nums md:text-2xl">
          {k.v}
          {k.suf ? <span className="text-sm font-semibold text-muted-foreground md:text-base">{k.suf}</span> : null}
        </p>
        {k.dir !== undefined && k.c !== undefined ? (
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground md:text-xs">
            {k.dir > 0 ? <ArrowUp className="h-3 w-3 shrink-0" /> : k.dir < 0 ? <ArrowDown className="h-3 w-3 shrink-0" /> : <Minus className="h-3 w-3 shrink-0" />}
            <span className="min-w-0">
              <span className="font-medium text-foreground/80">{k.dir === 0 ? "No change" : k.c}</span>
              {k.dir !== 0 && k.vs ? " " + k.vs : ""}
            </span>
          </p>
        ) : k.note ? (
          <p className="text-[11px] text-muted-foreground md:text-xs">{k.note}</p>
        ) : (
          <p className="text-[11px] text-muted-foreground md:text-xs">&nbsp;</p>
        )}
        {k.extra ? <p className="text-[11px] text-muted-foreground md:text-xs">{k.extra}</p> : null}
        <p className="mt-auto hidden pt-1.5 text-[11px] text-muted-foreground md:block">{k.s}</p>
      </div>
    </a>
      <div
        className="absolute right-1 top-1.5 z-10"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
        }}
      >
        <ShareMenu small align={i % 2 === 0 ? "left" : "right"} spec={spec} />
      </div>
    </div>
  );
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Share headline per card: a plain sentence from the card's own figure (v) and period (p). Cards without a clear one get none.
const CARD_HEAD: Record<string, (v: string, p: string, k: C) => string | undefined> = {
  "Total tax receipts": (v, p) => (p ? `HMRC collected ${v} in tax in ${p}` : undefined),
  "Income tax": (v, p) => (p ? `Income tax raised ${v} in ${p}` : undefined),
  "National Insurance": (v, p) => (p ? `National Insurance raised ${v} in ${p}` : undefined),
  VAT: (v, p) => (p ? `VAT raised ${v} in ${p}` : undefined),
  "Corporation tax": (v, p) => (p ? `Corporation tax raised ${v} in ${p}` : undefined),
  "Private sector businesses": (v) => `The UK has ${v} private sector businesses`,
  "New companies registered": (v, p) => (p ? `${v} new companies were registered in ${p}` : undefined),
  "Company insolvencies a month": (v, p) => (p ? `There were ${v} company insolvencies a month in ${p}` : undefined),
  "Foreign investment projects": (v, p) => (p ? `The UK recorded ${v} foreign investment projects in ${p}` : undefined),
  "Civil servants": (v) => `${v} people work in the Civil Service`,
  "In the 5 largest departments": (v) => `${v} of civil servants work in the 5 largest departments`,
  "Armed forces personnel": (v) => `The UK armed forces have ${v} personnel`,
  "Defence spending": (v, p) => (p ? `UK defence spending was ${v} in ${p}` : undefined),
  "Core defence, % of GDP": (v) => `UK core defence spending is ${v} of GDP, on NATO's measure`,
  "Police officers": (v) => `There are ${v} police officers in England and Wales`,
  "Cases waiting in the Crown Court": (v) => `${v} cases are waiting to be heard in the Crown Court`,
  "People in prison": (v) => `${v} people are in prison in England and Wales`,
  "Adults who reoffend within a year": (v) => `${v} of adults reoffend within a year`,
  "Pupils in schools": (v) => `${v} pupils are in schools in England`,
  "Persistently absent": (v) => `${v} of pupils in England are persistently absent`,
  "GCSE English and maths 5+": (v) => `${v} of pupils got grade 5 or above in GCSE English and maths`,
  "Killed on the roads": (v, p) => (p ? `${v} people were killed on the roads in ${p}` : undefined),
  "Rail journeys": (v, p) => (p ? `There were ${v} rail journeys in ${p}` : undefined),
  "Trains on time": (v, p) => (p ? `${v} of trains ran on time in ${p}` : undefined),
};
// What a card's share image shows: the same label, figure, change line and source as the card.
const cardSpec = (t: { id: string; name: string }, k: C, sid: string) => (): ShareSpec => {
  const parts = k.s.split(" · ");
  const src = parts.length > 1 ? parts.slice(1).join(" · ") : parts[0];
  const period = parts.length > 1 ? parts[0] : "";
  const hasChange = k.dir !== undefined && k.c !== undefined;
  const pillText = hasChange ? (k.dir === 0 ? "No change" + (k.vs ? " " + k.vs : "") : (k.dir > 0 ? "▲ " : "▼ ") + String(k.c).replace(/ pts$/, " points") + (k.vs ? " " + k.vs : "")) : undefined;
  const fig = k.v + (k.suf ?? "");
  const hf = CARD_HEAD[k.l];
  const headline = hf && k.v && k.v !== "—" ? hf(fig, period, k) : undefined;
  return {
    id: sid,
    title: k.l,
    headline,
    topic: t.name,
    date: period || undefined,
    subtitle: headline ? undefined : period ? t.name + ", " + period : t.name,
    figure: fig,
    change: pillText,
    figureNote: [hasChange ? undefined : k.note, k.extra].filter(Boolean).join(". ") || undefined,
    foot: "Source: " + src + (period ? " · " + period : ""),
  };
};

const combine = (...st: string[]) => (st.includes("error") ? "error" : st.includes("pending") ? "pending" : "success");

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Explore by topic" });
  const subtitle = useTextSetting({ name: "subtitle", label: "Section subtitle", initialValue: "Pick a topic to see its key figures. Every topic has a full page." });
  const [sel, setSel] = useState("tax");

  const taxQ = useRecords({ from: ds.tax, select: taxSelect, count: 100 });
  const bizQ = useRecords({ from: ds.biz, select: bizSelect, count: 100 });
  const csQ = useRecords({ from: ds.cs, select: csSelect, count: 50 });
  const defQ = useRecords({ from: ds.def, select: defSelect, count: 100 });
  const natoQ = useRecords({ from: ds.nato, select: natoSelect, count: 100 });
  const justQ = useRecords({ from: ds.just, select: justSelect, count: 100 });
  const edQ = useRecords({ from: ds.ed, select: edSelect, count: 100 });
  const pisaQ = useRecords({ from: ds.pisa, select: pisaSelect, count: 100 });
  const trQ = useRecords({ from: ds.tr, select: trSelect, count: 100 });

  // ---------- Tax (from the Tax snapshot block) ----------
  const fyShort = (s: string) => s.replace(/^Financial year /, "").replace(/^(\d{4}) to \d{2}(\d{2})$/, "$1-$2");
  const taxRows = items(taxQ).map((f) => ({ id: str(f.id), value: toNum(f.value), share: toNum(f.share), period: str(f.period), prior: toNum(f.prior), priorPeriod: str(f.priorPeriod) }));
  const taxCard = (id: string, l: string): C | null => {
    const k = taxRows.find((r) => r.id === id && r.value !== null);
    if (!k) return null;
    const c: C = { l, v: "£" + nf(1, 1).format(k.value as number), suf: "bn", s: fyShort(k.period) + " · HMRC" };
    if (k.prior !== null) {
      const d = (k.value as number) - k.prior;
      const pc = k.prior ? (d / k.prior) * 100 : null;
      c.dir = sgn(d, 1e-9);
      c.c = pc !== null ? nf(1, 1).format(Math.abs(pc)) + "%" : "£" + nf(1, 1).format(Math.abs(d)) + "bn";
      c.vs = k.priorPeriod ? "vs " + fyShort(k.priorPeriod) : "";
    }
    if (k.share !== null && id !== "tax_total") c.extra = nf(1, 1).format(k.share) + "% of all receipts";
    return c;
  };
  const taxCards = [
    taxCard("tax_total", "Total tax receipts"),
    taxCard("tax_income_tax", "Income tax"),
    taxCard("tax_nics", "National Insurance"),
    taxCard("tax_vat", "VAT"),
    taxCard("tax_corp", "Corporation tax"),
  ].filter(Boolean) as C[];

  // ---------- Business ----------
  const bizRows = items(bizQ).map((f) => ({ key: str(f.key), value: toNum(f.value), prev: toNum(f.prev), period: str(f.period) }));
  const bizCard = (key: string, l: string, big: (v: number) => string, vs: string, src: string): C | null => {
    const k = bizRows.find((r) => r.key === key && r.value !== null);
    if (!k) return null;
    const c: C = { l, v: big(k.value as number), s: k.period + " · " + src };
    if (k.prev !== null && k.prev) {
      const pc = ((k.value as number) / k.prev - 1) * 100;
      c.dir = sgn(pc, 0.05);
      c.c = nf(1, 1).format(Math.abs(pc)) + "%";
      c.vs = vs;
    }
    return c;
  };
  const cnt = (v: number) => (v >= 1e6 ? nf(2, 2).format(v / 1e6) + "m" : nf(0, 0).format(v));
  const bizCards = [
    bizCard("businesses", "Private sector businesses", cnt, "vs start of 2024", "DBT"),
    bizCard("incorporations", "New companies registered", fmt, "on previous year", "Companies House"),
    bizCard("insolvencies_month", "Company insolvencies a month", fmt, "vs a year earlier", "Insolvency Service"),
    bizCard("fdi_projects", "Foreign investment projects", fmt, "on previous year", "DBT"),
  ].filter(Boolean) as C[];

  // ---------- Civil service ----------
  const csRows = items(csQ).map((f) => ({
    metric: str(f.metric), value: toNum(f.value), previous: toNum(f.previous), change: toNum(f.change), changePct: toNum(f.changePct),
    period: str(f.period), prevPeriod: str(f.prevPeriod), source: str(f.source),
  }));
  const csGet = (m: string) => csRows.find((r) => r.metric === m);
  const shortSource = (s: string) => (s.startsWith("Cabinet Office") ? "Cabinet Office" : s.startsWith("ONS") ? "ONS" : s);
  const hc = csGet("cs_headcount"), fte = csGet("cs_fte"), since = csGet("cs_since_base"), top5 = csGet("cs_top5"), dep = csGet("cs_departments");
  const csCards: C[] = [];
  if (hc && hc.value !== null)
    csCards.push({
      l: "Civil servants", v: fmt(hc.value),
      ...(hc.changePct !== null ? { dir: hc.change === null ? 0 : sgn(hc.change, 1e-9), c: nf(0, 1).format(Math.abs(hc.changePct)) + "%", vs: "vs " + hc.prevPeriod } : {}),
      extra: fte && fte.value !== null ? nf(0, 0).format(fte.value) + " full-time equivalent" : undefined,
      s: hc.period + " · " + shortSource(hc.source),
    });
  if (since && since.value !== null)
    csCards.push({ l: "Growth since " + (since.prevPeriod.match(/\d{4}/)?.[0] ?? ""), v: (since.value > 0 ? "+" : "") + nf(0, 1).format(since.value), suf: "%", note: since.prevPeriod + " to " + since.period, s: shortSource(since.source) });
  if (top5 && top5.value !== null)
    csCards.push({ l: "In the 5 largest departments", v: nf(0, 1).format(top5.value), suf: "%", note: "of all civil servants", s: top5.period + " · " + shortSource(top5.source) });
  if (dep && dep.value !== null) csCards.push({ l: "Departments", v: fmt(dep.value), s: dep.period + " · " + shortSource(dep.source) });

  // ---------- Defence ----------
  const defRows = items(defQ).map((f) => ({ id: str(f.id), value: toNum(f.value), of: toNum(f.of), unit: str(f.unit), period: str(f.period), prior: toNum(f.prior), priorPeriod: str(f.priorPeriod) }));
  const defGet = (id: string) => defRows.find((r) => r.id === id && r.value !== null);
  const moneyBig = (v: number) => (v >= 1000 ? { v: "£" + nf(1, 1).format(v / 1000), suf: "bn" } : { v: "£" + fmt(v), suf: "m" });
  const defDelta = (k: (typeof defRows)[number]): Partial<C> => {
    if (k.value === null || k.prior === null) return {};
    const d = k.value - k.prior, a = Math.abs(d);
    const text = k.unit === "£m" ? (a >= 1000 ? "£" + nf(1, 1).format(a / 1000) + "bn" : "£" + fmt(a) + "m") : fmt(a);
    return { dir: sgn(d, 1e-9), c: text, vs: k.priorPeriod ? "vs " + k.priorPeriod : "" };
  };
  const ukNato = items(natoQ)
    .filter((f: any) => str(f.country) === "United Kingdom" && toNum(f.year) !== null && toNum(f.share) !== null)
    .sort((a: any, b: any) => (toNum(b.year) as number) - (toNum(a.year) as number))[0];
  const pers = defGet("def_personnel_total"), spend = defGet("def_spend"), fw = defGet("def_fixed_wing"), ukr = defGet("def_ukraine_cost");
  const defCards: C[] = [];
  if (pers) defCards.push({ l: "Armed forces personnel", v: fmt(pers.value as number), ...defDelta(pers), s: pers.period + " · MOD" });
  if (spend) defCards.push({ l: "Defence spending", ...moneyBig(spend.value as number), ...defDelta(spend), s: spend.period + " · MOD" });
  if (fw) defCards.push({ l: "Fixed-wing aircraft in service", v: fmt(fw.value as number), suf: fw.of !== null ? " of " + fmt(fw.of) : undefined, ...defDelta(fw), s: fw.period + " · MOD" });
  if (ukr) defCards.push({ l: "Cost of Ukraine support", ...moneyBig(ukr.value as number), note: "Ukraine and counter-Russia operations", s: ukr.period + " · MOD" });
  if (ukNato)
    defCards.push({
      l: "Core defence, % of GDP", v: nf(2, 2).format(toNum(ukNato.share) as number), suf: "%", note: "NATO measure; target 3.5% by 2035",
      s: toNum(ukNato.year) + (str(ukNato.est).toLowerCase() === "yes" ? " estimate" : "") + " · NATO",
    });

  // ---------- Justice ----------
  const justRows = items(justQ).map((f) => ({ key: str(f.key), value: toNum(f.value), prev: toNum(f.prev), period: str(f.period) }));
  const justCard = (key: string, l: string, big: (v: number) => string, vs: string, src: string, pts?: boolean): C | null => {
    const k = justRows.find((r) => r.key === key && r.value !== null);
    if (!k) return null;
    const c: C = { l, v: big(k.value as number), s: k.period + " · " + src };
    if (k.prev !== null && k.prev) {
      const diff = pts ? (k.value as number) - k.prev : ((k.value as number) / k.prev - 1) * 100;
      c.dir = sgn(diff, 0.05);
      c.c = nf(1, 1).format(Math.abs(diff)) + (pts ? " pts" : "%");
      c.vs = vs;
    }
    return c;
  };
  const justCards = [
    justCard("officers", "Police officers", fmt, "on previous year", "Home Office"),
    justCard("crown_open", "Cases waiting in the Crown Court", fmt, "on previous quarter", "HMCTS"),
    justCard("prison_population", "People in prison", fmt, "on previous month", "Ministry of Justice"),
    justCard("reoffending_rate", "Adults who reoffend within a year", (v) => nf(1, 1).format(v) + "%", "on previous quarter", "Ministry of Justice", true),
  ].filter(Boolean) as C[];

  // ---------- Schools ----------
  const edRows = items(edQ).map((f) => ({ metric: str(f.metric), value: toNum(f.value), change: toNum((f as any).change), period: str(f.period), prevPeriod: str(f.prevPeriod), source: str(f.source) }));
  const edGet = (m: string) => edRows.find((r) => r.metric === m);
  const short = (s: string) => s.replace("Department for Education, ", "DfE, ");
  const reading = items(pisaQ).find((r: any) => str(r.subject).toLowerCase() === "reading");
  const pupils = edGet("ed_pupils"), absP = edGet("ed_abs_persistent"), em5 = edGet("ed_engmath5"), a8d = edGet("ed_a8_disadvantaged"), a8o = edGet("ed_a8_other");
  const gap = a8d && a8o && a8d.value !== null && a8o.value !== null && a8d.period === a8o.period ? Math.round((a8o.value - a8d.value) * 10) / 10 : null;
  const edCards: C[] = [];
  if (pupils && pupils.value !== null)
    edCards.push({ l: "Pupils in schools", v: fmt(pupils.value), ...(pupils.change !== null ? { dir: sgn(pupils.change, 1e-9), c: fmt(Math.abs(pupils.change)), vs: "vs " + pupils.prevPeriod } : {}), s: pupils.period + " · " + short(pupils.source) });
  if (absP && absP.value !== null)
    edCards.push({ l: "Persistently absent", v: nf(1, 1).format(absP.value), suf: "%", ...(absP.change !== null ? { dir: sgn(absP.change, 1e-9), c: nf(1, 1).format(Math.abs(absP.change)) + " pts", vs: "vs " + absP.prevPeriod } : {}), s: absP.period + " · " + short(absP.source) });
  if (em5 && em5.value !== null)
    edCards.push({
      l: "GCSE English and maths 5+", v: fmt(em5.value), suf: "%",
      ...(em5.change !== null ? { dir: sgn(em5.change, 1e-9), c: fmt(Math.abs(em5.change)) + (Math.abs(em5.change) === 1 ? " pt" : " pts"), vs: "vs " + em5.prevPeriod } : {}),
      s: em5.period + " · " + short(em5.source),
    });
  if (gap !== null && a8o) edCards.push({ l: "Disadvantage gap at GCSE", v: nf(1, 1).format(gap), suf: " pts", note: "Attainment 8 points behind", s: a8o.period + " · " + short(a8o.source) });
  if (reading && str(reading.rank) !== "") edCards.push({ l: "PISA reading, England", v: str(reading.rank), note: "Among all countries tested", s: str(reading.period) + " · " + short(str(reading.source)) });

  // ---------- Transport ----------
  const trRows = items(trQ).map((f) => ({ id: str(f.id), value: toNum(f.value), unit: str(f.unit), period: str(f.period), prior: toNum(f.prior), priorPeriod: str(f.priorPeriod) }));
  const trShow = (u: string, v: number) => {
    if (u === "billion vehicle km") return { v: nf(1, 1).format(v), suf: "bn km" };
    if (u === "million") return v >= 1000 ? { v: nf(2, 2).format(v / 1000), suf: "bn" } : { v: fmt(v), suf: "m" };
    if (u.charAt(0) === "%") return { v: nf(1, 1).format(v), suf: "%" };
    return { v: fmt(v), suf: "" };
  };
  const trDelta = (u: string, c: number) => {
    const a = Math.abs(c);
    if (u === "billion vehicle km") return nf(1, 1).format(a) + "bn km";
    if (u === "million") return a >= 1000 ? nf(2, 2).format(a / 1000) + "bn" : fmt(a) + "m";
    if (u.charAt(0) === "%") return nf(1, 1).format(a) + " pts";
    return fmt(a);
  };
  const trCard = (id: string, l: string, src: string): C | null => {
    const k = trRows.find((r) => r.id === id && r.value !== null);
    if (!k) return null;
    const x = trShow(k.unit, k.value as number);
    const c: C = { l, v: x.v, suf: x.suf || undefined, s: k.period + " · " + src };
    if (k.prior !== null) {
      const d = (k.value as number) - k.prior;
      c.dir = sgn(d, 1e-9);
      c.c = trDelta(k.unit, d);
      c.vs = k.priorPeriod ? "vs " + k.priorPeriod : "";
    }
    return c;
  };
  const trCards = [
    trCard("traffic_all", "Road traffic", "DfT"),
    trCard("road_deaths", "Killed on the roads", "DfT"),
    trCard("rail_journeys", "Rail journeys", "ORR"),
    trCard("rail_ppm", "Trains on time", "ORR"),
    trCard("ev_share", "Electric vehicles, share", "DfT"),
  ].filter(Boolean) as C[];

  const topics: Topic[] = [
    { id: "tax", name: "Tax", path: "/tax-page", blurb: "What the government collected in the latest financial year, and where it came from.", source: "Source: HMRC tax and National Insurance receipts. Cash amounts, not adjusted for inflation.", status: taxQ.status, cards: taxCards },
    { id: "business", name: "Business", path: "/business-page", blurb: "How many businesses there are, how many start and fail, and how much foreign investment arrives.", source: "Sources: Department for Business and Trade, the Insolvency Service and Companies House. Insolvencies are England and Wales only.", status: bizQ.status, cards: bizCards },
    { id: "civil", name: "Civil service", path: "/civil-service-headcount-page", blurb: "How many people work in the Civil Service, and how that has changed.", source: "Sources: Cabinet Office, Civil Service Statistics; ONS, Public sector employment.", status: csQ.status, cards: csCards },
    { id: "defence", name: "Defence", path: "/defence-resilience-page", blurb: "How many people serve, what the UK spends, and how it compares with NATO allies.", source: "Sources: Ministry of Defence statistics; NATO, Defence Investment of NATO Countries. NATO figures for 2025 and 2026 are estimates.", status: combine(defQ.status, natoQ.status === "error" ? "success" : natoQ.status), cards: defCards },
    { id: "justice", name: "Justice", path: "/justice-policing", blurb: "Police numbers, court backlogs, prisons and reoffending in England and Wales.", source: "Sources: Home Office, HMCTS and the Ministry of Justice. England and Wales.", status: justQ.status, cards: justCards },
    { id: "schools", name: "Schools", path: "/education-schools-page", blurb: "Pupils, absence, GCSE results and how England compares. England only.", source: "Sources: Department for Education; PISA 2025 national report for England.", status: combine(edQ.status, pisaQ.status === "error" ? "success" : pisaQ.status), cards: edCards },
    { id: "transport", name: "Transport", path: "/transport-infrastructure-page", blurb: "How much we drive, how safe the roads are, how the trains are running and the switch to electric.", source: "Sources: Department for Transport, Office of Rail and Road. Latest-year road deaths are provisional.", status: trQ.status, cards: trCards },
  ];
  const cur = topics.find((t) => t.id === sel) || topics[0];
  const cols = cur.cards.length >= 5 ? "md:grid-cols-5" : cur.cards.length === 4 ? "md:grid-cols-4" : "md:grid-cols-3";

  // Open a shared link: switch to the card's topic, then scroll to the card and highlight it briefly
  const rootRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);
  useEffect(() => {
    const id = decodeURIComponent((window.location.hash || "").slice(1));
    const m = id.match(/^topic-([a-z]+)-/);
    if (m && topics.some((t) => t.id === m[1])) setSel(m[1]);
  }, []);
  const loading = cur.status !== "success";
  useEffect(() => {
    if (loading || doneRef.current) return;
    const id = decodeURIComponent((window.location.hash || "").slice(1));
    if (!id) return;
    const t = setTimeout(() => {
      const hit = rootRef.current?.querySelector(`[data-share-id="${id}"]`) as HTMLElement | null;
      if (!hit) return;
      doneRef.current = true;
      const el = (hit.closest(".rounded-2xl") as HTMLElement | null) || hit;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.style.transition = "box-shadow .3s";
      el.style.boxShadow = "0 0 0 3px " + GREEN;
      setTimeout(() => {
        el.style.boxShadow = "";
      }, 2800);
    }, 500);
    return () => clearTimeout(t);
  }, [loading, cur.id]);

  return (
    <div ref={rootRef} className="container py-4 md:py-6">
      <section id="topics" style={{ scrollMarginTop: 80 }} className="content flex flex-col gap-3 md:gap-[18px] md:rounded-[18px] md:border md:bg-card md:p-6">
        <div>
          <h2 className="text-[21px] font-bold tracking-tight md:text-2xl">{title}</h2>
          <p className="mt-1 hidden text-sm text-muted-foreground md:block">{subtitle}</p>
        </div>

        <div role="tablist" aria-label="Topics" className="flex gap-2 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible">
          {topics.map((t) => {
            const on = t.id === cur.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setSel(t.id)}
                className={
                  "h-10 flex-none rounded-full px-4 text-sm md:px-[18px] " +
                  (on ? "border-[1.5px] border-[var(--c-ink)] bg-[var(--c-ink)] font-semibold text-white" : "border border-[var(--c-line)] bg-card font-medium text-foreground hover:border-[var(--c-ink)]")
                }
              >
                {t.name}
              </button>
            );
          })}
        </div>

        <p className="text-sm text-muted-foreground md:text-[15px] md:text-foreground/80">{cur.blurb}</p>

        {cur.status === "pending" && (
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5 md:gap-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 rounded-xl md:h-32" />
            ))}
          </div>
        )}
        {cur.status === "error" && <p className="rounded-xl border p-5 text-center text-sm text-muted-foreground">The latest figures couldn't be loaded. Please refresh the page.</p>}
        {cur.status === "success" && (
          <div className={"grid grid-cols-2 gap-2.5 md:gap-3 " + cols}>
            {cur.cards.map((k, i) => {
              const sid = "topic-" + cur.id + "-" + slug(k.l);
              return <Card key={cur.id + i} k={k} href={cur.path} sid={sid} i={i} spec={cardSpec(cur, k, sid)} />;
            })}
          </div>
        )}

        <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:justify-between md:gap-4">
          <a href={cur.path} className="inline-flex items-center gap-1 text-[15px] font-semibold text-[var(--c-ink)] no-underline hover:underline md:text-sm">
            See the full {cur.name} page
            <ArrowRight className="h-4 w-4" />
          </a>
          <p className="text-[11px] leading-snug text-muted-foreground md:max-w-[60%] md:text-right">{cur.source}</p>
        </div>
      </section>
    </div>
  );
}
