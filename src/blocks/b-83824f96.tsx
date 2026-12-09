import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowDown, ArrowUp, Minus, Share2, Check, ExternalLink, Sailboat, Link2, Image as ImageIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const GREEN = "var(--c-ink)";

// Immigration page (Civic 10DS). Live from the Imm_ tabs, which Immigration.gs refreshes from the
// Home Office "Immigration system statistics" tables and the ONS "Long-term international migration" release.

const ds = datasource.define({
  kpis: "kpis",
  net: "net",
  reason: "reason",
  visas: "visas",
  asylum: "asylum",
  nat: "nat",
  returns: "returns",
  meta: "meta",
});

const kpiSel = q.select({ id: "id", label: "label", value: "value", unit: "unit", period: "period", previous: "previous", previousPeriod: "previousPeriod", source: "source", link: "link" });
const netSel = q.select({ period: "Period", imm: "Immigration", emi: "Emigration", net: "Net migration", nBrit: "Net British", nEu: "Net EU+", nNon: "Net non-EU+", status: "Status" });
const reasonSel = q.select({ period: "Period", work: "Work", study: "Study", family: "Family", hum: "Humanitarian", asylum: "Asylum", other: "Other", all: "All reasons", status: "Status" });
const visaSel = q.select({ period: "Period", work: "Work", study: "Study", family: "Family", bno: "BN(O)", ukr: "Ukraine schemes", visitor: "Visitor", other: "Transit and other", total: "Total" });
const asySel = q.select({ period: "Period", claims: "People claiming asylum", decisions: "Initial decisions", grants: "Grants", refusals: "Refusals", rate: "Grant rate %", awaiting: "Awaiting initial decision", support: "On asylum support", hotels: "In hotels", aret: "Asylum-related returns" });
const natSel = q.select({ name: "Nationality", claims: "People claiming asylum", decisions: "Initial decisions", grants: "Grants", refusals: "Refusals", rate: "Grant rate %", awaiting: "Awaiting initial decision" });
const retSel = q.select({ period: "Period", enforced: "Enforced returns", voluntary: "Voluntary returns", refused: "Refused entry and departed", both: "Enforced and voluntary", status: "Status" });
const metaSel = q.select({ key: "key", value: "value" });

const C = { green: "var(--c-ink)", brass: "var(--c-s3)", ink: "var(--c-ink)", sage: "var(--c-s2)", sageLight: "var(--c-comp)", stone: "var(--c-comp)", cream: "var(--c-card)", line: "var(--c-raised)", muted: "var(--c-muted)" };

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}
const int = (n: number | null | undefined) => (n === null || n === undefined ? "–" : Math.round(n).toLocaleString("en-GB"));
const big = (n: number | null | undefined) => {
  if (n === null || n === undefined) return "–";
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toLocaleString("en-GB", { maximumFractionDigits: 1 }) + " million";
  return int(n);
};
const short = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toLocaleString("en-GB", { maximumFractionDigits: 1 }) + "m";
  if (a >= 1e3) return Math.round(n / 1e3).toLocaleString("en-GB") + "k";
  return String(Math.round(n));
};
// "YE Dec 2025" -> "year to Dec 2025"; "Year ending June 2026" -> "year to June 2026"
const yearTo = (p: string) => String(p || "").replace(/^YE /, "year to ").replace(/^Year ending /, "year to ");
const tidyYE = (p: string) => String(p || "").replace(/^YE /, "").replace(/^Year ending /, "YE ");
// The sheet connector does not keep row order, so every table is put back in time order here.
// "YE Dec 2025" and "2014" sort by date; Home Office rolling years ("Year ending June 2026") go after the calendar years.
const MON: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function periodKey(p: unknown): number {
  const s = String(p ?? "").trim();
  let m = /^(\d{4})$/.exec(s);
  if (m) return Number(m[1]) * 12 + 12;
  m = /^YE (\w{3}) (\d{4})$/i.exec(s);
  if (m) return Number(m[2]) * 12 + (MON[m[1].toLowerCase()] || 0);
  m = /^Year ending (\w+) (\d{4})$/i.exec(s);
  if (m) return 1e6 + Number(m[2]) * 12 + (MON[m[1].slice(0, 3).toLowerCase()] || 0);
  return 0;
}
const byPeriod = (a: any, b: any) => periodKey(a.period) - periodKey(b.period);

// ---------------------------------------------------------------- pieces
function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: C.green }}>
      <span className="inline-block h-[3px] w-5 rounded" style={{ background: C.brass }} />
      {children}
    </div>
  );
}

// ---------- Share a card: a branded image drawn from the same data (design v2), or a link that jumps to the card ----------
type ShareBar = { label: string; value: number; text: string; hi?: boolean; color?: string };
type ShareLine = { pts: { x: number; y: number }[]; color: string; dashed?: boolean; label: string };
type ShareSpec = {
  id: string;
  title: string;
  headline?: string;
  topic?: string;
  date?: string;
  subtitle?: string;
  figure?: string;
  figureNote?: string;
  change?: string;
  spark?: { x: number; y: number }[];
  sparkLabel?: string;
  sparkStep?: boolean;
  sparkFmt?: (v: number) => string;
  sparkXFmt?: (x: number) => string;
  bars?: ShareBar[];
  lines?: ShareLine[];
  xLabels?: string[];
  yFmt?: (v: number) => string;
  marker?: { x: number; y: number; label: string };
  legend?: { label: string; color: string; dashed?: boolean }[];
  table?: { head: string[]; rows: string[][]; hi?: number; align?: ("left" | "right")[] };
  foot: string;
  source?: string;
  status?: string;
};
const SHARE_TOPIC = "Immigration";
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
  ctx.font = `700 ${hSize}px ${F}`;
  // the first number in the headline is drawn in yellow, so it stands out in a feed
  hl.forEach((l, i) => {
    const y = headTop + hSize * 0.8 + i * lh;
    const mm = spec.headline ? l.match(/[£$]?\d[\d,.]*(?:%| ?(?:million|billion|bn|m|k))?/) : null;
    if (mm && mm.index !== undefined && !hl.slice(0, i).some((p) => /\d/.test(p))) {
      const pre = l.slice(0, mm.index), num = mm[0], post = l.slice(mm.index + num.length);
      let x = L;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(pre, x, y);
      x += ctx.measureText(pre).width;
      ctx.fillStyle = "#FFC629";
      ctx.fillText(num, x, y);
      x += ctx.measureText(num).width;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(post, x, y);
    } else {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(l, L, y);
    }
  });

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
  ctx.fillText("Independent · non-partisan", R, fy + 70);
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
    let y = figY + 22;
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

