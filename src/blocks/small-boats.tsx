import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowDown, ArrowRight, ArrowUp, ChevronDown, Minus, Share2, Link2, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Fragment, useEffect, useRef, useState } from "react";

const ds = datasource.define({
  weekly: "weekly",
  daily: "daily",
  headlines: "headlines",
  kpis: "kpis",
  hotels: "hotels",
  yearly: "yearly",
});

const weeklySelect = q.select({ week: "Week ending", migrants: "Migrants arrived", boats: "Boats arrived", prevented: "Migrants prevented" });
const dailySelect = q.select({ date: "Date", migrants: "Migrants arrived", boats: "Boats arrived" });
const headlineSelect = q.select({
  metricId: "Metric ID",
  value: "Value",
  previous: "Previous Value",
  change: "Change",
  period: "Period",
  source: "Source",
});
const kpiSelect = q.select({ metric: "Metric", value: "Current Value", notes: "Notes" });
const hotelSelect = q.select({
  year: "Financial Year",
  spend: "Hotel Spend (£bn)",
  perDay: "Average Per Day (£m)",
  source: "Source",
});

const yearlySelect = q.select({ year: "Year", total: "Yearly Total" });

const nf = (min: number, max: number) =>
  new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}

function toDate(v: unknown): Date | null {
  if (!v) return null;
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
  // yyyy-mm-dd (with or without a time after it) is a calendar date: read it as that day everywhere,
  // not shifted by the visitor's time zone (outside the UK it was showing Saturday as Friday).
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  const d = new Date(s);
  if (isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

function dayOfYear(d: Date): number {
  return Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000);
}

const fmtDate = (d: Date) => format(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), "d MMM yyyy");
const fmtShort = (d: Date) => format(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), "EEE d MMM");
/** A UTC-midnight timestamp as a local date with the same day, for date-fns format. */
const utcDay = (t: number) => { const d = new Date(t); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };

type Week = { d: Date; n: number; boats: number | null; prevented?: number | null };
type Day = { d: Date; n: number; boats: number | null };

const GREEN = "var(--c-ink)";
const BRASS = "var(--c-s3)"; // mint, the second colour (was mustard)
const topBar = (c: string) => ({ borderTop: "4px solid " + c });

// ---------- The Civic 10DS card look (as on the Immigration page) ----------
const MINT = "var(--c-s3)";
const CREAM = "var(--c-card)";
const LEAD_CSS = ".c10-lead{background:var(--c-ink) !important;border-color:var(--c-ink) !important;color:var(--c-card)}.c10-lead .text-muted-foreground{color:var(--c-raised) !important}.c10-lead .text-foreground{color:var(--c-card) !important}.c10-lead button{color:var(--c-raised)}.c10-lead .bg-card.shadow-lg{color:var(--c-ink)}.c10-lead .bg-card.shadow-lg button{color:var(--c-ink) !important}.c10-lead .bg-card.shadow-lg [style*='color']{color:var(--c-ink) !important}.c10-lead .bg-card.shadow-lg [class*='bg-muted']{background:transparent !important}.c10-lead .bg-card.shadow-lg button:hover{background:var(--c-raised) !important}";
function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: GREEN }}>
      <span className="inline-block h-[3px] w-5 rounded" style={{ background: MINT }} />
      {children}
    </div>
  );
}
/** Green footer on every card: the 10 mark, the name, and where the figures come from. pad matches the card's own padding. */
function BrandStrip({ source, pad = "p5", dark }: { source?: string; pad?: "p4" | "p5" | "none"; dark?: boolean }) {
  const m = pad === "p4" ? "-mx-4 -mb-4 px-4 md:-mx-5 md:-mb-5 md:px-5" : pad === "p5" ? "-mx-5 -mb-5 px-5 md:-mx-6 md:-mb-6 md:px-6" : "px-5 md:px-6";
  return (
    <div className="mt-auto pt-5">
      <div className={"flex items-center gap-2 rounded-b-[22px] py-2.5 " + m} style={{ background: dark ? "var(--c-ink)" : GREEN }}>
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-white text-[10px] font-extrabold" style={{ color: GREEN }}>10</span>
        {pad === "p4" ? null : <span className="whitespace-nowrap text-[12px] font-bold text-white">Civic 10 Downing Street</span>}
        {source ? <span className={(pad === "p4" ? "" : "ml-auto text-right ") + "min-w-0 truncate text-[11px]"} style={{ color: "var(--c-comp)" }}>{source}</span> : null}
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
const SHARE_TOPIC = "Small boats";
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
        aria-haspopup="true"
        aria-expanded={open}
        data-expanded={open}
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

function CardHead({ title, share }: { title: string; short?: boolean; share?: () => ShareSpec }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      {share ? <ShareMenu spec={share} /> : null}
    </div>
  );
}
function ExpandInfo({ q: question, children, plain }: { q: string; children: React.ReactNode; plain?: boolean }) {
  const [open, setOpen] = useState(false);
  if (plain) return <NoteItem q={question}>{children}</NoteItem>;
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

function Card({ label, children, foot, accent, share, shareId, lead }: { label: string; children: React.ReactNode; foot?: string; accent?: string; share?: () => ShareSpec; shareId?: string; lead?: boolean }) {
  return (
    <div data-share-id={shareId} className={"flex h-full flex-col rounded-[22px] border bg-card p-4 shadow-sm md:p-5" + (lead ? " c10-lead" : "")} style={accent && !lead ? topBar(accent) : undefined}>
      <div>
        <CardHead title={label} short share={share} />
        {children}
      </div>
      <BrandStrip source={foot} pad="p4" dark={lead} />
    </div>
  );
}

function LineChart({ thisYear, lastYear, yearNow, compareYear, compareTotal }: { thisYear: { x: number; y: number }[]; lastYear: { x: number; y: number }[]; yearNow: number; compareYear: number; compareTotal?: number | null }) {
  const W = 800;
  const H = 300;
  const L = 52;
  const R = 16;
  const T = 16;
  const B = 30;
  const maxRaw = Math.max(1, ...thisYear.map((p) => p.y), ...lastYear.map((p) => p.y));
  const step = maxRaw > 30000 ? 10000 : 5000;
  const maxY = Math.ceil(maxRaw / step) * step;
  const sx = (x: number) => L + (x / 366) * (W - L - R);
  const sy = (y: number) => T + (1 - y / maxY) * (H - T - B);
  const path = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => (i === 0 ? "M" : "L") + sx(p.x).toFixed(1) + " " + sy(p.y).toFixed(1)).join(" ");
  const ticks: number[] = [];
  for (let v = 0; v <= maxY; v += step) ticks.push(v);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthStart = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const endNow = thisYear[thisYear.length - 1];
  const endPrev = lastYear[lastYear.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Cumulative small boat arrivals this year compared with an earlier year">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke="currentColor" className="text-border" strokeWidth={1} />
          <text x={L - 8} y={sy(v) + 4} textAnchor="end" className="fill-muted-foreground" fontSize={11}>
            {nf(0, 0).format(v)}
          </text>
        </g>
      ))}
      {months.map((m, i) => (
        <text key={m} x={sx(monthStart[i] + 15)} y={H - 8} textAnchor="middle" className="fill-muted-foreground" fontSize={11}>
          {m}
        </text>
      ))}
      <path d={path(lastYear)} fill="none" stroke="currentColor" className="text-muted-foreground" strokeWidth={2.5} strokeDasharray="6 5" strokeLinejoin="round" />
      <path d={path(thisYear)} fill="none" stroke="var(--c-ink)" strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
      {endPrev ? (
        <text x={sx(endPrev.x) - 4} y={sy(endPrev.y) - 8} textAnchor="end" className="fill-muted-foreground" fontSize={12} fontWeight={600}>
          {compareYear}: {nf(0, 0).format(compareTotal ?? endPrev.y)}
        </text>
      ) : null}
      {endNow ? (
        <>
          <circle cx={sx(endNow.x)} cy={sy(endNow.y)} r={5} fill={MINT} />
          <text x={sx(endNow.x) - 8} y={sy(endNow.y) - 10} textAnchor="end" className="fill-foreground" fontSize={12} fontWeight={700}>
            {yearNow}: {nf(0, 0).format(endNow.y)}
          </text>
        </>
      ) : null}
    </svg>
  );
}

