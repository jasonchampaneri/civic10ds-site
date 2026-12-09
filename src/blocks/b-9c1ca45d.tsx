import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowUp, ArrowDown, Minus, Share2, Link2, Image as ImageIcon } from "lucide-react";
import { format } from "date-fns";
import { useEffect, useRef, useState } from "react";

const select = q.select({
  order: "Order",
  metricId: "Metric ID",
  label: "Label",
  value: "Value",
  unit: "Unit",
  change: "Change",
  previous: "Previous Value",
  goodWhen: "Good When",
  period: "Period",
  source: "Source",
  fetchedAt: "Fetched At",
  status: "Status",
  link: "Link",
});

const ds = datasource.define({ headlines: "headlines", weekly: "weekly", daily: "daily", kpis: "kpis", g7: "g7" });
const kpiSelect = q.select({ metric: "Metric", value: "Current Value", notes: "Notes" });
const weeklySelect = q.select({ week: "Week ending", migrants: "Migrants arrived" });
const dailySelect = q.select({ date: "Date", migrants: "Migrants arrived" });

function toUtcDate(v: unknown): Date | null {
  if (!v) return null;
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
  // yyyy-mm-dd is a calendar date: the same day for every visitor, whatever their time zone
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  const d = new Date(s);
  if (isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

// The 8 figures shown first, in this order. Everything else follows in sheet order behind "Show all".
const PRIORITY = ["bank_rate", "cpi", "gdp_qoq", "unemployment", "debt_bn", "nhs_waiting", "small_boats_ytd", "budget_date"];

// What each change is measured against (default: previous release)
const COMPARE_LABELS: Record<string, string> = {
  bank_rate: "vs previous rate",
  small_boats_ytd: "vs same point last year",
  nhs_waiting: "vs last month",
  nhs_18wk: "vs last month",
  ae_4hr: "vs last month",
  cancer_62: "vs last month",
  ambulance_cat2: "vs last month",
  delayed_discharge: "vs last month",
  social_care_lt: "vs previous year",
};

const nf = (min: number, max: number) =>
  new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, ""));
  return isNaN(n) ? null : n;
}

type Row = {
  id: string;
  order: number;
  metricId: string;
  label: string;
  value: unknown;
  unit: string;
  change: number | null;
  previous: number | null;
  goodWhen: string;
  period: string;
  source: string;
  fetchedAt: string;
  status: string;
  link: string;
  extra?: string;
};

function formatValue(r: Row): { prefix: string; text: string; suffix: string } {
  if (r.unit === "date") {
    const parts = r.period.trim().split(/\s+/);
    if (parts.length === 3) return { prefix: "", text: parts[0] + " " + parts[1], suffix: " " + parts[2] };
    return { prefix: "", text: r.period || String(r.value ?? "—"), suffix: "" };
  }
  const n = toNum(r.value);
  if (n === null) return { prefix: "", text: "—", suffix: "" };
  switch (r.unit) {
    case "percent":
      return { prefix: "", text: nf(1, 2).format(n), suffix: "%" };
    case "pence":
      return { prefix: "", text: nf(1, 1).format(n), suffix: "p" };
    case "minutes":
      return { prefix: "", text: nf(1, 1).format(n), suffix: " min" };
    case "gbp_bn":
      return { prefix: "£", text: nf(0, 1).format(n), suffix: "bn" };
    case "count":
      return n >= 1000000
        ? { prefix: "", text: nf(2, 2).format(n / 1000000), suffix: "m" }
        : { prefix: "", text: nf(0, 0).format(n), suffix: "" };
    default:
      return { prefix: "", text: nf(0, 2).format(n), suffix: "" };
  }
}