function BrandStrip({ source, href }: { source: string; href?: string }) {
  return (
    <div className="-mx-5 -mb-5 mt-5 flex items-center gap-2 rounded-b-[22px] px-5 py-2.5 md:-mx-6 md:-mb-6 md:px-6" style={{ background: C.green }}>
      <span className="flex h-5 w-5 items-center justify-center rounded-[5px] bg-white text-[10px] font-extrabold" style={{ color: C.green }}>10</span>
      <span className="text-[12px] font-bold text-white">Civic 10 Downing Street</span>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="ml-auto truncate text-[11px] underline-offset-2 hover:underline" style={{ color: "var(--c-comp)" }}>{source}</a>
      ) : (
        <span className="ml-auto truncate text-[11px]" style={{ color: "var(--c-comp)" }}>{source}</span>
      )}
    </div>
  );
}

function Card({ id, title, sub, spec, source, href, children, accent = C.green }: { id: string; title: string; sub?: string; spec: () => ShareSpec; source: string; href?: string; children: React.ReactNode; accent?: string }) {
  return (
    <section id={id} data-share-id={id} className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={{ borderTop: "4px solid " + accent, scrollMarginTop: 80 }}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight md:text-xl">{title}</h2>
          {sub ? <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p> : null}
        </div>
        <ShareMenu spec={spec} />
      </div>
      <div className="flex-1">{children}</div>
      <BrandStrip source={source} href={href} />
    </section>
  );
}

function Change({ now, before, label }: { now: number | null; before: number | null; label: string }) {
  if (now === null || before === null || before === 0) return <p className="mt-2 h-5" />;
  const d = now - before;
  const pct = Math.round((Math.abs(d) / Math.abs(before)) * 100);
  const Icon = d > 0 ? ArrowUp : d < 0 ? ArrowDown : Minus;
  return (
    <p className="mt-2 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[13px] font-bold" style={{ background: "var(--c-raised)", color: C.ink }}>
      <Icon className="h-3.5 w-3.5" />
      {d === 0 ? "No change" : `${d > 0 ? "Up" : "Down"} ${int(Math.abs(d))} (${pct}%)`}
      <span className="font-normal text-muted-foreground">&nbsp;on the {label}</span>
    </p>
  );
}

function Takeaway({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed">
      <span className="mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: C.brass }} />
      <span>{children}</span>
    </p>
  );
}

// ---------------------------------------------------------------- charts (hand-drawn SVG in the site style)
type Line = { name: string; color: string; pts: (number | null)[]; dashed?: boolean };
function LineChartSvg({ labels, lines, fmt, ariaLabel, zero }: { labels: string[]; lines: Line[]; fmt: (v: number) => string; ariaLabel: string; zero?: boolean }) {
  const W = 720, H = 300, L = 52, R = 16, T = 22, B = 30;
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const all = lines.flatMap((l) => l.pts.filter((v): v is number => v !== null));
  let lo = Math.min(...all, zero ? 0 : Infinity), hi = Math.max(...all);
  if (!isFinite(lo)) lo = 0;
  const pad = (hi - lo) * 0.08 || 1;
  hi += pad; if (!zero) lo -= pad;
  const n = labels.length;
  const sx = (i: number) => L + (n <= 1 ? 0 : (i / (n - 1)) * (W - L - R));
  const sy = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [0, 1, 2, 3].map((k) => lo + ((hi - lo) * k) / 3);
  const path = (pts: (number | null)[]) => pts.map((v, i) => (v === null ? "" : `${i === 0 || pts[i - 1] === null ? "M" : "L"}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`)).join(" ");
  const main = lines[0];
  const area = main ? path(main.pts) + ` L${sx(n - 1).toFixed(1)},${sy(Math.max(lo, 0)).toFixed(1)} L${sx(0).toFixed(1)},${sy(Math.max(lo, 0)).toFixed(1)} Z` : "";
  const onMove = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const x = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((x - L) / (W - L - R)) * (n - 1)))));
  };
  const step = Math.max(1, Math.ceil(n / 7));
  const hx = hover !== null ? sx(hover) : 0;
  return (
    <div className="rounded-2xl p-2" style={{ background: C.cream }}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full touch-pan-y select-none" role="img" aria-label={ariaLabel} onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="immArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={main ? main.color : C.green} stopOpacity="0.22" />
            <stop offset="1" stopColor={main ? main.color : C.green} stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} stroke={C.line} strokeDasharray="2 5" />
            <text x={L - 8} y={sy(t) + 4} fontSize="11" textAnchor="end" fill={C.muted}>{short(t)}</text>
          </g>
        ))}
        {lo < 0 && hi > 0 && <line x1={L} x2={W - R} y1={sy(0)} y2={sy(0)} stroke={C.stone} />}
        {lines.length === 1 && <path d={area} fill="url(#immArea)" />}
        {lines.map((l) => (
          <path key={l.name} d={path(l.pts)} fill="none" stroke={l.color} strokeWidth={l === main ? 3 : 2.2} strokeDasharray={l.dashed ? "6 5" : undefined} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {main && main.pts[n - 1] !== null && <circle cx={sx(n - 1)} cy={sy(main.pts[n - 1] as number)} r="5.5" fill={C.brass} stroke="var(--c-card)" strokeWidth="2.5" />}
        {labels.map((lb, i) => (i % step === 0 || i === n - 1) && (i === n - 1 || n - 1 - i >= step) ? (
          <text key={i} x={sx(i)} y={H - 8} fontSize="11" textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fill={C.muted}>{lb}</text>
        ) : null)}
        {hover !== null && (
          <g>
            <line x1={hx} x2={hx} y1={T} y2={H - B} stroke={C.ink} strokeOpacity="0.25" />
            {lines.map((l) => (l.pts[hover] !== null ? <circle key={l.name} cx={hx} cy={sy(l.pts[hover] as number)} r="4" fill="var(--c-card)" stroke={l.color} strokeWidth="2.5" /> : null))}
          </g>
        )}
      </svg>
      <div className="flex min-h-[44px] flex-wrap items-center gap-x-4 gap-y-1 px-2 pb-1 text-[13px]">
        {hover !== null ? (
          <>
            <span className="font-bold">{labels[hover]}</span>
            {lines.map((l) => (
              <span key={l.name} className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: l.color }} />
                {l.name}: <b className="tabular-nums">{l.pts[hover] === null ? "–" : fmt(l.pts[hover] as number)}</b>
              </span>
            ))}
          </>
        ) : (
          lines.map((l) => (
            <span key={l.name} className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="inline-block h-[3px] w-4 rounded" style={{ background: l.color }} />
              {l.name}
            </span>
          ))
        )}
        {hover === null && <span className="ml-auto text-xs text-muted-foreground">Touch or hover the chart to read any point</span>}
      </div>
    </div>
  );
}