type RollPt = { t: number; y: number };
function RollingChart({ pts, peak }: { pts: RollPt[]; peak: RollPt | null }) {
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [W, setW] = useState(800);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const set = () => setW(Math.max(300, Math.min(800, Math.round(el.clientWidth || 800))));
    set();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(set) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  if (pts.length < 2) return <div ref={wrapRef} />;
  const narrow = W < 520;
  const H = narrow ? 260 : 300;
  const L = narrow ? 46 : 56;
  const R = 20;
  const T = 26;
  const B = 30;
  const t0 = pts[0].t;
  const t1 = pts[pts.length - 1].t;
  const maxRaw = Math.max(1, ...pts.map((p) => p.y));
  const step = maxRaw > 30000 ? 10000 : 5000;
  const maxY = Math.ceil(maxRaw / step) * step;
  const sx = (t: number) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R);
  const sy = (y: number) => T + (1 - y / maxY) * (H - T - B);
  const d = pts.map((p, i) => (i === 0 ? "M" : "L") + sx(p.t).toFixed(1) + " " + sy(p.y).toFixed(1)).join(" ");
  const area = d + ` L${sx(t1).toFixed(1)} ${sy(0)} L${sx(t0).toFixed(1)} ${sy(0)} Z`;
  const ticks: number[] = [];
  for (let v = 0; v <= maxY; v += step) ticks.push(v);
  const y0 = new Date(t0).getUTCFullYear() + 1;
  const y1 = new Date(t1).getUTCFullYear();
  const yearTicks: number[] = [];
  for (let y = y0; y <= y1; y++) if (!narrow || (y1 - y) % 2 === 0) yearTicks.push(y);
  const end = pts[pts.length - 1];
  const hp = hover !== null ? pts[hover] : null;
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const el = svgRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const t = t0 + ((x - L) / (W - L - R)) * (t1 - t0);
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i].t - t) < Math.abs(pts[best].t - t)) best = i;
    setHover(best);
  };
  return (
    <div ref={wrapRef} className="w-full">
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full touch-pan-y select-none" role="img" aria-label="People crossing in small boats in the previous 12 months, week by week since 2019" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke="currentColor" className="text-border" strokeWidth={1} />
          <text x={L - 8} y={sy(v) + 4} textAnchor="end" className="fill-muted-foreground" fontSize={11}>
            {narrow && v >= 1000 ? nf(0, 0).format(v / 1000) + "k" : nf(0, 0).format(v)}
          </text>
        </g>
      ))}
      {yearTicks.map((y) => {
        const x = sx(Date.UTC(y, 0, 1));
        return (
          <g key={y}>
            <line x1={x} x2={x} y1={sy(0)} y2={sy(0) + 5} stroke="currentColor" className="text-muted-foreground" strokeWidth={1} />
            <text x={x} y={H - 8} textAnchor="middle" className="fill-muted-foreground" fontSize={11}>
              {y}
            </text>
          </g>
        );
      })}
      <path d={area} fill="var(--c-ink)" opacity={0.08} />
      <path d={d} fill="none" stroke="var(--c-ink)" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      {peak && !hp ? (
        <>
          <circle cx={sx(peak.t)} cy={sy(peak.y)} r={4} fill="var(--c-muted)" />
          <text x={Math.max(sx(peak.t), L + 80)} y={sy(peak.y) - 10} textAnchor="middle" className="fill-muted-foreground" fontSize={12} fontWeight={600}>
            Peak: {nf(0, 0).format(peak.y)} ({format(utcDay(peak.t), "MMM yyyy")})
          </text>
        </>
      ) : null}
      {!hp ? (
        <>
          <circle cx={sx(end.t)} cy={sy(end.y)} r={5} fill={MINT} />
          <text x={sx(end.t) - 10} y={sy(end.y) + 22} textAnchor="end" className="fill-foreground" fontSize={12} fontWeight={700} stroke="var(--c-card)" strokeWidth={4} paintOrder="stroke" strokeLinejoin="round">
            Now: {nf(0, 0).format(end.y)}
          </text>
        </>
      ) : null}
      {hp ? (
        <g>
          <line x1={sx(hp.t)} x2={sx(hp.t)} y1={T} y2={sy(0)} stroke="currentColor" className="text-muted-foreground" strokeWidth={1} strokeDasharray="3 4" />
          <circle cx={sx(hp.t)} cy={sy(hp.y)} r={5} fill="var(--c-ink)" stroke="var(--c-card)" strokeWidth={2} />
          <text x={Math.min(Math.max(sx(hp.t), L + 120), W - R - 120)} y={14} textAnchor="middle" className="fill-foreground" fontSize={12} fontWeight={700}>
            {nf(0, 0).format(hp.y)} in the 12 months to {fmtDate(new Date(hp.t))}
          </text>
        </g>
      ) : null}
    </svg>
    </div>
  );
}

// More detail: secondary charts start closed so the page stays short. Opens when tapped, or when a share link points inside it.
function MoreDetail({ ids, children }: { ids: string[]; children: any }) {
  const [open, setOpen] = useState(() => typeof window !== "undefined" && ids.includes(decodeURIComponent((window.location.hash || "").slice(1))));
  return (
    <div className="space-y-6">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-4 rounded-[22px] border bg-card px-5 py-4 text-left shadow-sm transition-colors hover:bg-muted/40 md:px-6">
        <span>
          <span className="block text-base font-bold">More detail</span>
          <span className="block text-sm text-muted-foreground">Running total by year, people per boat, the last 7 days and asylum hotel spending.</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--c-ink)" }}>
          {open ? "Hide" : "Show"}
          <ChevronDown className={"h-4 w-4 transition-transform " + (open ? "rotate-180" : "")} />
        </span>
      </button>
      {open ? children : null}
    </div>
  );
}