function formatChange(r: Row): { dir: -1 | 0 | 1; text: string } | null {
  if (r.change === null) return null;
  const abs = Math.abs(r.change);
  if (abs < 0.005) return { dir: 0, text: "No change" };
  const dir: 1 | -1 = r.change > 0 ? 1 : -1;
  let text: string;
  if (r.unit === "percent") text = nf(0, 2).format(abs) + " pts";
  else if (r.unit === "pence") text = nf(0, 1).format(abs) + "p";
  else if (r.unit === "minutes") text = nf(0, 1).format(abs) + " min";
  else if (r.unit === "gbp_bn") text = "£" + nf(0, 1).format(abs) + "bn";
  else text = nf(0, 2).format(abs);
  return { dir, text };
}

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
const SHARE_TOPIC = "UK at a glance";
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

// Share headline for a tile: a plain sentence built from the tile's own value and change
const SINCE: Record<string, string> = { "vs previous rate": "at the last decision", "vs last month": "on last month", "vs previous year": "on the previous year" };
function tileHeadline(r: Row, fig: string, c: { dir: -1 | 0 | 1; text: string } | null, yr: string): string | undefined {
  const n = toNum(r.value);
  if (r.unit !== "date" && n === null) return undefined;
  const per = r.period.replace(/\s*\([^)]*\)/g, "").trim();
  const H: Record<string, () => string | undefined> = {
    budget_date: () => (r.period ? `The next Bank Rate decision is on ${r.period}` : undefined),
    cpi: () => `CPI inflation is ${fig}`,
    bank_rate: () => `Bank Rate is ${fig}`,
    gilt_10y: () => `The 10-year gilt yield is ${fig}`,
    diesel: () => `Diesel costs ${fig} a litre on average`,
    petrol: () => `Petrol costs ${fig} a litre on average`,
    gdp_qoq: () => (n !== null && per ? (n < 0 ? `GDP fell ${nf(1, 2).format(Math.abs(n))}% in ${per}` : `GDP grew ${fig} in ${per}`) : undefined),
    unemployment: () => `The unemployment rate is ${fig}`,
    debt_bn: () => `Public sector net debt is ${fig}`,
    debt_gdp: () => `Public debt is ${fig} of GDP`,
    nhs_waiting: () => `The NHS waiting list stands at ${fig}`,
    small_boats_ytd: () => `${fig} people have crossed the Channel in small boats so far in ${yr || "the year"}`,
    uk_aid: () => (per ? `UK foreign aid was ${fig} in ${per}` : undefined),
    gmpp_red: () => `${fig} government projects are rated red`,
    nhs_18wk: () => `${fig} of NHS patients are treated within 18 weeks`,
    ae_4hr: () => `${fig} of A&E patients are seen within 4 hours`,
    cancer_62: () => `${fig} of cancer patients start treatment within 62 days`,
    ambulance_cat2: () => `Ambulances take ${fig} on average to reach heart attacks and strokes`,
    delayed_discharge: () => `${fig} patients a day are fit to leave hospital but still in`,
    social_care_lt: () => `${fig} adults receive long-term social care`,
  };
  const f = H[r.metricId];
  let h = f ? f() : undefined;
  if (!h) return undefined;
  const since = SINCE[COMPARE_LABELS[r.metricId] ?? ""];
  if (c && c.dir !== 0 && since && r.metricId !== "small_boats_ytd") {
    const longer = `${h}, ${c.dir > 0 ? "up" : "down"} ${c.text.replace(/ pts$/, " points")} ${since}`;
    if (longer.length <= 90) h = longer;
  }
  return h;
}

function updatedLabel(raw: string): string | null {
  if (!raw) return null;
  const uk = String(raw).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (uk) return format(new Date(Number(uk[3]), Number(uk[2]) - 1, Number(uk[1])), "d MMM yyyy");
  const iso = String(raw).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return format(new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])), "d MMM yyyy");
  const d = new Date(raw);
  if (isNaN(d.getTime())) return null;
  return format(d, "d MMM yyyy");
}