function Columns({ items, fmt, height = 180, stack }: { items: { label: string; value: number; sub?: string; hi?: boolean; parts?: { value: number; color: string }[] }[]; fmt: (v: number) => string; height?: number; stack?: boolean }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const top = items.reduce((b, i) => (i.value > b ? i.value : b), 0);
  const every = items.length > 12 ? 2 : 1;
  return (
    <div className="rounded-2xl px-2 pb-2 pt-3" style={{ background: C.cream }}>
      <div className="flex items-end gap-[3px] sm:gap-1.5" style={{ height: height + 36 }}>
        {items.map((it, k) => {
          const h = Math.max(it.value ? 4 : 2, (it.value / max) * height);
          const isTop = !stack && !items.some((x) => x.hi) && it.value === top && it.value > 0;
          return (
            <div key={it.label + k} className="group relative flex min-w-0 flex-1 flex-col items-center justify-end" title={`${it.label}: ${fmt(it.value)}`}>
              <span className={"mb-1 whitespace-nowrap text-[10px] font-bold tabular-nums sm:text-[11px] " + (k % every === 0 || it.hi || isTop ? "" : "invisible group-hover:visible")}>{short(it.value)}</span>
              {it.parts ? (
                <div className="flex w-full max-w-[34px] flex-col-reverse overflow-hidden rounded-t-[8px] rounded-b-[3px]" style={{ height: h }}>
                  {it.parts.map((p, i) => <div key={i} style={{ height: `${(p.value / (it.value || 1)) * 100}%`, background: p.color }} />)}
                </div>
              ) : (
                <div className="w-full max-w-[34px] rounded-t-[8px] rounded-b-[3px]" style={{ height: h, background: isTop || it.hi ? C.brass : C.green, opacity: it.sub ? 0.85 : 1 }} />
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-[3px] sm:gap-1.5">
        {items.map((it, k) => (
          <span key={k} className={"min-w-0 flex-1 truncate text-center text-[10px] text-muted-foreground sm:text-[11px] " + (k % every === 0 || k === items.length - 1 ? "" : "invisible")}>{it.label}</span>
        ))}
      </div>
    </div>
  );
}

function Ledger({ rows, head }: { rows: { label: string; value: string; extra?: string; color: string; sub?: string }[]; head?: string }) {
  return (
    <div className="mt-4">
      {head ? <p className="mb-1 text-right text-[11px] text-muted-foreground">{head}</p> : null}
      <div className="space-y-2.5">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center gap-3">
            <span className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: r.color }} />
            <span className="min-w-0 flex-1 text-[15px] leading-tight">
              {r.label}
              {r.sub ? <span className="block text-xs text-muted-foreground">{r.sub}</span> : null}
            </span>
            <span className="text-[15px] font-bold tabular-nums">{r.value}</span>
            {r.extra !== undefined ? <span className="w-14 text-right text-[13px] tabular-nums text-muted-foreground">{r.extra}</span> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function StackBar({ parts }: { parts: { value: number; color: string }[] }) {
  return (
    <div className="mt-4 flex h-6 gap-[2px] overflow-hidden rounded-full">
      {parts.filter((p) => p.value > 0).map((p, i) => <div key={i} style={{ flex: p.value, background: p.color }} />)}
    </div>
  );
}

// ---------------------------------------------------------------- page
// More detail: secondary charts start closed so the page stays short. Opens when tapped, or when a share link points inside it.
function Fold({ title, sub, ids, children }: { title: string; sub?: string; ids?: string[]; children: any }) {
  const [open, setOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    const h = decodeURIComponent((window.location.hash || "").slice(1));
    return !!h && (ids || []).some((p) => h.startsWith(p));
  });
  return (
    <div className="space-y-6">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-4 rounded-[22px] border bg-white px-5 py-4 text-left shadow-sm transition-colors hover:bg-black/[0.03] md:px-6">
        <span>
          <span className="block text-base font-bold">{title}</span>
          {sub ? <span className="block text-sm text-muted-foreground">{sub}</span> : null}
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--c-ink)" }}>
          {open ? "Hide" : "Show"}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }}><path d="M6 9l6 6 6-6" /></svg>
        </span>
      </button>
      {open ? children : null}
    </div>
  );
}

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Page title", initialValue: "Immigration to the UK" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Intro",
    initialValue:
      "How many people move to the UK and how many leave, why they come, the visas granted and how the asylum system is working. Every figure comes from the Office for National Statistics or the Home Office and updates itself when new figures are published.",
  });

  const kQ = useRecords({ from: ds.kpis, select: kpiSel, count: 40 });
  const nQ = useRecords({ from: ds.net, select: netSel, count: 100 });
  const rQ = useRecords({ from: ds.reason, select: reasonSel, count: 100 });
  const vQ = useRecords({ from: ds.visas, select: visaSel, count: 40 });
  const aQ = useRecords({ from: ds.asylum, select: asySel, count: 40 });
  const naQ = useRecords({ from: ds.nat, select: natSel, count: 20 });
  const reQ = useRecords({ from: ds.returns, select: retSel, count: 60 });
  const mQ = useRecords({ from: ds.meta, select: metaSel, count: 60 });
  const qs = [kQ, nQ, rQ, vQ, aQ, naQ, reQ, mQ];
  const loading = qs.some((x) => x.status === "pending");
  const failed = qs.some((x) => x.status === "error");
  const items = (r: any): any[] => (r.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);

  const d = useMemo(() => {
    const kpi: Record<string, any> = {};
    items(kQ).forEach((k) => { kpi[k.id] = k; });
    const meta: Record<string, string> = {};
    items(mQ).forEach((m) => { meta[m.key] = String(m.value ?? ""); });
    const has = (r: any) => r.period !== undefined && r.period !== null && r.period !== "";
    const net = items(nQ).filter(has).sort(byPeriod);
    const reason = items(rQ).filter(has).sort(byPeriod);
    const visas = items(vQ).filter(has).sort(byPeriod);
    const asylum = items(aQ).filter(has).sort(byPeriod);
    const nat = items(naQ).filter((r) => r.name).sort((a: any, b: any) => (num(b.claims) ?? 0) - (num(a.claims) ?? 0));
    const returns = items(reQ).filter(has).sort(byPeriod);
    return { kpi, meta, net, reason, visas, asylum, nat, returns };
  }, [kQ.data, mQ.data, nQ.data, rQ.data, vQ.data, aQ.data, naQ.data, reQ.data]);

  const k = (id: string) => d.kpi[id] || {};
  const K = (id: string) => num(k(id).value);
  const P = (id: string) => num(k(id).previous);
  const ONS = d.meta.ons_page || "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/internationalmigration";
  const HO = d.meta.ho_page || "https://www.gov.uk/government/statistical-data-sets/immigration-system-statistics-data-tables";

  // ---- derived
  const netLast = d.net[d.net.length - 1];
  const netPeak = d.net.reduce((b: any, r: any) => (b === null || (num(r.net) ?? -1e12) > (num(b.net) ?? -1e12) ? r : b), null as any);
  const reasonLast = d.reason[d.reason.length - 1];
  const reasonYearBefore = d.reason.length > 4 ? d.reason[d.reason.length - 5] : null;
  const RCOL: Record<string, string> = { study: C.green, work: C.ink, asylum: C.brass, family: C.sage, hum: C.sageLight, other: C.stone };
  const RNAME: Record<string, string> = { study: "Study", work: "Work", asylum: "Asylum", family: "Family", hum: "Humanitarian schemes", other: "Other" };
  const reasonRows = reasonLast
    ? (["study", "work", "asylum", "family", "hum", "other"] as const).map((key) => ({ key, value: num(reasonLast[key]) ?? 0, before: reasonYearBefore ? num(reasonYearBefore[key]) : null }))
        .sort((a, b) => b.value - a.value)
    : [];
  const reasonTotal = num(reasonLast?.all) ?? reasonRows.reduce((s, r) => s + r.value, 0);

  // charts: the calendar years, then only the latest rolling year (the earlier one overlaps the last calendar year)
  const forChart = (rows: any[]) => { const yrs = rows.filter((r: any) => /^\d{4}$/.test(String(r.period))); const roll = rows.filter((r: any) => !/^\d{4}$/.test(String(r.period))); return roll.length ? [...yrs, roll[roll.length - 1]] : yrs; };
  const visaChart = forChart(d.visas);
  const asyChart = forChart(d.asylum);
  const visaYears = d.visas.filter((r: any) => /^\d{4}$/.test(String(r.period)));
  const visaLast = d.visas[d.visas.length - 1];
  const visaPrev = d.visas[d.visas.length - 2];
  const asyYears = d.asylum.filter((r: any) => /^\d{4}$/.test(String(r.period)));
  const asyLast = d.asylum[d.asylum.length - 1];
  const asyPrev = d.asylum[d.asylum.length - 2];
  const retYears = d.returns.filter((r: any) => /^\d{4}$/.test(String(r.period)) && Number(r.period) >= 2010);
  // the latest rolling year comes from the key figures (the returns tab's period column reads as a number in Softr)
  const retLast = k("returns_enforced").period
    ? { period: k("returns_enforced").period, enforced: K("returns_enforced"), voluntary: K("returns_voluntary"), refused: K("returns_refused") }
    : d.returns[d.returns.length - 1];
  const retPrev = k("returns_enforced").period
    ? { period: k("returns_enforced").previousPeriod, enforced: P("returns_enforced"), voluntary: P("returns_voluntary"), refused: P("returns_refused") }
    : d.returns[d.returns.length - 2];

  const onsWhen = d.meta.ons_published ? `published ${d.meta.ons_published}` : "";
  const hoWhen = d.meta.ho_updated ? `published ${new Date(d.meta.ho_updated).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` : "";

  // share images for the four headline tiles
  const tileSpec = (id: string, label: string, note: string): ShareSpec => {
    const v = K(id), pv = P(id), per = k(id).period || "";
    const isBorn = id === "non_uk_born";
    const field = id === "net_migration" ? "net" : id === "immigration" ? "imm" : id === "emigration" ? "emi" : "";
    const pts = field ? d.net.map((r: any, i: number) => ({ x: i, y: num(r[field]) as number })).filter((p: any) => p.y !== null) : [];
    const headline = isBorn
      ? `${big(v)} people living in the UK were born abroad`
      : id === "net_migration"
        ? `UK net migration was ${int(v)} in the ${yearTo(per)}`
        : id === "immigration"
          ? `${int(v)} people arrived to live in the UK in the ${yearTo(per)}`
          : `${int(v)} people left the UK to live abroad in the ${yearTo(per)}`;
    return {
      id: "kpi-" + id,
      title: label,
      headline,
      date: isBorn ? String(per) : tidyYE(per),
      figure: big(v),
      figureNote: note + ", " + (isBorn ? "at " + per : yearTo(per)),
      change: !isBorn && v !== null && pv !== null ? (v < pv ? "▼ Down " : "▲ Up ") + int(Math.abs(v - pv)) + " on the year before" : undefined,
      spark: pts.length > 2 ? pts : undefined,
      sparkLabel: pts.length > 2 ? "12 months to each date" : undefined,
      sparkFmt: sShort,
      sparkXFmt: (x: number) => tidyYE(d.net[x]?.period || ""),
      source: "ONS",
      status: "Long-term international migration" + (isBorn ? ", population by country of birth" : ", provisional"),
      foot: "Source: ONS",
    };
  };

  // Open a shared link: scroll to the card and highlight it briefly
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (loading) return;
    const id = decodeURIComponent((window.location.hash || "").slice(1));
    if (!id) return;
    const t = setTimeout(() => {
      const el = rootRef.current?.querySelector(`[data-share-id="${id}"]`) as HTMLElement | null;
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.style.transition = "box-shadow .3s";
      el.style.boxShadow = "0 0 0 3px " + GREEN;
      setTimeout(() => { el.style.boxShadow = ""; }, 2800);
    }, 500);
    return () => clearTimeout(t);
  }, [loading]);

  return (
    <div ref={rootRef} className="container py-8 md:py-10">
      <style>{".imm-lead button[aria-label='Share this']{color:var(--c-raised)}.imm-lead button[aria-label='Share this']:hover{background:var(--c-on-ink-12);color:var(--c-card)}"}</style>
      <div className="content space-y-8">
        <header>
          <Eyebrow>Immigration</Eyebrow>
          <h1 className="mt-2 text-2xl font-bold tracking-tight md:text-4xl">{title}</h1>
          <p className="mt-3 max-w-3xl text-muted-foreground">{subtitle}</p>
          {!loading && !failed && (
            <p className="mt-3 text-[13px] text-muted-foreground">
              Latest: net migration for the {yearTo(netLast?.period || "")} (ONS{onsWhen ? ", " + onsWhen : ""}) · visas, asylum and returns for the {yearTo(asyLast?.period || "")} (Home Office{hoWhen ? ", " + hoWhen : ""}).
            </p>
          )}
        </header>

        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}
          </div>
        )}
        {failed && <p className="rounded-xl border p-6 text-center text-muted-foreground">The latest figures couldn't be loaded. Please refresh the page.</p>}

        {!loading && !failed && (
          <>
            {/* ---------- headline figures ---------- */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { id: "net_migration", label: "Net migration", note: "more people arriving to live here than leaving (ONS provisional estimate)", lead: true },
                { id: "immigration", label: "Arriving to live in the UK", note: "for at least a year" },
                { id: "emigration", label: "Leaving to live abroad", note: "for at least a year" },
                { id: "non_uk_born", label: "Born abroad", note: "people living in the UK" },
              ].map((c) => (
                <div key={c.id} id={"kpi-" + c.id} data-share-id={"kpi-" + c.id} className={"rounded-[20px] p-5 shadow-sm" + (c.lead ? " imm-lead" : "")} style={{ background: c.lead ? C.green : "var(--c-card)", border: c.lead ? "none" : "1px solid var(--c-line)", scrollMarginTop: 80 }}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: c.lead ? "var(--c-raised)" : C.muted }}>{c.label}</p>
                    <div className="-my-2 -mr-2"><ShareMenu spec={() => tileSpec(c.id, c.label, c.note)} /></div>
                  </div>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums md:text-[34px]" style={{ color: c.lead ? "var(--c-card)" : C.ink }}>{big(K(c.id))}</p>
                  <p className="mt-1 text-[13px]" style={{ color: c.lead ? "var(--c-raised)" : C.muted }}>
                    {c.note}, {c.id === "non_uk_born" ? "at " + (k(c.id).period || "") : yearTo(k(c.id).period || "")}
                  </p>
                  {c.id !== "non_uk_born" && P(c.id) !== null && K(c.id) !== null ? (
                    <p className="mt-2 text-[13px] font-bold" style={{ color: c.lead ? "var(--c-card)" : C.ink }}>
                      {(K(c.id) as number) < (P(c.id) as number) ? "▼ Down " : "▲ Up "}{int(Math.abs((K(c.id) as number) - (P(c.id) as number)))}
                      <span className="font-normal" style={{ color: c.lead ? "var(--c-raised)" : C.muted }}> on the year before</span>
                    </p>
                  ) : null}
                </div>
              ))}
            </div>

            {/* ---------- net migration over time ---------- */}
            {d.net.length > 4 && (
              <Card id="net-migration" title="Net Migration Over Time" sub="People arriving to live in the UK, people leaving, and the difference. Each point is the 12 months to that date."
                spec={() => ({ id: "net-migration", title: "Net Migration Over Time", headline: `UK net migration was ${int(num(netLast?.net))} in the ${yearTo(netLast?.period)}`, date: tidyYE(netLast?.period), subtitle: "People arriving to live in the UK, people leaving, and the difference. 12 months to each date.", xLabels: d.net.map((r: any) => tidyYE(r.period)), yFmt: sShort, lines: [{ label: "Arriving", color: SV.ink, pts: d.net.map((r: any, i: number) => ({ x: i, y: num(r.imm) as number })).filter((p: any) => p.y !== null) }, { label: "Leaving", color: SV.stone, dashed: true, pts: d.net.map((r: any, i: number) => ({ x: i, y: num(r.emi) as number })).filter((p: any) => p.y !== null) }, { label: "Net migration", color: SV.green, pts: d.net.map((r: any, i: number) => ({ x: i, y: num(r.net) as number })).filter((p: any) => p.y !== null) }], source: "ONS", status: "Long-term international migration, provisional" + (onsWhen ? " · " + onsWhen : ""), foot: "Source: ONS" })}
                source={"ONS, long-term international migration" + (onsWhen ? " · " + onsWhen : "")} href={ONS}>
                <LineChartSvg ariaLabel="Immigration, emigration and net migration, UK, since 2012" fmt={int} zero
                  labels={d.net.map((r: any) => tidyYE(r.period))}
                  lines={[
                    { name: "Net migration", color: C.green, pts: d.net.map((r: any) => num(r.net)) },
                    { name: "Arriving", color: C.brass, pts: d.net.map((r: any) => num(r.imm)) },
                    { name: "Leaving", color: C.stone, pts: d.net.map((r: any) => num(r.emi)), dashed: true },
                  ]} />
                {netPeak && netLast ? (
                  <Takeaway>
                    Net migration peaked at <b>{int(num(netPeak.net))}</b> in the {yearTo(netPeak.period)}. In the {yearTo(netLast.period)} it was <b>{int(num(netLast.net))}</b>,
                    with {int(num(netLast.imm))} people arriving and {int(num(netLast.emi))} leaving.
                  </Takeaway>
                ) : null}
                <p className="mt-2 text-xs text-muted-foreground">The latest points are provisional and are usually revised in later releases.</p>
              </Card>
            )}

            <div className="grid gap-8 lg:grid-cols-2">
              {/* ---------- by nationality ---------- */}
              {netLast && (
                <Card id="by-nationality" title="Net Migration by Nationality" sub={"In the " + yearTo(netLast.period)}
                  spec={() => ({ id: "by-nationality", title: "Net Migration by Nationality", headline: `Net migration was ${int(num(netLast.net))} in the ${yearTo(netLast.period)}`, date: tidyYE(netLast.period), subtitle: "Arriving to live in the UK minus leaving, by nationality", table: { head: ["Nationality", "Net migration"], rows: [["Non-EU nationals", int(num(netLast.nNon))], ["EU nationals", int(num(netLast.nEu))], ["British nationals", int(num(netLast.nBrit))], ["All", int(num(netLast.net))]], hi: 3, align: ["left", "right"] }, source: "ONS", status: "Long-term international migration, provisional" + (onsWhen ? " · " + onsWhen : ""), foot: "Source: ONS" })}
                  source="ONS" href={ONS}>
                  {(() => {
                    const rows = [
                      { label: "Non-EU nationals", v: num(netLast.nNon) ?? 0, color: C.green },
                      { label: "EU nationals", v: num(netLast.nEu) ?? 0, color: C.sage },
                      { label: "British nationals", v: num(netLast.nBrit) ?? 0, color: C.brass },
                    ];
                    const max = Math.max(...rows.map((r) => Math.abs(r.v)), 1);
                    return (
                      <div className="space-y-4 rounded-2xl p-4" style={{ background: C.cream }}>
                        {rows.map((r) => (
                          <div key={r.label}>
                            <div className="flex items-baseline justify-between text-[15px]">
                              <span>{r.label}</span>
                              <b className="tabular-nums">{r.v > 0 ? "+" : r.v < 0 ? "−" : ""}{int(Math.abs(r.v))}</b>
                            </div>
                            <div className="relative mt-1.5 h-3 rounded-full" style={{ background: "var(--c-raised)" }}>
                              <span className="absolute top-[-3px] h-[18px] w-px" style={{ left: "50%", background: C.stone }} />
                              <span className="absolute top-0 h-3 rounded-full" style={{ background: r.color, width: `${(Math.abs(r.v) / max) * 50}%`, left: r.v >= 0 ? "50%" : `${50 - (Math.abs(r.v) / max) * 50}%` }} />
                            </div>
                          </div>
                        ))}
                        <div className="flex justify-between text-[11px] text-muted-foreground"><span>More leaving</span><span>More arriving</span></div>
                      </div>
                    );
                  })()}
                  <Takeaway>
                    More British and EU nationals left the UK than arrived. The overall rise comes from non-EU nationals, with {int(num(netLast.nNon))} more arriving than leaving.
                  </Takeaway>
                </Card>
              )}

              {/* ---------- why people come ---------- */}
              {reasonLast && (
                <Card id="why-people-come" title="Why People Come" sub={"Non-EU nationals arriving to live here, by main reason, " + yearTo(reasonLast.period)}
                  spec={() => ({ id: "why-people-come", title: "Why People Come", headline: reasonRows[0] ? `${int(reasonRows[0].value)} non-EU nationals came to live in the UK mainly for ${RNAME[reasonRows[0].key].toLowerCase()} in the ${yearTo(reasonLast.period)}` : undefined, date: tidyYE(reasonLast.period), subtitle: "Non-EU nationals arriving to live here, by main reason, including dependants", bars: reasonRows.map((r, i) => ({ label: RNAME[r.key], value: r.value, text: int(r.value) + " (" + Math.round((r.value / (reasonTotal || 1)) * 100) + "%)", hi: i === 0 })), source: "ONS", status: "Long-term international migration, provisional" + (onsWhen ? " · " + onsWhen : ""), foot: "Source: ONS" })}
                  source="ONS" href={ONS}>
                  <p className="text-4xl font-extrabold tracking-tight tabular-nums">{int(reasonTotal)}</p>
                  <p className="text-sm text-muted-foreground">non-EU nationals arrived</p>
                  <StackBar parts={reasonRows.map((r) => ({ value: r.value, color: RCOL[r.key] }))} />
                  <Ledger head={reasonYearBefore ? "Year before" : undefined} rows={reasonRows.map((r) => ({
                    label: RNAME[r.key], color: RCOL[r.key],
                    value: `${int(r.value)} · ${Math.round((r.value / (reasonTotal || 1)) * 100)}%`,
                    extra: r.before !== null && r.before !== undefined ? short(r.before) : undefined,
                  }))} />
                  <p className="mt-3 text-xs text-muted-foreground">Includes dependants (family members who come with a worker or student). Humanitarian schemes are the Ukraine, Hong Kong BN(O) and resettlement routes.</p>
                </Card>
              )}
            </div>

            <Fold title="More detail" sub="Visas granted, asylum claims and decisions, who claims asylum, and returns" ids={["visas", "asylum", "returns"]}>
            {/* ---------- visas ---------- */}
            {visaLast && (
              <Card id="visas" title="Visas Granted" sub="Entry visas granted to people coming from abroad, by type. Visitor visas are counted separately."
                spec={() => ({ id: "visas", title: "Visas Granted", headline: `${int(num(visaLast.study))} study visas and ${int(num(visaLast.work))} work visas were granted in the ${yearTo(visaLast.period)}`, date: String(visaLast.period).replace(/^Year ending /, "Year to "), subtitle: "Entry visas granted to people coming from abroad, by type", bars: ([["Study", visaLast.study], ["Work", visaLast.work], ["Family", visaLast.family], ["Ukraine schemes", visaLast.ukr], ["BN(O)", visaLast.bno]] as [string, any][]).filter(([, v]) => num(v) !== null).map(([label, v], i) => ({ label, value: num(v) as number, text: int(num(v)), hi: i === 0 })), source: "Home Office", status: "Immigration system statistics" + (hoWhen ? " · " + hoWhen : ""), foot: "Source: Home Office" })}
                source={"Home Office, immigration system statistics" + (hoWhen ? " · " + hoWhen : "")} href={HO} accent={C.brass}>
                <div className="grid gap-3 sm:grid-cols-3">
                  {([["work", "Work"], ["study", "Study"], ["family", "Family"]] as const).map(([key, label], i) => (
                    <div key={key} className="rounded-2xl p-4" style={{ background: i === 0 ? C.green : C.cream }}>
                      <p className="text-[12px]" style={{ color: i === 0 ? "var(--c-raised)" : C.muted }}>{label} visas, {yearTo(visaLast.period)}</p>
                      <p className="mt-1 text-[28px] font-extrabold tracking-tight tabular-nums" style={{ color: i === 0 ? "var(--c-card)" : C.ink }}>{int(num(visaLast[key]))}</p>
                      {visaPrev ? (
                        <p className="text-[12px] font-semibold" style={{ color: i === 0 ? "var(--c-card)" : C.ink }}>
                          {(num(visaLast[key]) ?? 0) < (num(visaPrev[key]) ?? 0) ? "▼" : "▲"} {Math.abs(Math.round((((num(visaLast[key]) ?? 0) - (num(visaPrev[key]) ?? 0)) / (num(visaPrev[key]) || 1)) * 100))}% on the year before
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
                <div className="mt-4">
                  <LineChartSvg ariaLabel="Work, study and family visas granted each year since 2014" fmt={int} zero
                    labels={visaChart.map((r: any) => (/^\d{4}$/.test(String(r.period)) ? String(r.period) : tidyYE(String(r.period))))}
                    lines={[
                      { name: "Study", color: C.green, pts: visaChart.map((r: any) => num(r.study)) },
                      { name: "Work", color: C.ink, pts: visaChart.map((r: any) => num(r.work)) },
                      { name: "Family", color: C.brass, pts: visaChart.map((r: any) => num(r.family)) },
                    ]} />
                </div>
                {visaYears.length ? (() => {
                  const pk = visaYears.reduce((b: any, r: any) => ((num(r.work) ?? 0) > (num(b.work) ?? 0) ? r : b), visaYears[0]);
                  return <Takeaway>Work visas peaked at <b>{int(num(pk.work))}</b> in {pk.period}. In the {yearTo(visaLast.period)} there were <b>{int(num(visaLast.work))}</b>.</Takeaway>;
                })() : null}
                <p className="mt-2 text-xs text-muted-foreground">Includes main applicants and their dependants. A visa granted is not the same as a person arriving: some never travel, and some stay less than a year. The last point is the latest 12 months.</p>
              </Card>
            )}

            {/* ---------- asylum ---------- */}
            {asyLast && (
              <Card id="asylum" title="Asylum" sub="People claiming asylum in the UK, decisions on their claims, and support while they wait"
                spec={() => ({ id: "asylum", title: "Asylum", headline: `${int(num(asyLast.claims))} people claimed asylum in the UK in the ${yearTo(asyLast.period)}`, date: String(asyLast.period).replace(/^Year ending /, "Year to "), figure: int(num(asyLast.claims)), figureNote: (num(asyLast.rate) ?? "–") + "% of first decisions were grants", change: num(asyPrev?.claims) !== null && num(asyLast.claims) !== null ? ((num(asyLast.claims) as number) < (num(asyPrev?.claims) as number) ? "▼ Down " : "▲ Up ") + int(Math.abs((num(asyLast.claims) as number) - (num(asyPrev?.claims) as number))) + " on the year before" : undefined, spark: asyYears.map((r: any) => ({ x: Number(r.period), y: num(r.claims) as number })).filter((p: any) => p.y !== null), sparkLabel: "Claims each year", sparkFmt: sShort, sparkXFmt: (x: number) => String(x), source: "Home Office", status: "Immigration system statistics" + (hoWhen ? " · " + hoWhen : ""), foot: "Source: Home Office" })}
                source={"Home Office, immigration system statistics" + (hoWhen ? " · " + hoWhen : "")} href={HO} accent={C.brass}>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { label: "People claiming asylum", v: int(num(asyLast.claims)), now: num(asyLast.claims), was: num(asyPrev?.claims), when: yearTo(asyLast.period) },
                    { label: "Granted at first decision", v: (num(asyLast.rate) ?? "–") + "%", now: null, was: null, when: `${int(num(asyLast.grants))} people granted, ${int(num(asyLast.refusals))} refused` },
                    { label: "Waiting for a First Decision", v: int(num(asyLast.awaiting)), now: num(asyLast.awaiting), was: num(asyPrev?.awaiting), when: "at the end of " + String(asyLast.period).replace(/^Year ending /, "") },
                    { label: "Housed in hotels", v: int(num(asyLast.hotels)), now: num(asyLast.hotels), was: num(asyPrev?.hotels), when: `of ${int(num(asyLast.support))} on Home Office support` },
                  ].map((t, i) => (
                    <div key={t.label} className="rounded-2xl p-4" style={{ background: i === 0 ? C.green : C.cream }}>
                      <p className="text-[12px]" style={{ color: i === 0 ? "var(--c-raised)" : C.muted }}>{t.label}</p>
                      <p className="mt-1 text-[28px] font-extrabold tracking-tight tabular-nums" style={{ color: i === 0 ? "var(--c-card)" : C.ink }}>{t.v}</p>
                      <p className="text-[12px]" style={{ color: i === 0 ? "var(--c-raised)" : C.muted }}>{t.when}</p>
                      {t.now !== null && t.was !== null && t.was ? (
                        <p className="mt-1 text-[12px] font-semibold" style={{ color: i === 0 ? "var(--c-card)" : C.ink }}>
                          {t.now < t.was ? "▼" : "▲"} {Math.abs(Math.round(((t.now - t.was) / t.was) * 100))}% on a year earlier
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
                <h3 className="mb-2 mt-6 text-[15px] font-bold">People Claiming Asylum Each Year</h3>
                <Columns fmt={int} items={[...asyYears, asyLast].map((r: any, i, arr) => ({ label: /^\d{4}$/.test(String(r.period)) ? "'" + String(r.period).slice(2) : "YE Jun", value: num(r.claims) ?? 0, hi: i === arr.length - 1 }))} />
                <p className="mt-1.5 text-xs text-muted-foreground">Calendar years from 2010, then the latest 12 months (lighter green). Main applicants and dependants.</p>
                <h3 className="mb-2 mt-6 text-[15px] font-bold">Waiting for a First Decision</h3>
                <LineChartSvg ariaLabel="People waiting for an initial asylum decision at the end of each year" fmt={int} zero
                  labels={asyChart.map((r: any) => (/^\d{4}$/.test(String(r.period)) ? String(r.period) : tidyYE(String(r.period))))}
                  lines={[{ name: "Waiting for a First Decision", color: C.green, pts: asyChart.map((r: any) => num(r.awaiting)) }]} />
                {(() => {
                  const pk = d.asylum.reduce((b: any, r: any) => ((num(r.awaiting) ?? 0) > (num(b.awaiting) ?? 0) ? r : b), d.asylum[0]);
                  return <Takeaway>The number waiting peaked at <b>{int(num(pk.awaiting))}</b> at the end of {String(pk.period).replace(/^Year ending /, "")}. At the end of {String(asyLast.period).replace(/^Year ending /, "")} it was <b>{int(num(asyLast.awaiting))}</b>.</Takeaway>;
                })()}

                <p className="mt-3 text-xs text-muted-foreground">The grant rate is the share of first decisions that gave protection or another form of leave. Many refused claims go to appeal, and some are later allowed. Hotel and support figures are at the end of the period.</p>
              </Card>
            )}

            {/* ---------- who claims asylum ---------- */}
            {asyLast && d.nat.length > 0 && (
              <Card id="asylum-nationalities" title="Who Claims Asylum" sub={"The ten largest nationalities claiming asylum in the UK, " + yearTo(asyLast.period)}
                spec={() => ({ id: "asylum-nationalities", title: "Who Claims Asylum", headline: `${int(num(d.nat[0].claims))} asylum claims were made by ${d.nat[0].name} nationals, the most of any nationality, in the ${yearTo(asyLast.period)}`, date: String(asyLast.period).replace(/^Year ending /, "Year to "), subtitle: "Claims by nationality, and the share granted at first decision", bars: d.nat.slice(0, 10).map((r: any, i: number) => ({ label: String(r.name), value: num(r.claims) ?? 0, text: int(num(r.claims)) + " · " + (num(r.rate) ?? "–") + "% granted", hi: i === 0 })), source: "Home Office", status: "Immigration system statistics" + (hoWhen ? " · " + hoWhen : ""), foot: "Source: Home Office" })}
                source={"Home Office, immigration system statistics" + (hoWhen ? " · " + hoWhen : "")} href={HO} accent={C.brass}>
                  <>
                    <div className="overflow-hidden rounded-2xl" style={{ background: C.cream }}>
                      <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <span>Nationality</span><span className="text-right">Claims</span><span className="w-28 text-right sm:w-40">Granted at first decision</span>
                      </div>
                      {d.nat.map((r: any, i: number) => {
                        const rate = num(r.rate) ?? 0;
                        return (
                          <div key={r.name} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 border-t px-4 py-2.5 text-[14px]" style={{ borderColor: C.line, background: i % 2 ? "transparent" : "var(--c-on-ink-50)" }}>
                            <span className="truncate">{r.name}</span>
                            <b className="text-right tabular-nums">{int(num(r.claims))}</b>
                            <span className="flex w-28 items-center justify-end gap-2 sm:w-40">
                              <span className="hidden h-2 flex-1 rounded-full sm:block" style={{ background: "var(--c-raised)" }}>
                                <span className="block h-2 rounded-full" style={{ width: `${rate}%`, background: C.green }} />
                              </span>
                              <span className="w-10 text-right tabular-nums">{rate}%</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                <p className="mt-3 text-xs text-muted-foreground">Main applicants and dependants. The grant rate is the share of first decisions on claims from that nationality that gave protection or another form of leave; many refused claims go to appeal.</p>
              </Card>
            )}

            {/* ---------- returns ---------- */}
            {retLast && (
              <Card id="returns" title="Returns from the UK" sub="People made to leave (enforced) or who left with Home Office help or knowledge (voluntary)"
                spec={() => ({ id: "returns", title: "Returns from the UK", headline: `${int(num(retLast.enforced))} enforced and ${int(num(retLast.voluntary))} voluntary returns in the ${yearTo(String(retLast.period))}`, date: String(retLast.period).replace(/^Year ending /, "Year to "), subtitle: "People made to leave (enforced) or who left with Home Office help or knowledge (voluntary)", bars: [{ label: "Voluntary returns", value: num(retLast.voluntary) as number, text: int(num(retLast.voluntary)) }, { label: "Enforced returns", value: num(retLast.enforced) as number, text: int(num(retLast.enforced)), hi: true }, { label: "Refused entry, then left", value: num(retLast.refused) as number, text: int(num(retLast.refused)) }].filter((b) => b.value !== null && b.value !== undefined), source: "Home Office", status: "Immigration system statistics" + (hoWhen ? " · " + hoWhen : ""), foot: "Source: Home Office" })}
                source={"Home Office, immigration system statistics" + (hoWhen ? " · " + hoWhen : "")} href={HO} accent={C.brass}>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { label: "Enforced returns", v: num(retLast.enforced), was: num(retPrev?.enforced), color: C.green },
                    { label: "Voluntary returns", v: num(retLast.voluntary), was: num(retPrev?.voluntary), color: C.brass },
                    { label: "Refused entry at the border, then left", v: num(retLast.refused), was: num(retPrev?.refused), color: C.stone },
                  ].map((t) => (
                    <div key={t.label} className="rounded-2xl p-4" style={{ background: C.cream }}>
                      <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: t.color }} />{t.label}</p>
                      <p className="mt-1 text-[28px] font-extrabold tracking-tight tabular-nums">{int(t.v)}</p>
                      <p className="text-[12px] text-muted-foreground">{yearTo(String(retLast.period))}</p>
                      {t.v !== null && t.was ? <p className="mt-1 text-[12px] font-semibold">{t.v < t.was ? "▼" : "▲"} {Math.abs(Math.round(((t.v - t.was) / t.was) * 100))}% on a year earlier</p> : null}
                    </div>
                  ))}
                </div>
                <h3 className="mb-2 mt-6 text-[15px] font-bold">Enforced and Voluntary Returns Each Year</h3>
                <Columns fmt={int} stack items={retYears.map((r: any) => {
                  const e = num(r.enforced) ?? 0, v = num(r.voluntary) ?? 0;
                  return { label: "'" + String(r.period).slice(2), value: e + v, parts: [{ value: e, color: C.green }, { value: v, color: C.brass }] };
                })} />
                <p className="mt-1.5 flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: C.green }} />Enforced</span>
                  <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: C.brass }} />Voluntary</span>
                  <span>Recent years are provisional.</span>
                </p>
              </Card>
            )}

            </Fold>

            {/* ---------- small boats link ---------- */}
            <a href="/small-boat-channel-crossings" className="flex items-center gap-4 rounded-[22px] p-5 shadow-sm transition hover:opacity-95" style={{ background: "var(--c-signal)" }}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: "rgba(31,36,33,0.1)" }}><Sailboat className="h-6 w-6" style={{ color: C.ink }} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-extrabold" style={{ color: C.ink }}>Small Boat Crossings, Day by Day</span>
                <span className="block text-sm" style={{ color: "#3E423E" }}>The latest Channel crossings, updated every day from the Home Office.</span>
              </span>
              <span className="text-2xl" style={{ color: C.ink }}>›</span>
            </a>

            <a href="/foreign-nationals-and-crime" className="flex items-center gap-4 rounded-[22px] bg-white p-5 md:p-6 no-underline" style={{ border: "1px solid var(--c-raised)", color: C.ink }}>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-extrabold">Foreign Nationals and Crime</span>
                <span className="block text-sm" style={{ color: "#3E423E" }}>Foreign nationals in prison, cautions and convictions, and offenders returned from the UK, with what the figures do and do not show.</span>
              </span>
              <span className="text-2xl" style={{ color: C.ink }}>›</span>
            </a>

            {/* ---------- about these figures ---------- */}
            <section className="rounded-[22px] p-5 md:p-6" style={{ background: C.cream }}>
              <h2 className="text-lg font-bold">About These Figures</h2>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed">
                <li><b>Net migration</b> is the number of people who moved to the UK to live for at least a year, minus the number who moved away. The ONS estimates it from Home Office visa records and tax and benefit data; the latest figures are provisional and are revised as more data comes in.</li>
                <li><b>Visas Granted</b> count permissions to come, not people arriving. One person can hold more than one visa in a year, and some never travel.</li>
                <li><b>Asylum</b> figures count people (main applicants and dependants). The Home Office publishes them every three months, about two months after each quarter ends.</li>
                <li>Civic 10 Downing Street is independent and is not a government service. The figures are shown as published, without comment on whether they are high or low.</li>
              </ul>
              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                <a href={ONS} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold underline-offset-2 hover:underline" style={{ color: C.green }}>ONS: long-term international migration <ExternalLink className="h-3.5 w-3.5" /></a>
                <a href={HO} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold underline-offset-2 hover:underline" style={{ color: C.green }}>Home Office: immigration system statistics <ExternalLink className="h-3.5 w-3.5" /></a>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">Words on this page, explained in the <a href="/glossary" className="underline underline-offset-2" style={{ color: C.green }}>Glossary</a>: <a href="/glossary#net-migration" className="underline underline-offset-2" style={{ color: C.green }}>net migration</a> · <a href="/glossary#provisional" className="underline underline-offset-2" style={{ color: C.green }}>provisional</a> · <a href="/glossary#revision" className="underline underline-offset-2" style={{ color: C.green }}>revisions</a> · <a href="/glossary#asylum-seeker" className="underline underline-offset-2" style={{ color: C.green }}>asylum seeker and refugee</a> · <a href="/glossary#returns" className="underline underline-offset-2" style={{ color: C.green }}>returns</a> · <a href="/glossary#small-boat-arrivals" className="underline underline-offset-2" style={{ color: C.green }}>small boat arrivals</a> · <a href="/glossary#estimate" className="underline underline-offset-2" style={{ color: C.green }}>estimates</a>.</p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