function WeeklyArchive({ weeks }: { weeks: Week[] }) {
  const [open, setOpen] = useState(false);
  const years = Array.from(new Set(weeks.map((w) => w.d.getUTCFullYear()))).sort((a, b) => b - a);
  const [year, setYear] = useState<number | null>(null);
  const y = year ?? years[0];
  const rows = weeks.filter((w) => w.d.getUTCFullYear() === y).slice().reverse();
  const f0 = nf(0, 0);
  return (
    <div id="every-week" data-share-id="every-week" className="border-t" style={{ scrollMarginTop: 80 }}>
      <button type="button" aria-expanded={open} aria-controls="every-week-table" onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-muted/40 md:px-6">
        <span>
          <span className="block text-sm font-semibold">Every week since 2018</span>
          <span className="block text-xs text-muted-foreground">People, boats and people stopped by the French authorities, week by week.</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium" style={{ color: "var(--c-ink)" }}>
          <span className="hidden sm:inline">{open ? "Hide" : "Show"}</span>
          <ChevronDown className={"h-4 w-4 transition-transform " + (open ? "rotate-180" : "")} />
        </span>
      </button>
      {open ? (
        <div id="every-week-table" className="px-5 pb-4 md:px-6">
          <label className="mb-3 flex items-center gap-2 text-sm">
            <span className="font-medium">Year</span>
            <select value={y} onChange={(e) => setYear(Number(e.target.value))} className="rounded-md border bg-white px-2 py-1.5 text-sm">
              {years.map((yr) => <option key={yr} value={yr}>{yr}</option>)}
            </select>
          </label>
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Week ending</th>
                  <th className="py-2 pr-3 text-right font-semibold">People</th>
                  <th className="py-2 pr-3 text-right font-semibold">Boats</th>
                  <th className="py-2 pr-3 text-right font-semibold">Per boat</th>
                  <th className="py-2 text-right font-semibold">Stopped by France</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((w) => (
                  <tr key={w.d.getTime()} className="border-b last:border-0">
                    <td className="py-1.5 pr-3">{fmtDate(w.d)}</td>
                    <td className="py-1.5 pr-3 text-right font-semibold">{f0.format(w.n)}</td>
                    <td className="py-1.5 pr-3 text-right">{w.boats === null ? "–" : f0.format(w.boats)}</td>
                    <td className="py-1.5 pr-3 text-right">{w.boats ? nf(0, 1).format(w.n / w.boats) : "–"}</td>
                    <td className="py-1.5 text-right">{w.prevented === null || w.prevented === undefined ? "–" : f0.format(w.prevented)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Weeks end on a Sunday. Stopped by France is the number of people French authorities prevented from crossing, as reported by the Home Office. – means not reported.</p>
        </div>
      ) : null}
    </div>
  );
}

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Small Boat Crossings at a Glance" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Section subtitle",
    initialValue: "People detected crossing the English Channel in small boats, from Home Office data.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Source: Home Office, Migrants detected crossing the English Channel in small boats (GOV.UK). Figures are provisional and may be revised, including downwards. Weekly figures cover the week ending Sunday.",
  });

  const weeklyQ = useRecords({ from: ds.weekly, select: weeklySelect, count: 130, orderBy: q.desc("week") });
  // Page size is capped at 100, so keep loading until we hold about 2.5 years of weeks
  useEffect(() => {
    const loaded = weeklyQ.data?.pages.reduce((s: number, p: any) => s + p.items.length, 0) ?? 0;
    if (weeklyQ.hasNextPage && !weeklyQ.isFetchingNextPage && loaded < 600) weeklyQ.fetchNextPage();
  }, [weeklyQ.data, weeklyQ.hasNextPage, weeklyQ.isFetchingNextPage]);

  const dailyQ = useRecords({ from: ds.daily, select: dailySelect, count: 7, orderBy: q.desc("date") });
  const headQ = useRecords({ from: ds.headlines, select: headlineSelect, count: 50 });
  const kpiQ = useRecords({ from: ds.kpis, select: kpiSelect, count: 10 });
  const hotelQ = useRecords({ from: ds.hotels, select: hotelSelect, count: 10, orderBy: q.asc("year") });
  const yearlyQ = useRecords({ from: ds.yearly, select: yearlySelect, count: 30 });
  const [openYear, setOpenYear] = useState<number | null>(null);
  const [cmpYear, setCmpYear] = useState<number | null>(null);

  const loading = [weeklyQ, dailyQ, headQ, kpiQ, hotelQ, yearlyQ].some((x) => x.status === "pending");
  const failed = [weeklyQ, dailyQ, headQ, kpiQ, hotelQ].some((x) => x.status === "error");

  const items = (r: any): any[] => (r.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);

  const weeks: Week[] = items(weeklyQ)
    .map((f) => ({ d: toDate(f.week), n: toNum(f.migrants), boats: toNum(f.boats), prevented: toNum(f.prevented) }))
    .filter((w) => w.d && w.n !== null)
    .map((w) => ({ d: w.d as Date, n: w.n as number, boats: w.boats, prevented: w.prevented }))
    .sort((a, b) => a.d.getTime() - b.d.getTime());

  const days: Day[] = items(dailyQ)
    .map((f) => ({ d: toDate(f.date), n: toNum(f.migrants), boats: toNum(f.boats) }))
    .filter((x) => x.d && x.n !== null)
    .map((x) => ({ d: x.d as Date, n: x.n as number, boats: x.boats }))
    .sort((a, b) => a.d.getTime() - b.d.getTime());

  const head = items(headQ).find((f) => String(f.metricId ?? "").trim() === "small_boats_ytd");
  const ytd = head ? toNum(head.value) : null;
  const ytdPrev = head ? toNum(head.previous) : null;

  const totalRow = items(kpiQ).find((f) => String(f.metric ?? "").trim().toLowerCase() === "total crossings");
  const total = totalRow ? toNum(totalRow.value) : null;

  const latestWeek = weeks.length ? weeks[weeks.length - 1] : null;
  const yearNow = latestWeek ? latestWeek.d.getUTCFullYear() : new Date().getFullYear();

  // Year so far: weekly total to the latest full week, plus the daily figures published since then,
  // but only when the daily list covers every day after that week (otherwise show the weekly total and its date).
  const DAY_MS = 86400000;
  // Anchor on the earliest week ending that the daily list reaches back to, so a part-week weekly row
  // (e.g. published before the last day of that week) is replaced by the fuller daily figures.
  const anchorWeek = latestWeek && days.length ? weeks.find((w) => w.d.getTime() >= days[0].d.getTime() - DAY_MS) || latestWeek : latestWeek;
  const gapCovered = !!anchorWeek && days.length > 0 && days[0].d.getTime() <= anchorWeek.d.getTime() + DAY_MS;
  const laterWeeks = gapCovered && anchorWeek ? weeks.filter((w) => w.d.getTime() > anchorWeek.d.getTime() && w.d.getUTCFullYear() === yearNow).reduce((s, w) => s + w.n, 0) : 0;
  // A part-week row (not ending on a Sunday) is dated the day it was published and covers up to the day before
  const anchorEndMs = anchorWeek ? anchorWeek.d.getTime() - (anchorWeek.d.getUTCDay() === 0 ? 0 : DAY_MS) : 0;
  const sinceWeek = gapCovered && anchorWeek ? days.filter((x) => x.d.getTime() > anchorEndMs && x.d.getUTCFullYear() === yearNow) : [];
  const ytdCalc = ytd !== null ? ytd - laterWeeks + sinceWeek.reduce((s, x) => s + x.n, 0) : null;
  const ytdCalcTo: Date | null = sinceWeek.length ? sinceWeek[sinceWeek.length - 1].d : latestWeek ? latestWeek.d : null;
  // When the daily list no longer reaches back to the latest weekly row (e.g. early in the week, before the
  // Home Office weekly summary), use the sheet's year-to-date (Small_boats_kpis C3), which bridges the gap with
  // the Home Office time series; its Notes give the date it runs to.
  const ytdRow = items(kpiQ).find((f) => String(f.metric ?? "").trim().toLowerCase().startsWith("year-to-date"));
  const kpiYtd = ytdRow ? toNum(ytdRow.value) : null;
  const kpiToM = ytdRow ? String(ytdRow.notes ?? "").match(/(\d{4})-(\d{2})-(\d{2})/) : null;
  const kpiTo: Date | null = kpiToM ? new Date(Date.UTC(+kpiToM[1], +kpiToM[2] - 1, +kpiToM[3])) : null;
  const useKpi = !gapCovered && kpiYtd !== null && kpiTo !== null && ytdCalc !== null && kpiYtd >= ytdCalc && (!ytdCalcTo || kpiTo.getTime() > ytdCalcTo.getTime());
  const ytdNow = useKpi ? kpiYtd : ytdCalc;
  const ytdTo: Date | null = useKpi ? kpiTo : ytdCalcTo;
  // The sheet's previous value is last year's total to the same calendar day as ytdTo, so compare like for like
  const ytdDelta = ytdNow !== null && ytdPrev !== null ? ytdNow - ytdPrev : null;
  const ytdPct = ytdDelta !== null && ytdPrev ? (ytdDelta / ytdPrev) * 100 : null;
  // Weeks for display: a part-week row (not ending on a Sunday) is completed from the daily figures when they
  // cover the rest of that week; otherwise it is left out, so every week shown is a full Monday-to-Sunday week.
  const weeksFull: Week[] = (() => {
    if (!weeks.length) return weeks;
    const lw = weeks[weeks.length - 1];
    const wd = lw.d.getUTCDay();
    if (wd === 0) return weeks;
    const partEnd = lw.d.getTime() - DAY_MS;
    const sun = lw.d.getTime() + (7 - wd) * DAY_MS;
    const extra = days.filter((x) => x.d.getTime() > partEnd && x.d.getTime() <= sun);
    const need = Math.round((sun - partEnd) / DAY_MS);
    if (extra.length === need) {
      return [...weeks.slice(0, -1), { d: new Date(sun), n: lw.n + extra.reduce((s, x) => s + x.n, 0), boats: (lw.boats ?? 0) + extra.reduce((s, x) => s + (x.boats ?? 0), 0) }];
    }
    return weeks.slice(0, -1);
  })();
  const fullWeek = weeksFull.length ? weeksFull[weeksFull.length - 1] : null;

  const cum = (year: number) => {
    let run = 0;
    const pts = [{ x: 0, y: 0 }];
    weeksFull
      .filter((w) => w.d.getUTCFullYear() === year)
      .forEach((w) => {
        run += w.n;
        pts.push({ x: dayOfYear(w.d), y: run });
      });
    return pts;
  };
  // Rolling 12 months: for each full week, the people who crossed in the 52 weeks up to and including it.
  // Only weeks with a full year of earlier data are shown, so the line starts a year after the series begins.
  const rolling: RollPt[] = (() => {
    if (!weeksFull.length) return [];
    const first = weeksFull[0].d.getTime();
    const out: RollPt[] = [];
    let lo = 0;
    let run = 0;
    for (let i = 0; i < weeksFull.length; i++) {
      const t = weeksFull[i].d.getTime();
      run += weeksFull[i].n;
      while (weeksFull[lo].d.getTime() <= t - 364 * DAY_MS) {
        run -= weeksFull[lo].n;
        lo++;
      }
      if (t - first >= 357 * DAY_MS) out.push({ t, y: run });
    }
    return out;
  })();
  const rollNow = rolling.length ? rolling[rolling.length - 1] : null;
  const rollYearAgo = rollNow ? rolling.slice().reverse().find((p) => p.t <= rollNow.t - 364 * DAY_MS + DAY_MS) ?? null : null;
  const rollPct = rollNow && rollYearAgo && rollYearAgo.y > 0 ? ((rollNow.y - rollYearAgo.y) / rollYearAgo.y) * 100 : null;
  const rollPeak = rolling.reduce((p: RollPt | null, x) => (!p || x.y > p.y ? x : p), null);
  const compareYear = cmpYear ?? yearNow - 1;
  const thisYearPts = cum(yearNow);
  const lastYearPts = cum(compareYear);
  const weekYears = Array.from(new Set(weeks.map((w) => w.d.getUTCFullYear()))).filter((y) => y < yearNow).sort((a, b) => b - a);

  const last7 = days.reduce((s, d) => s + d.n, 0);
  const last7Boats = days.reduce((s, d) => s + (d.boats ?? 0), 0);
  const maxDay = Math.max(1, ...days.map((d) => d.n));
  // If every daily figure is zero (or there are none), the Home Office has not published them yet
  // Show daily figures even when all seven are zero: a quiet spell (usually weather) is real
  const dailyPublished = days.length > 0;
  const allZero = last7 === 0;

  const hotels = items(hotelQ)
    .map((f) => ({
      year: String(f.year ?? "").trim(),
      spend: toNum(f.spend),
      perDay: toNum(f.perDay),
      source: String(f.source ?? ""),
    }))
    .filter((h) => h.year && h.spend !== null);
  const maxSpend = Math.max(1, ...hotels.map((h) => h.spend as number));

  const lastDay = days.length ? days[days.length - 1].d : null;
  const years = items(yearlyQ)
    .map((f) => ({ year: toNum(f.year), total: toNum(f.total) }))
    .filter((y) => y.year !== null && y.total !== null)
    .map((y) => ({ year: y.year as number, total: y.total as number }))
    // This year's row uses the same figure as the "2026 so far" card (weekly total + daily figures since),
    // so every card on the page agrees even before the afternoon yearly update has run.
    .map((y) => (y.year === yearNow && ytdNow !== null && (sinceWeek.length > 0 || ytdNow > y.total) ? { year: y.year, total: ytdNow } : y))
    .sort((a, b) => b.year - a.year);
  const yearsSum = years.reduce((s, y) => s + y.total, 0);
  const maxYear = Math.max(1, ...years.map((y) => y.total));
  const peak = years.reduce((p: { year: number; total: number } | null, y) => (!p || y.total > p.total ? y : p), null);
  const totalOf = (yr: number) => years.find((y) => y.year === yr)?.total ?? null;
  const weekStats = (yr: number) => {
    const ws = weeksFull.filter((w) => w.d.getUTCFullYear() === yr);
    if (!ws.length) return null;
    const boats = ws.reduce((s, w) => s + (w.boats ?? 0), 0);
    const people = ws.reduce((s, w) => s + w.n, 0);
    const busiest = ws.reduce((b, w) => (w.n > b.n ? w : b), ws[0]);
    const zeroWeeks = ws.filter((w) => w.n === 0).length;
    return { boats, people, busiest, zeroWeeks, count: ws.length, last: ws[ws.length - 1].d };
  };
  const ppb = years
    .slice()
    .sort((a, b) => a.year - b.year)
    .map((y) => {
      const st = weekStats(y.year);
      return st && st.boats > 0 ? { year: y.year, v: st.people / st.boats, last: st.last } : null;
    })
    .filter((p): p is { year: number; v: number; last: Date } => p !== null);
  const maxPpb = Math.max(1, ...ppb.map((p) => p.v));
  const ppbFirst = ppb.length ? ppb[0] : null;
  const ppbNow = ppb.length ? ppb[ppb.length - 1] : null;

  // ---------- what each card's share image shows ----------
  const SRC = "Source: Home Office · Provisional figures, may be revised";
  const firstDay = days.length ? days[0].d : null;
  const n0 = (v: number) => nf(0, 0).format(v);
  const pill = (pct: number | null, what: string) => (pct === null ? undefined : Math.round(pct) === 0 ? "Level with " + what : (pct < 0 ? "▼ " : "▲ ") + n0(Math.abs(pct)) + "% vs " + what);
  const specYtd = (): ShareSpec => ({
    id: "so-far",
    title: `Small boat arrivals in ${yearNow} so far`,
    headline: ytdNow !== null ? `${n0(ytdNow)} people have crossed the Channel in small boats so far in ${yearNow}` : undefined,
    date: ytdTo ? `Up to ${fmtDate(ytdTo)}` : undefined,
    subtitle: "People detected crossing the English Channel",
    figure: ytdNow !== null ? n0(ytdNow) : "—",
    change: pill(ytdPct, `same point in ${yearNow - 1}`),
    figureNote:
      ytdDelta !== null
        ? `${n0(Math.abs(ytdDelta))}${ytdPct !== null ? ` (${n0(Math.abs(ytdPct))}%)` : ""} ${ytdDelta < 0 ? "lower" : ytdDelta > 0 ? "higher" : "level"} than the same point in ${yearNow - 1}${ytdTo ? ` (both to ${fmtShort(ytdTo)})` : ""}`
        : undefined,
    foot: SRC,
  });
  const specTotal = (): ShareSpec => {
    const sum = years.length ? yearsSum : total;
    return {
      id: "total",
      title: "Small boat arrivals since 2018",
      headline: sum !== null ? `${n0(sum)} people have crossed the Channel in small boats since 2018` : undefined,
      date: ytdTo ? `Up to ${fmtDate(ytdTo)}` : undefined,
      subtitle: "All people detected crossing the English Channel",
      figure: sum !== null ? n0(sum) : "—",
      figureNote: peak ? `The busiest year was ${peak.year}, with ${n0(peak.total)} people.` : undefined,
      foot: SRC,
    };
  };
  const yearAgo = fullWeek ? fullWeek.d.getTime() - 364 * DAY_MS : 0;
  const weekSpark = weeksFull.filter((w) => w.d.getTime() > yearAgo).map((w) => ({ x: w.d.getTime(), y: w.n }));
  const specWeek = (): ShareSpec => ({
    id: "latest-week",
    title: "Small boat arrivals, latest full week",
    headline: fullWeek
      ? fullWeek.n === 0
        ? `No small boat crossings were recorded in the week ending ${fmtDate(fullWeek.d)}`
        : `${n0(fullWeek.n)} people crossed the Channel in small boats in the week to ${fmtDate(fullWeek.d)}`
      : undefined,
    date: fullWeek ? `Week ending ${fmtDate(fullWeek.d)}` : undefined,
    figure: fullWeek ? n0(fullWeek.n) : "—",
    figureNote: fullWeek ? (fullWeek.n === 0 ? "No crossings recorded that week, usually a sign of bad weather." : fullWeek.boats !== null ? `People, on ${n0(fullWeek.boats)} boats.` : undefined) : undefined,
    spark: weekSpark.length > 4 ? weekSpark : undefined,
    sparkLabel: "People each week, last 12 months",
    sparkFmt: (v: number) => n0(v),
    sparkXFmt: (x: number) => format(utcDay(x), "MMM yyyy"),
    foot: "Source: Home Office · Weekly figures, weeks end on a Sunday",
  });
  const specDays = (id: string) => (): ShareSpec => ({
    id,
    title: "Small Boat Arrivals: Last 7 Days",
    headline: dailyPublished ? `${n0(last7)} people crossed the Channel in small boats in the last 7 days` : undefined,
    date: firstDay && lastDay ? `${fmtShort(firstDay)} to ${fmtShort(lastDay)}` : undefined,
    bars: days.map((x) => ({ label: fmtShort(x.d), value: x.n, text: n0(x.n) })),
    foot: `Source: Home Office · ${n0(last7)} people on ${n0(last7Boats)} boats, provisional`,
  });
  const specRolling = (): ShareSpec => {
    const pts = rolling.filter((_, i) => (rolling.length - 1 - i) % 2 === 0);
    return {
      id: "rolling-12-months",
      title: "Small Boat Arrivals Over the Past 12 Months",
      headline: rollNow
        ? `${n0(rollNow.y)} people crossed the Channel in small boats in the 12 months to ${fmtDate(new Date(rollNow.t))}` + (rollPct !== null ? `, ${Math.round(rollPct) === 0 ? "level with" : n0(Math.abs(rollPct)) + "% " + (rollPct < 0 ? "fewer than" : "more than")} the 12 months before` : "")
        : undefined,
      date: rollNow ? `12 months to ${fmtDate(new Date(rollNow.t))}` : undefined,
      subtitle: "Rolling 12-month total of people, week by week",
      change: pill(rollPct, "the 12 months before"),
      lines: [{ pts: pts.map((p, i) => ({ x: i, y: p.y })), color: GREEN, label: rollNow ? n0(rollNow.y) : "" }],
      xLabels: pts.map((p) => format(utcDay(p.t), "MMM yyyy")),
      foot: rollNow ? `Source: Home Office weekly figures · 52 weeks to ${fmtDate(new Date(rollNow.t))}, provisional` : "Source: Home Office weekly figures · Provisional",
    };
  };
  const specRunning = (): ShareSpec => {
    const lastNow = thisYearPts[thisYearPts.length - 1];
    let then = 0;
    if (lastNow) for (const p of lastYearPts) if (p.x <= lastNow.x) then = p.y;
    const pct = lastNow && then > 0 ? ((lastNow.y - then) / then) * 100 : null;
    const when = compareYear === yearNow - 1 ? "last year" : `in ${compareYear}`;
    return {
      id: "running-total",
      title: `Small Boat Arrivals: ${yearNow} Against ${compareYear}`,
      headline:
        pct === null
          ? undefined
          : Math.round(pct) === 0
            ? `Small boat arrivals are level with this point ${when}`
            : `Small boat arrivals are ${n0(Math.abs(pct))}% ${pct < 0 ? "lower" : "higher"} than at this point ${when}`,
      date: fullWeek ? `Up to ${fmtDate(fullWeek.d)}` : undefined,
      subtitle: "Running total of people, week by week",
      change: pill(pct, `same point in ${compareYear}`),
      lines: [
        { pts: lastYearPts, color: "var(--c-comp)", label: `${compareYear}: ${n0(totalOf(compareYear) ?? (lastYearPts[lastYearPts.length - 1]?.y ?? 0))}` },
        { pts: thisYearPts, color: GREEN, label: `${yearNow}: ${n0(lastNow ? lastNow.y : 0)}` },
      ],
      marker: lastNow && then > 0 ? { x: lastNow.x, y: then, label: `${n0(then)} at this point` } : undefined,
      foot: fullWeek ? `Source: Home Office weekly figures · To week ending ${fmtDate(fullWeek.d)}, provisional` : "Source: Home Office weekly figures · Provisional",
    };
  };
  const specPpb = (): ShareSpec => ({
    id: "people-per-boat",
    title: "Small Boat Arrivals: People per Boat",
    headline:
      ppbFirst && ppbNow && ppbFirst !== ppbNow
        ? `About ${n0(ppbNow.v)} people per boat in ${ppbNow.year}${ppbNow.year === yearNow ? " so far" : ""}, ${Math.round(ppbNow.v) > Math.round(ppbFirst.v) ? "up" : Math.round(ppbNow.v) < Math.round(ppbFirst.v) ? "down" : "level"} from ${n0(ppbFirst.v)} in ${ppbFirst.year}`
        : undefined,
    date: ppbFirst && ppbNow ? `${ppbFirst.year} to ${ppbNow.year}` : undefined,
    bars: ppb.slice().reverse().map((p) => ({ label: p.year === yearNow ? `${p.year} so far` : String(p.year), value: p.v, text: n0(p.v), hi: p.year === yearNow })),
    foot: "Source: Home Office weekly figures · Average people per boat: people arrived divided by boats detected",
  });
  const hotelLast = hotels.length ? hotels[hotels.length - 1] : null;
  const specHotels = (): ShareSpec => ({
    id: "asylum-hotels",
    title: "Asylum Hotel Spending, by financial year",
    headline: hotelLast ? `The Home Office spent £${nf(1, 1).format(hotelLast.spend as number)}bn on asylum hotels in ${hotelLast.year}` : undefined,
    date: hotels.length > 1 ? `${hotels[0].year} to ${hotelLast ? hotelLast.year : ""}` : hotelLast ? hotelLast.year : undefined,
    subtitle: "Hotels for all asylum seekers, not only small boat arrivals",
    bars: hotels.map((h) => ({ label: h.year, value: h.spend as number, text: "£" + nf(1, 1).format(h.spend as number) + "bn", hi: h === hotelLast })),
    foot: "Source: Home Office accounts, via the National Audit Office · Financial years, April to March",
  });
  const specYears = (): ShareSpec => ({
    id: "by-year",
    title: "Small Boat Arrivals by Year",
    headline: peak && peak.year !== yearNow ? `${peak.year} was the busiest year for small boat arrivals, with ${n0(peak.total)} people` : undefined,
    date: lastDay ? `Up to ${fmtDate(lastDay)}` : undefined,
    bars: years.map((y) => ({ label: y.year === yearNow ? `${y.year} so far` : String(y.year), value: y.total, text: n0(y.total), hi: y.year === yearNow })),
    foot: lastDay ? `Source: Home Office · ${n0(yearsSum)} people since 2018; ${yearNow} up to ${fmtDate(lastDay)}, provisional` : SRC,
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
        <style>{LEAD_CSS}</style>
        <div>
          <Eyebrow>Small boats</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-36 rounded-2xl" />
            ))}
          </div>
        )}

        {failed && (
          <p className="rounded-xl border p-6 text-center text-muted-foreground">
            The latest figures couldn't be loaded. Please refresh the page.
          </p>
        )}

        {!loading && !failed && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card lead shareId="so-far" share={specYtd} accent={GREEN} label={`${yearNow} so far`} foot={ytdTo ? `Up to ${fmtDate(ytdTo)} · Home Office, provisional` : "Home Office, provisional"}>
                <p className="mt-2.5 text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">
                  {ytdNow !== null ? nf(0, 0).format(ytdNow) : "—"}
                </p>
                {ytdDelta !== null ? (
                  <div className="mt-2.5 text-[13px] text-muted-foreground">
                    <p className="flex items-center gap-1 font-medium">
                      {ytdDelta > 0 ? <ArrowUp className="h-3.5 w-3.5 shrink-0" /> : ytdDelta < 0 ? <ArrowDown className="h-3.5 w-3.5 shrink-0" /> : <Minus className="h-3.5 w-3.5 shrink-0" />}
                      <span>
                        {nf(0, 0).format(Math.abs(ytdDelta))}
                        {ytdPct !== null ? ` (${nf(0, 0).format(Math.abs(ytdPct))}%)` : ""} {ytdDelta < 0 ? "lower" : ytdDelta > 0 ? "higher" : "level"}
                      </span>
                    </p>
                    <p>than the same point last year{ytdTo ? ` (both to ${fmtShort(ytdTo)})` : ""}</p>
                  </div>
                ) : (
                  <p className="mt-2.5 h-4" />
                )}
              </Card>

              <Card shareId="total" share={specTotal} accent={GREEN} label="Total since 2018" foot={years.length && ytdTo ? `Up to ${fmtDate(ytdTo)} · Home Office` : "Home Office · all recorded small boat arrivals"}>
                <p className="mt-2.5 text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">
                  {years.length ? nf(0, 0).format(yearsSum) : total !== null ? nf(0, 0).format(total) : "—"}
                </p>
                <p className="mt-2.5 h-4 text-[13px] text-muted-foreground">people detected</p>
              </Card>

              <Card shareId="latest-week" share={specWeek} accent={GREEN} label="Latest full week" foot={fullWeek ? `Week ending ${fmtDate(fullWeek.d)} · Home Office` : "Home Office"}>
                <p className="mt-2.5 text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">
                  {fullWeek ? nf(0, 0).format(fullWeek.n) : "—"}
                </p>
                <p className="mt-2.5 text-[13px] text-muted-foreground">
                  {fullWeek && fullWeek.n === 0 ? "No crossings recorded that week, usually a sign of bad weather" : fullWeek && fullWeek.boats !== null ? `${nf(0, 0).format(fullWeek.boats)} boats` : ""}
                </p>
              </Card>

              <Card shareId="last-7-days" share={specDays("last-7-days")} accent={GREEN} label="Last 7 days" foot={dailyPublished ? `${fmtShort(days[0].d)} to ${fmtShort(days[days.length - 1].d)} · Home Office, provisional${allZero ? ", latest days may be revised" : ""}` : "Daily figures not available yet"}>
                {dailyPublished ? (
                  <>
                    <p className="mt-2.5 text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">{nf(0, 0).format(last7)}</p>
                    <p className="mt-2.5 text-[13px] text-muted-foreground">{nf(0, 0).format(last7Boats)} boats</p>
                  </>
                ) : (
                  <>
                    <p className="mt-2.5 text-2xl font-bold leading-none tracking-tight md:text-3xl">Not available yet</p>
                    <p className="mt-2.5 text-[13px] text-muted-foreground">Check back soon</p>
                  </>
                )}
              </Card>
            </div>

            {rolling.length > 1 && rollNow ? (
              <div id="rolling-12-months" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={{ ...topBar(GREEN), scrollMarginTop: 80 }}>
                <div className="mb-3" data-share-id="rolling-12-months"><CardHead title="Past 12 months" share={specRolling} /></div>
                <h3 className="text-lg font-semibold tracking-tight">Small Boat Arrivals Over the Past 12 Months</h3>
                <p className="text-sm text-muted-foreground">Each point shows how many people crossed in the 12 months up to that week, so the line never resets in January and seasonal swings even out. Source: Home Office.</p>
                <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-1">
                  <p className="text-3xl font-bold leading-none tracking-tight tabular-nums md:text-4xl">{nf(0, 0).format(rollNow.y)}</p>
                  <p className="pb-0.5 text-[13px] text-muted-foreground">people in the 12 months to {fmtDate(new Date(rollNow.t))}</p>
                  {rollPct !== null ? (
                    <span className={"mb-0.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold " + (rollPct < 0 ? "bg-emerald-50 text-emerald-800" : rollPct > 0 ? "bg-red-50 text-red-800" : "bg-muted text-muted-foreground")}>
                      {rollPct < 0 ? <ArrowDown className="h-3.5 w-3.5" /> : rollPct > 0 ? <ArrowUp className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                      {nf(0, 0).format(Math.abs(rollPct))}% on the 12 months before
                    </span>
                  ) : null}
                </div>
                <div className="mt-4">
                  <RollingChart pts={rolling} peak={rollPeak} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Tap or hover over the line to see any week.</p>
                <div className="mt-3 border-t">
                  <ExpandInfo q="Why show the past 12 months?">
                    A total for the year so far starts again from zero every January and only builds up over the summer, when most crossings happen. A rolling 12-month total always covers a full year, so you can compare any point with any other and see whether crossings are rising or falling right now.
                    {rollPeak ? ` The highest 12-month total was ${nf(0, 0).format(rollPeak.y)}, in the year to ${fmtDate(new Date(rollPeak.t))}.` : ""}
                    {rollYearAgo ? ` A year earlier, in the 12 months to ${fmtDate(new Date(rollYearAgo.t))}, it was ${nf(0, 0).format(rollYearAgo.y)}.` : ""}
                  </ExpandInfo>
                  <ExpandInfo q="How is it worked out?">
                    We add up the Home Office weekly figures for the latest 52 weeks, each ending on a Sunday. A part week at the end is completed from the daily figures, or left out until it is complete. The figures are provisional and the Home Office can revise them.
                  </ExpandInfo>
                </div>
                <BrandStrip source="Home Office, weekly figures" />
              </div>
            ) : null}

            <MoreDetail ids={["running-total", "people-per-boat", "daily", "asylum-hotels"]}>
            <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(GREEN)}>
              <div className="mb-3" data-share-id="running-total"><CardHead title="Running total" share={specRunning} /></div>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">Small Boat Arrivals: {yearNow} Against {compareYear}</h3>
                  <p className="text-sm text-muted-foreground">Running total of people crossing the Channel in small boats, week by week. Source: Home Office.</p>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-1 w-5 rounded" style={{ backgroundColor: GREEN }} /> {yearNow}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block w-5 border-t-2 border-dashed border-muted-foreground" /> {compareYear}
                  </span>
                </div>
              </div>
              {weekYears.length > 1 ? (
                <div className="mb-3 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs text-muted-foreground">Compare {yearNow} with:</span>
                  {weekYears.map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => setCmpYear(y)}
                      aria-pressed={y === compareYear}
                      className={"rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors " + (y === compareYear ? "border-foreground bg-foreground text-background" : "bg-card text-muted-foreground hover:text-foreground")}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              ) : null}
              <LineChart thisYear={thisYearPts} lastYear={lastYearPts} yearNow={yearNow} compareYear={compareYear} compareTotal={totalOf(compareYear)} />
              {(() => {
                const prevAtNow = (() => {
                  const lastNow = thisYearPts[thisYearPts.length - 1];
                  if (!lastNow) return null;
                  let v = 0;
                  for (const p of lastYearPts) if (p.x <= lastNow.x) v = p.y;
                  return { now: lastNow.y, then: v };
                })();
                return prevAtNow && prevAtNow.then > 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    By this point in {compareYear}, {nf(0, 0).format(prevAtNow.then)} people had arrived, against {nf(0, 0).format(prevAtNow.now)} in {yearNow} (weekly figures).
                  </p>
                ) : null;
              })()}
              <p className="mt-2 text-xs text-muted-foreground">Source: Home Office weekly figures. {yearNow} runs to the latest full week. Weeks end on a Sunday, so a week can straddle New Year and the line can end slightly above or below the official year total shown in the label.</p>
              <BrandStrip source="Home Office, weekly figures" />
            </div>

            {ppb.length > 1 ? (
              <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(GREEN)}>
                <div className="mb-3" data-share-id="people-per-boat"><CardHead title="People per boat" share={specPpb} /></div>
                <h3 className="text-lg font-semibold tracking-tight">Small Boat Arrivals: People per Boat</h3>
                <p className="mb-4 text-sm text-muted-foreground">
                  The average number of people on each boat detected, by year.
                  {ppbFirst && ppbNow ? ` About ${nf(0, 0).format(ppbNow.v)} in ${ppbNow.year}${ppbNow.year === yearNow ? " so far" : ""}, up from about ${nf(0, 0).format(ppbFirst.v)} in ${ppbFirst.year}.` : ""}
                </p>
                <div className="space-y-2">
                  {ppb.slice().reverse().map((p) => (
                    <div key={p.year} className="flex items-center gap-3">
                      <p className="w-12 shrink-0 text-sm text-muted-foreground tabular-nums">{p.year}</p>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full" style={{ width: (p.v / maxPpb) * 100 + "%", backgroundColor: GREEN }} />
                      </div>
                      <p className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums">{nf(0, 0).format(p.v)}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-xs text-muted-foreground">
                  People arrived divided by boats detected, from the Home Office weekly figures.{ppbNow && ppbNow.year === yearNow ? ` ${yearNow} runs to the week ending ${fmtDate(ppbNow.last)}.` : ""} Source: Home Office.
                </p>
                <BrandStrip source="Home Office, weekly figures" />
              </div>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(GREEN)}>
                <div className="mb-3" data-share-id="daily"><CardHead title="Daily arrivals" share={specDays("daily")} /></div>
                <h3 className="text-lg font-semibold tracking-tight">Small Boat Arrivals: Last 7 Days</h3>
                <p className="mb-4 text-sm text-muted-foreground">
                  {dailyPublished ? (allZero ? "The Home Office has recorded no arrivals in these seven days. The latest days can be revised." : "Daily arrivals recorded by the Home Office.") : "Daily figures are not available yet."}
                </p>
                <div className="space-y-2.5">
                  {(dailyPublished ? days : [])
                    .slice()
                    .reverse()
                    .map((d) => (
                      <div key={d.d.getTime()} className="flex items-center gap-3">
                        <p className="w-24 shrink-0 text-sm text-muted-foreground">{fmtShort(d.d)}</p>
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full" style={{ width: (d.n / maxDay) * 100 + "%", backgroundColor: GREEN }} />
                        </div>
                        <p className="w-12 shrink-0 text-right text-sm font-semibold tabular-nums">{nf(0, 0).format(d.n)}</p>
                      </div>
                    ))}
                </div>
                <BrandStrip source="Home Office, daily figures, provisional" />
              </div>

              <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(GREEN)}>
                <div className="mb-3" data-share-id="asylum-hotels"><CardHead title="Asylum hotels" share={specHotels} /></div>
                <h3 className="text-lg font-semibold tracking-tight">Asylum Hotel Spending</h3>
                <p className="mb-4 text-sm text-muted-foreground">
                  What the Home Office reports spending on hotels for all asylum seekers each year.
                </p>
                <div className="space-y-3">
                  {hotels.map((h) => (
                    <div key={h.year}>
                      <div className="flex items-baseline justify-between">
                        <p className="text-sm font-medium">{h.year}</p>
                        <p className="text-sm font-semibold tabular-nums">
                          £{nf(1, 1).format(h.spend as number)}bn
                          {h.perDay !== null ? <span className="font-normal text-muted-foreground"> · £{nf(0, 2).format(h.perDay)}m a day</span> : null}
                        </p>
                      </div>
                      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full" style={{ width: ((h.spend as number) / maxSpend) * 100 + "%", backgroundColor: GREEN }} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 space-y-1.5 border-t pt-3 text-xs text-muted-foreground">
                  <p>This is spending on everyone in asylum hotels, not just people who arrived by small boat, so it is not a cost of small boat arrivals. Years are financial years (April to March).</p>
                  <p>
                    Source: Home Office Annual Report and Accounts 2024-25 (July 2025), as reported by the National Audit Office in its{" "}
                    <a href="https://www.nao.org.uk/wp-content/uploads/2025/10/home-office-overview-2024-25.pdf" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">Home Office overview 2024-25</a>. Updated yearly when the Home Office publishes its accounts.
                  </p>
                </div>
                <BrandStrip source="Home Office accounts, via the NAO" />
              </div>
            </div>
            </MoreDetail>

            {years.length ? (
              <div className="overflow-hidden rounded-[22px] border bg-card shadow-sm" style={topBar(GREEN)}>
                <div className="p-5 pb-3 md:p-6 md:pb-3">
                  <div className="mb-3" data-share-id="by-year"><CardHead title="Every year since 2018" share={specYears} /></div>
                  <h3 className="text-lg font-semibold tracking-tight">Small Boat Arrivals by Year</h3>
                  <p className="text-sm text-muted-foreground">
                    {peak ? `${nf(0, 0).format(yearsSum)} people since 2018. The busiest year was ${peak.year}, with ${nf(0, 0).format(peak.total)}. ` : ""}Tap a year for more detail.
                  </p>
                </div>
                <style>{"@media (max-width: 767px){.boat-tbl th,.boat-tbl td{padding-left:8px !important;padding-right:8px !important;font-size:13px}.boat-tbl th{font-size:10px}.boat-tbl td:first-child,.boat-tbl th:first-child{padding-left:16px !important}}"}</style>
                <table className="boat-tbl w-full text-sm">
                  <thead>
                    <tr className="border-y bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-5 py-2.5 font-semibold md:px-6">Year</th>
                      <th className="px-4 py-2.5 text-right font-semibold">People</th>
                      <th className="hidden px-4 py-2.5 font-semibold md:table-cell" style={{ width: "34%" }}><span className="sr-only">Bar</span></th>
                      <th className="px-4 py-2.5 text-right font-semibold">Change</th>
                      <th className="w-8 px-2 py-2.5"><span className="sr-only">Details</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {years.map((y) => {
                      const prev = totalOf(y.year - 1);
                      const partial = y.year === yearNow;
                      const chg = partial ? ytdPct : prev ? ((y.total - prev) / prev) * 100 : null;
                      const st = weekStats(y.year);
                      const open = openYear === y.year;
                      return (
                        <Fragment key={y.year}>
                          <tr className="cursor-pointer border-b hover:bg-muted/40" onClick={() => setOpenYear((p) => (p === y.year ? null : y.year))}>
                            <td className="px-5 py-2.5 font-medium md:px-6">
                              <button
                                type="button"
                                aria-expanded={open}
                                aria-controls={"boats-year-" + y.year}
                                aria-label={`${y.year}${partial ? " so far" : ""}: ${nf(0, 0).format(y.total)} people. ${open ? "Hide" : "Show"} details`}
                                onClick={(e) => { e.stopPropagation(); setOpenYear((p) => (p === y.year ? null : y.year)); }}
                                className="rounded text-left font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                                style={{ outlineColor: GREEN }}
                              >
                                {y.year}
                                {partial ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">so far</span> : null}
                              </button>
                            </td>
                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{nf(0, 0).format(y.total)}</td>
                            <td className="hidden px-4 py-2.5 md:table-cell">
                              <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                                <div className="h-full rounded-full" style={{ width: (y.total / maxYear) * 100 + "%", backgroundColor: partial ? BRASS : GREEN, opacity: partial ? 1 : 0.85 }} />
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                              {chg === null ? "—" : `${chg > 0 ? "+" : chg < 0 ? "−" : ""}${nf(0, 0).format(Math.abs(chg))}%`}
                            </td>
                            <td className="px-2 py-2.5 text-right">
                              <ChevronDown className={"ml-auto h-4 w-4 text-muted-foreground transition-transform " + (open ? "rotate-180" : "")} />
                            </td>
                          </tr>
                          {open ? (
                            <tr className="border-b bg-muted/30" id={"boats-year-" + y.year}>
                              <td colSpan={5} className="px-5 py-3 text-[13px] leading-relaxed text-muted-foreground md:px-6">
                                {partial ? (
                                  <p>
                                    {nf(0, 0).format(y.total)} people so far this year{lastDay ? `, up to ${fmtDate(lastDay)}` : ""}.
                                    {ytdPrev !== null ? ` At the same point in ${y.year - 1} the figure was ${nf(0, 0).format(ytdPrev)}.` : ""} The change column compares with that same point, not the whole of last year.
                                  </p>
                                ) : (
                                  <p>
                                    {prev !== null ? `${chg !== null && chg >= 0 ? "Up" : "Down"} from ${nf(0, 0).format(prev)} in ${y.year - 1}.` : "The first year the Home Office published these figures."}
                                  </p>
                                )}
                                {st ? (
                                  <p className="mt-1">
                                    {st.boats > 0 ? `${nf(0, 0).format(st.boats)} boats detected, about ${nf(0, 0).format(st.people / st.boats)} people per boat. ` : ""}
                                    Busiest week: week ending {fmtDate(st.busiest.d)}, with {nf(0, 0).format(st.busiest.n)} people.
                                    {st.zeroWeeks > 0 ? ` ${st.zeroWeeks} of ${st.count} weeks had no recorded crossings.` : ""}
                                    {partial ? ` Weekly figures run to the week ending ${fmtDate(st.last)}.` : ""}
                                  </p>
                                ) : null}
                              </td>
                            </tr>
                          ) : null}
                        </Fragment>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-muted/40 font-semibold">
                      <td className="px-5 py-3 md:px-6">All years</td>
                      <td className="px-4 py-3 text-right tabular-nums">{nf(0, 0).format(yearsSum)}</td>
                      <td className="hidden md:table-cell" />
                      <td className="px-4 py-3" />
                      <td />
                    </tr>
                  </tfoot>
                </table>
                <div className="space-y-1 px-5 py-3 text-xs text-muted-foreground md:px-6">
                  <p>Change is against the year before. For {yearNow}, it is against the same point in {yearNow - 1}.</p>
                  <p>
                    Source: Home Office,{" "}
                    <a href="https://www.gov.uk/government/publications/migrants-detected-crossing-the-english-channel-in-small-boats" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">Migrants detected crossing the English Channel in small boats</a>{" "}
                    (GOV.UK). Years are calendar years. The {yearNow} figure is provisional{lastDay ? `, up to ${fmtDate(lastDay)}` : ""}, and may be revised.
                  </p>
                </div>
                <WeeklyArchive weeks={weeks} />
                <div className="-mt-5"><BrandStrip source="Home Office (GOV.UK)" pad="none" /></div>
              </div>
            ) : null}

            <section className="rounded-[22px] p-5 md:p-6" style={{ background: CREAM }}>
              <h2 className="text-lg font-bold">About These Figures</h2>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed">
              <ExpandInfo plain q="What counts as an arrival?">
                People detected by Border Force arriving in the UK after crossing the English Channel in a small boat, such as an inflatable dinghy. It includes people picked up at sea and brought ashore, as well as people found after landing. People stopped by the French authorities before they could cross are not counted here.
              </ExpandInfo>
              <ExpandInfo plain q="Why are some weeks zero?">
                Crossings depend heavily on the weather. When winds are strong or the sea is rough, few or no boats set out, so a week with no crossings usually means bad weather rather than a change in policy. Busy weeks often follow a spell of calm weather.
              </ExpandInfo>
              <ExpandInfo plain q="Can the figures change?">
                Yes. The Home Office publishes the daily figures as provisional and revises them, sometimes downwards, as records are checked. The year-so-far total uses the latest daily figures, so it can run a few days ahead of the latest full week.
              </ExpandInfo>
              <ExpandInfo plain q="Where does the money come in?">
                The Home Office pays for asylum support, including hotels (see the panel above). Some of the cost of supporting people in their first year in the UK is counted as foreign aid. See where all government money goes on our <a href="/spending-page" className="font-medium text-foreground underline underline-offset-2">Spending page</a>, and how aid is spent on the <a href="/international-aid-overseas-spend" className="font-medium text-foreground underline underline-offset-2">Foreign aid page</a>.
              </ExpandInfo>
              </ul>
              <p className="mt-3 text-sm">{footnote}</p>
              <div className="mt-4 rounded-xl p-4 text-sm leading-relaxed" style={{ background: "var(--c-raised)" }}>
                <p><strong>Home Office advice on these figures.</strong> "These statistics are taken from provisional UK and French operational data and are subject to change. The small boat arrivals figures may differ from figures published in the final official statistics on Immigration system statistics under the topic "How many people come to the UK via illegal entry routes?", which will have undergone a more thorough quality assurance process."</p>
                <p className="mt-2">For how the daily figures are presented and revised, and for more detail and caveats, the Home Office recommends:</p>
                <ul className="mt-1 list-disc pl-5 space-y-1">
                  <li><a href="https://www.gov.uk/government/publications/migrants-detected-crossing-the-english-channel-in-small-boats/migrants-detected-crossing-the-english-channel-in-small-boats-last-7-days" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2" style={{ color: GREEN }}>Small boat arrivals: last 7 days (GOV.UK)</a></li>
                  <li><a href="https://www.gov.uk/government/collections/immigration-statistics-quarterly-release" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2" style={{ color: GREEN }}>Immigration system statistics (GOV.UK)</a>, including the "Notes" pages of the data tables</li>
                  <li><a href="https://www.gov.uk/government/publications/user-guide-to-home-office-immigration-statistics--9/user-guide-to-immigration-statistics" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2" style={{ color: GREEN }}>User guide to immigration system statistics (GOV.UK)</a></li>
                </ul>
              </div>
              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                <a href="https://www.gov.uk/government/publications/migrants-detected-crossing-the-english-channel-in-small-boats" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold underline-offset-2 hover:underline" style={{ color: GREEN }}>Home Office: small boat crossings<ArrowRight className="h-3.5 w-3.5" /></a>
                <a href="/immigration" className="inline-flex items-center gap-1.5 font-semibold underline-offset-2 hover:underline" style={{ color: GREEN }}>Immigration: the wider picture<ArrowRight className="h-3.5 w-3.5" /></a>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">Words on this page, explained in the <a href="/glossary" className="underline underline-offset-2" style={{ color: GREEN }}>Glossary</a>: <a href="/glossary#small-boat-arrivals" className="underline underline-offset-2" style={{ color: GREEN }}>small boat arrivals</a> · <a href="/glossary#asylum-seeker" className="underline underline-offset-2" style={{ color: GREEN }}>asylum seeker and refugee</a> · <a href="/glossary#rolling-year" className="underline underline-offset-2" style={{ color: GREEN }}>year to</a> · <a href="/glossary#provisional" className="underline underline-offset-2" style={{ color: GREEN }}>provisional</a> · <a href="/glossary#revision" className="underline underline-offset-2" style={{ color: GREEN }}>revisions</a>.</p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