function Tile({ r, i }: { r: Row; i: number }) {
  const v = formatValue(r);
  const c = formatChange(r);
  const updated = updatedLabel(r.fetchedAt);
  const stale = r.status.trim().toLowerCase() === "stale";
  const spec = (): ShareSpec => {
    const fig = v.prefix + v.text + v.suffix;
    const compare = COMPARE_LABELS[r.metricId] ?? "vs previous";
    const yr = (r.period.match(/\d{4}/) || [""])[0];
    const isBoats = r.metricId === "small_boats_ytd";
    // small boats: % change on the same point last year (the sheet's previous value)
    const boatsPct = isBoats && r.change !== null && r.previous ? (r.change / r.previous) * 100 : null;
    const pillText = isBoats
      ? boatsPct === null ? undefined : Math.round(boatsPct) === 0 ? "Level with same point last year" : (boatsPct < 0 ? "▼ " : "▲ ") + nf(0, 0).format(Math.abs(boatsPct)) + "% vs same point in " + (yr ? Number(yr) - 1 : "last year")
      : c ? (c.dir === 0 ? "No change " + compare : (c.dir > 0 ? "▲ " : "▼ ") + c.text.replace(/ pts$/, " points") + " " + compare) : undefined;
    const headline = tileHeadline(r, fig, c, yr);
    return {
      id: r.metricId,
      title: r.label,
      headline,
      topic: isBoats ? "Small boats" : /^(nhs_|ae_|cancer_|ambulance_|delayed_)/.test(r.metricId) ? "NHS" : r.metricId === "social_care_lt" ? "Social care" : undefined,
      date: r.unit === "date" ? undefined : r.period ? r.period.replace(/^(\d{4}) ([A-Za-z]{3})$/, (_m: string, y: string, mo: string) => mo.charAt(0).toUpperCase() + mo.slice(1).toLowerCase() + " " + y) : undefined,
      subtitle: headline ? undefined : r.unit === "date" ? undefined : r.period || undefined,
      figure: fig,
      change: pillText,
      figureNote: pillText ? undefined : c ? (c.dir === 0 ? "No change" : (c.dir > 0 ? "Up " : "Down ") + c.text + " " + compare) : undefined,
      foot: (r.source ? "Source: " + r.source : "civic10ds.co.uk") + (updated ? " · Updated " + updated + (stale ? ", update pending" : "") : ""),
    };
  };

  const inner = (
    <div className="flex h-full flex-col gap-[3px] rounded-xl border border-t-[3px] border-t-[var(--c-ink)] bg-card px-3 py-[11px] text-card-foreground transition-shadow hover:shadow-md md:gap-1 md:rounded-[14px] md:px-4 md:py-3.5">
      <p className="min-h-[28px] pr-7 text-[11px] font-semibold normal-case leading-tight tracking-normal md:uppercase text-muted-foreground md:min-h-0 md:text-[11px] md:tracking-[0.06em]">
        {r.label}
      </p>
      <p className="whitespace-nowrap text-[22px] font-bold leading-tight tracking-tight tabular-nums md:text-[28px]">
        {v.prefix}
        {v.text}
        {v.suffix ? <span className="text-[15px] font-semibold text-muted-foreground md:text-lg">{v.suffix}</span> : null}
      </p>
      {c ? (
        <p className="flex items-center gap-1 text-[11px] text-muted-foreground md:text-xs">
          {c.dir > 0 ? <ArrowUp className="h-3 w-3 shrink-0" /> : c.dir < 0 ? <ArrowDown className="h-3 w-3 shrink-0" /> : <Minus className="h-3 w-3 shrink-0" />}
          <span className="min-w-0">
            <span className="font-medium text-foreground/80">{c.text}</span>
            {c.dir !== 0 ? " " + (COMPARE_LABELS[r.metricId] ?? "vs previous") : ""}
          </span>
        </p>
      ) : (
        <p className="text-[11px] text-muted-foreground md:text-xs">&nbsp;</p>
      )}
      {r.extra ? <p className="text-[11px] font-medium text-foreground/80 md:text-xs">{r.extra}</p> : null}
      <p className="mt-auto hidden pt-1.5 text-[11px] text-muted-foreground md:block">
        {r.period}
        {r.period && r.source ? " · " : ""}
        {r.source}
        {updated ? <span className="block">Updated {updated}</span> : null}
      </p>
      {stale ? (
        <p className="mt-1 inline-block self-start rounded-full bg-[var(--c-raised)] px-2 py-0.5 text-[10px] font-medium text-[var(--c-ink)]">Update pending</p>
      ) : null}
    </div>
  );

  const body = r.link ? (
    <a href={r.link} className="block h-full no-underline">
      {inner}
    </a>
  ) : (
    inner
  );
  return (
    <div data-share-id={r.metricId} className="relative h-full rounded-xl md:rounded-[14px]">
      {body}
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

/* ---------- G7 growth card (tab G7_Summary, OECD quarterly GDP) ---------- */
const G7_SHORT: Record<string, string> = { GBR: "UK", USA: "US", CAN: "Canada", FRA: "France", DEU: "Germany", ITA: "Italy", JPN: "Japan" };
const g7ord = (n: number) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const g7pct = (v: number) => (v < 0 ? "−" : "") + nf(1, 1).format(Math.abs(v)) + "%";
function g7json(s: string): any[] { try { const v = JSON.parse(s || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } }

function G7Card({ g }: { g: Record<string, string> }) {
  const ranking = g7json(g["Ranking"]).map((r: any) => ({ code: String(r[0]), q: Number(r[2]) })).filter((r) => !isNaN(r.q)).sort((a, b) => b.q - a.q);
  const uk = ranking.find((r) => r.code === "GBR");
  if (!ranking.length || !uk) return null;
  const pos = 1 + ranking.filter((r) => Math.round(r.q * 100) > Math.round(uk.q * 100)).length;
  const joint = ranking.filter((r) => Math.round(r.q * 100) === Math.round(uk.q * 100)).length > 1;
  const max = Math.max(1e-9, ...ranking.map((r) => Math.abs(r.q)));
  const hist = g7json(g["UK Rank History"]);
  const fastestN = Number(g["UK Fastest in Last 8 Quarters"] || 0);
  const imf = g7json(g["IMF Ranking"]).map((r: any) => ({ code: String(r[0]), v: Number(r[2]) })).filter((r) => !isNaN(r.v));
  const imfUk = imf.find((r) => r.code === "GBR");
  const imfRank = imfUk ? 1 + imf.filter((r) => Math.round(r.v * 10) > Math.round(imfUk.v * 10)).length : Number(g["IMF UK Rank"] || 0);
  const imfJoint = imfUk ? imf.filter((r) => Math.round(r.v * 10) === Math.round(imfUk.v * 10)).length > 1 : false;
  const label = g["Latest Quarter Label"] || "";
  const spec = (): ShareSpec => ({ id: "g7-growth", title: "G7 economic growth, " + label, topic: "UK vs the world", date: label,
    headline: "The UK economy grew " + g7pct(uk.q) + " in " + label + ", the " + (joint ? "joint " : "") + g7ord(pos) + " fastest in the G7",
    subtitle: "Growth on the previous three months, real GDP, seasonally adjusted. The UK is in gold.",
    bars: ranking.map((r) => ({ label: G7_SHORT[r.code] || r.code, value: r.q, text: g7pct(r.q), hi: r.code === "GBR", color: r.code === "GBR" ? BRASS : "var(--c-comp)" })),
    foot: "Source: OECD Quarterly National Accounts · " + label });
  return (
    <div className="relative">
    <div className="absolute right-2 top-2 z-10" onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}><ShareMenu small align="right" spec={spec} /></div>
    <a href="/uk-vs-the-world" data-share-id="g7-growth" className="block rounded-xl border border-t-[3px] border-t-[var(--c-ink)] bg-card px-4 py-4 text-card-foreground no-underline transition-shadow hover:shadow-md md:rounded-[14px] md:px-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-8">
        <div className="min-w-0 md:max-w-[46%]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">UK in the G7 · {label}</p>
          <p className="mt-1.5 text-[19px] font-bold leading-snug tracking-tight md:text-[22px]">The UK economy grew {g7pct(uk.q)}, the {joint ? "joint " : ""}{g7ord(pos)} fastest of the seven</p>
          <p className="mt-1.5 text-xs text-muted-foreground md:text-[13px]">
            {g["Fastest Country"] ? g["Fastest Country"] + " grew fastest (" + g7pct(Number(g["Fastest Growth"])) + "). " : ""}
            {hist.length ? "The UK was fastest in " + fastestN + " of the last " + hist.length + " quarters. " : ""}
            {imfRank ? "The IMF forecasts the UK " + (imfJoint ? "joint " : "") + g7ord(imfRank) + " for " + (g["IMF Year"] || "this year") + "." : ""}
          </p>
          <p className="mt-2.5 text-sm font-semibold text-[var(--c-ink)]">See how the G7 compares →</p>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex h-24 items-end gap-1.5 md:h-28 md:gap-2" role="img" aria-label={"Growth on the previous quarter, " + label + ": " + ranking.map((r) => G7_SHORT[r.code] + " " + g7pct(r.q)).join(", ")}>
            {ranking.map((r) => (
              <div key={r.code} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                <span className={"text-[10px] tabular-nums md:text-[11px] " + (r.code === "GBR" ? "font-bold text-foreground" : "text-muted-foreground")}>{g7pct(r.q)}</span>
                <div className="w-full rounded-t-[3px]" style={{ height: Math.max(2, (Math.abs(r.q) / max) * 64) + "px", backgroundColor: r.code === "GBR" ? BRASS : "var(--c-comp)" }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-1.5 border-t pt-1 md:gap-2">
            {ranking.map((r) => <span key={r.code} className={"min-w-0 flex-1 truncate text-center text-[9px] tracking-tight sm:text-[10px] md:text-[11px] md:tracking-normal " + (r.code === "GBR" ? "font-bold text-foreground" : "text-muted-foreground")}>{G7_SHORT[r.code] || r.code}</span>)}
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">Growth on the previous quarter, real GDP. Source: OECD{g["Last Checked"] ? " · Checked " + g["Last Checked"] : ""}</p>
        </div>
      </div>
    </a>
    </div>
  );
}

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "The UK at a Glance" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Section subtitle",
    initialValue: "Headline figures from official sources, updated automatically.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Sources: HM Treasury, Office for National Statistics, Bank of England, DESNZ, NHS England, Department of Health and Social Care, Home Office, FCDO, NISTA. Each card shows the period it covers and when it was last updated.",
  });

  const [all, setAll] = useState(false);

  const weeklyQ = useRecords({ from: ds.weekly, select: weeklySelect, count: 3, orderBy: q.desc("week") });
  const dailyQ = useRecords({ from: ds.daily, select: dailySelect, count: 7, orderBy: q.desc("date") });
  const kpiQ = useRecords({ from: ds.kpis, select: kpiSelect, count: 10 });
  const g7Q = useRecords({ from: ds.g7, select: q.select({ key: "Key", value: "Value" }), count: 100 });
  const g7: Record<string, string> = {};
  (g7Q.data?.pages.flatMap((p: any) => p.items) ?? []).forEach((i: any) => { g7[String(i.fields?.key ?? "").trim()] = String(i.fields?.value ?? "").trim(); });

  const { data, status } = useRecords({
    from: ds.headlines,
    select,
    count: 50,
    orderBy: q.asc("order"),
  });

  const rows: Row[] = (data?.pages.flatMap((p) => p.items) ?? [])
    .map((item: any) => {
      const f = item.fields as any;
      return {
        id: String(item.id),
        order: toNum(f.order) ?? 999,
        metricId: String(f.metricId ?? "").trim(),
        label: String(f.label ?? "").trim(),
        value: f.value,
        unit: String(f.unit ?? "").trim().toLowerCase(),
        change: toNum(f.change),
        previous: toNum(f.previous),
        goodWhen: String(f.goodWhen ?? ""),
        period: String(f.period ?? "").trim(),
        source: String(f.source ?? "").trim(),
        fetchedAt: f.fetchedAt ? String(f.fetchedAt) : "",
        status: String(f.status ?? ""),
        link: String(f.link ?? "").trim(),
      } as Row;
    })
    .filter((r) => r.metricId && r.label)
    .sort((a, b) => a.order - b.order);

  // Small boats: same rule as the small boats page. Weekly year-to-date, plus daily figures published
  // since the latest full week when the daily list covers every day after it.
  const weekRows = (weeklyQ.data?.pages.flatMap((p: any) => p.items) ?? [])
    .map((i: any) => ({ d: toUtcDate(i.fields?.week), n: toNum(i.fields?.migrants) ?? 0 }))
    .filter((w: any) => !!w.d)
    .sort((a: any, b: any) => a.d.getTime() - b.d.getTime()) as { d: Date; n: number }[];
  const latestWeek = weekRows.length ? weekRows[weekRows.length - 1].d : undefined;
  const days = (dailyQ.data?.pages.flatMap((p: any) => p.items) ?? [])
    .map((i: any) => ({ d: toUtcDate(i.fields?.date), n: toNum(i.fields?.migrants) }))
    .filter((x: any) => x.d && x.n !== null)
    .sort((a: any, b: any) => a.d.getTime() - b.d.getTime()) as { d: Date; n: number }[];
  const boats = rows.find((r) => r.metricId === "small_boats_ytd");
  if (boats && latestWeek) {
    // anchor on the earliest week ending the daily list reaches back to (replaces a part-week row with daily figures)
    const anchorRow = days.length ? weekRows.find((w) => w.d.getTime() >= days[0].d.getTime() - 86400000) : undefined;
    const anchor = anchorRow ? anchorRow.d : latestWeek;
    const covered = days.length > 0 && days[0].d.getTime() <= anchor.getTime() + 86400000;
    const later = covered ? weekRows.filter((w) => w.d.getTime() > anchor.getTime() && w.d.getUTCFullYear() === latestWeek.getUTCFullYear()).reduce((s, w) => s + w.n, 0) : 0;
    // A part-week row (not ending on a Sunday) is dated the day it was published and covers up to the day before
    const anchorEnd = anchor.getTime() - (anchor.getUTCDay() === 0 ? 0 : 86400000);
    const since = covered ? days.filter((x) => x.d.getTime() > anchorEnd && x.d.getUTCFullYear() === latestWeek.getUTCFullYear()) : [];
    const base = toNum(boats.value);
    if (base !== null) boats.value = base - later + since.reduce((s, x) => s + x.n, 0);
    let to = since.length ? since[since.length - 1].d : latestWeek;
    // Daily list no longer reaches the latest weekly row: use the sheet's year-to-date (Small_boats_kpis C3),
    // which bridges the gap with the Home Office time series; its Notes give the date it runs to.
    const ytdRow = (kpiQ.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any).find((f: any) => String(f.metric ?? "").trim().toLowerCase().startsWith("year-to-date"));
    const kpiYtd = ytdRow ? toNum(ytdRow.value) : null;
    const kpiToM = ytdRow ? String(ytdRow.notes ?? "").match(/(\d{4})-(\d{2})-(\d{2})/) : null;
    const kpiTo = kpiToM ? new Date(Date.UTC(+kpiToM[1], +kpiToM[2] - 1, +kpiToM[3])) : null;
    const cur = toNum(boats.value);
    if (!covered && kpiYtd !== null && kpiTo && cur !== null && kpiYtd >= cur && kpiTo.getTime() > to.getTime()) {
      boats.value = kpiYtd;
      to = kpiTo;
    }
    boats.period = "Up to " + format(new Date(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()), "d MMM yyyy");
  }
  // Rolling 12-month total (Small_boats_kpis "Past 12 months"), the figure analysts quote
  const past12Row = (kpiQ.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any).find((f: any) => String(f.metric ?? "").trim().toLowerCase() === "past 12 months");
  const past12 = past12Row ? toNum(past12Row.value) : null;
  if (boats && past12 !== null && past12 > 0) boats.extra = nf(0, 0).format(past12) + " in the past 12 months";

  const first = PRIORITY.map((id) => rows.find((r) => r.metricId === id)).filter(Boolean) as Row[];
  const rest = rows.filter((r) => !PRIORITY.includes(r.metricId));
  const ordered = [...first, ...rest];
  const shown = all ? ordered : ordered.slice(0, 8);
  const toggleLabel = all ? "Show fewer" : "Show all " + ordered.length + " figures";
  const canToggle = ordered.length > 8;

  // Open a shared link: scroll to the card and highlight it briefly
  const loading = status !== "success";
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (loading) return;
    const id = decodeURIComponent((window.location.hash || "").slice(1));
    if (!id) return;
    if (!all && ordered.findIndex((r) => r.metricId === id) >= 8) setAll(true);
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
      <section id="glance" style={{ scrollMarginTop: 80 }} className="content flex flex-col gap-3 md:gap-4">
        <a
          href="/daily-number"
          className="group mb-2 flex items-center justify-between gap-4 rounded-2xl px-4 py-3.5 text-white shadow-sm transition-opacity hover:opacity-95 md:px-6 md:py-4"
          style={{ backgroundColor: GREEN }}
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-sm font-extrabold" style={{ color: GREEN }}>
              10
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] font-semibold uppercase tracking-wider opacity-80">The Daily Question</span>
              <span className="block font-bold leading-snug md:text-lg">How well do you know the UK? Today's question is ready.</span>
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-sm font-bold" style={{ color: GREEN }}>
            Answer →
          </span>
        </a>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-[21px] font-bold tracking-tight md:text-2xl">{title}</h2>
            <p className="mt-1 hidden text-sm text-muted-foreground md:block">{subtitle}</p>
          </div>
          {canToggle && status === "success" && (
            <button
              type="button"
              onClick={() => setAll(!all)}
              className="hidden h-10 items-center rounded-full border-[1.5px] border-[var(--c-ink)] bg-card px-4 text-sm font-semibold text-[var(--c-ink)] hover:bg-[var(--c-ink)] hover:text-white md:inline-flex"
            >
              {toggleLabel}
            </button>
          )}
        </div>

        {status === "pending" && (
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <Skeleton key={i} className="h-24 rounded-xl md:h-32" />
            ))}
          </div>
        )}

        {status === "error" && (
          <p className="rounded-xl border p-6 text-center text-muted-foreground">The latest figures couldn't be loaded. Please refresh the page.</p>
        )}

        {status === "success" && (
          <>
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3">
              {shown.map((r, i) => (
                <Tile key={r.id} r={r} i={i} />
              ))}
            </div>
            {canToggle && (
              <button
                type="button"
                onClick={() => setAll(!all)}
                className="h-11 rounded-xl border-[1.5px] border-[var(--c-ink)] bg-card text-[15px] font-semibold text-[var(--c-ink)] md:hidden"
              >
                {toggleLabel}
              </button>
            )}
            {g7["Ranking"] ? <G7Card g={g7} /> : null}
            <p className="text-[11px] leading-snug text-muted-foreground">{footnote}</p>
          </>
        )}
      </section>
    </div>
  );
}
