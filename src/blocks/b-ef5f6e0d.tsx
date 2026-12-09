import { useRecords, q, datasource } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Search, ChevronDown, Info, Share2, Link2, Image as ImageIcon } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

const ds = datasource.define({ cy: "cy", cs: "cs", sy: "sy", dy: "dy", ty: "ty" });

const cySel = q.select({
  country: "Country",
  region: "Region",
  y2017: "2017",
  y2018: "2018",
  y2019: "2019",
  y2020: "2020",
  y2021: "2021",
  y2022: "2022",
  y2023: "2023",
  y2024: "2024",
  y2025: "2025",
});
const csSel = q.select({
  country: "Country",
  debt: "Action Relating to Debt",
  admin: "Administrative Costs of Donors",
  commodity: "Commodity and General Programme Assistance",
  infra: "Economic Infrastructure and Services",
  edu: "Education",
  gov: "Government and Civil Society",
  health: "Health",
  human: "Humanitarian Aid",
  multi: "Multisector / Cross-Cutting",
  social: "Other Social Infrastructure and Services",
  prod: "Production Sectors",
  redacted: "Redacted",
  refugees: "Refugees in Donor Countries",
  unalloc: "Unallocated / Unspecified",
  water: "Water Supply and Sanitation",
});
const sySel = q.select({ year: "Year", sector: "Sector", amt: "Amount (£m)" });
const dySel = q.select({ year: "Year", dept: "Department", amt: "Amount (£m)" });
const tySel = q.select({ year: "Year", type: "Type", amt: "Amount (£m)" });

const YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];

const GREEN = "var(--c-ink)";
const CHARCOAL = "var(--c-ink)";
const SAGE = "var(--c-s2)";
const LSAGE = "var(--c-comp)";
const STONE = "var(--c-comp)";
const PAL = [GREEN, CHARCOAL, SAGE, LSAGE, STONE];
const topBar = (c: string) => ({ borderTop: "4px solid " + c });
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
const SHARE_TOPIC = "Foreign aid";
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

const SECTORS: { key: string; label: string; note: string }[] = [
  { key: "human", label: "Humanitarian Aid", note: "Emergency food, shelter, medical help and protection after wars, disasters and displacement." },
  { key: "health", label: "Health", note: "Health services, disease control, vaccines and health systems." },
  { key: "gov", label: "Government and Civil Society", note: "Governance, justice, elections, public finance, human rights and conflict prevention." },
  { key: "multi", label: "Multisector / Cross-Cutting", note: "Programmes that span several purposes, such as climate, environment, women and girls, and research." },
  { key: "infra", label: "Economic Infrastructure and Services", note: "Energy, transport, communications, banking and business services." },
  { key: "edu", label: "Education", note: "Schools, teachers, training and learning." },
  { key: "prod", label: "Production Sectors", note: "Agriculture, fishing, forestry, industry, mining, trade and tourism." },
  { key: "social", label: "Other Social Infrastructure and Services", note: "Social protection, housing, culture and other social services." },
  { key: "water", label: "Water Supply and Sanitation", note: "Clean water, toilets and hygiene." },
  { key: "commodity", label: "Commodity and General Programme Assistance", note: "Direct support to government budgets and imports of food or goods." },
  { key: "debt", label: "Action Relating to Debt", note: "Debt relief and restructuring." },
  { key: "refugees", label: "Refugees in Donor Countries", note: "Costs of supporting refugees and asylum seekers in the UK, mainly in their first year here. Counted as aid under international (OECD) rules, but the money is spent in the UK." },
  { key: "admin", label: "Administrative Costs of Donors", note: "Running costs of the departments that deliver aid." },
  { key: "unalloc", label: "Unallocated / Unspecified", note: "Includes core payments to multilateral organisations such as the World Bank and UN agencies. They pool money from many countries, so it cannot be traced to one purpose." },
  { key: "redacted", label: "Redacted (Afghanistan detail)", note: "Detail withheld in the official data for security reasons; a small adjustment." },
];
const SECTOR_NOTE: Record<string, string> = Object.fromEntries(SECTORS.map((s) => [s.label, s.note]));
const SECTOR_LABEL: Record<string, string> = { Redacted: "Redacted (Afghanistan detail)" };

const DEPT_SHORT: Record<string, string> = {
  "Foreign Commonwealth & Development Office": "Foreign, Commonwealth & Development Office (FCDO)",
  "Conflict, Stability and Security Fund (CSSF)": "Conflict, Stability and Security Fund",
  "Department for Business, Energy and Industrial Strategy": "Business, Energy & Industrial Strategy (BEIS)",
  "Department for Energy Security and Net Zero": "Energy Security & Net Zero (DESNZ)",
  "Department for Health and Social Care": "Health & Social Care (DHSC)",
  "Department for Science, Innovation and Technology": "Science, Innovation & Technology (DSIT)",
  "Department for Environment Food and Rural Affairs": "Environment, Food & Rural Affairs (Defra)",
  "Department for Education": "Education (DfE)",
  "Department for Work and Pensions": "Work & Pensions (DWP)",
  "Department for International Trade": "International Trade (DIT)",
  "Department for Digital, Culture, Media and Sports": "Digital, Culture, Media & Sport (DCMS)",
  "Ministry of Housing, Communities and Local Government": "Housing, Communities & Local Government",
  "Export Credit Guarantee Department": "UK Export Finance (ECGD)",
  "IMF Poverty Reduction and Growth Trust (PRGT)": "IMF Poverty Reduction & Growth Trust",
  "Non-FCDO EC Attribution": "Share of EU aid (before Brexit)",
  "Other IDRC": "Other (International Development Research Centre)",
  "Gift Aid": "Gift Aid on charity donations",
};

const nf = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const fm = (n: number) => {
  const a = Math.abs(n);
  const s = n < 0 ? "-" : "";
  if (a >= 1000) return s + "£" + (a / 1000).toFixed(a >= 10000 ? 1 : 2) + "bn";
  if (a >= 10) return s + "£" + nf.format(Math.round(a)) + "m";
  return s + "£" + a.toFixed(1) + "m";
};
const pct = (n: number, d: number) => (d ? ((n / d) * 100).toFixed(1) + "%" : "–");

function toNum(v: unknown): number {
  if (v === null || v === undefined || v === "") return 0;
  if (typeof v === "number") return isNaN(v) ? 0 : v;
  const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ""));
  return isNaN(n) ? 0 : n;
}

const kindOf = (name: string) =>
  name === "Developing countries, unspecified" ? "unspecified" : /regional|unspecified/i.test(name) ? "regional" : "country";

const SITE_PATH = "civic10ds.co.uk/international-aid-overseas-spend";
// The small site tag on each card was removed; share images carry the brand instead.
function Brand(_: { short?: boolean }) {
  return null;
}
function CardHead({ title, share }: { title: string; share?: () => ShareSpec }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="flex items-center gap-1">
        <Brand />
        {share ? <div className="-my-2 -mr-2"><ShareMenu spec={share} /></div> : null}
      </div>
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
const SRC_URL = "https://www.gov.uk/government/statistics/statistics-on-international-development-final-uk-oda-spend-2025";
const SRC = (
  <>
    Source:{" "}
    <a href={SRC_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
      FCDO, Statistics on International Development: Final UK ODA Spend 2025
    </a>{" "}
    (net ODA, calendar years).
  </>
);
const LINK = "font-medium text-foreground underline underline-offset-2";

function SplitAid({ rows, total, year }: { rows: { sector: string; amt: number }[]; total: number; year: number }) {
  const [amount, setAmount] = useState(100);
  const [all, setAll] = useState(false);
  const list = rows.filter((r) => r.amt > 0).sort((a, b) => b.amt - a.amt);
  const shown = all ? list : list.slice(0, 6);
  const max = Math.max(0.01, ...list.map((r) => r.amt));
  const money = (v: number) => "£" + v.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm" style={topBar(GREEN)}>
      <CardHead title="Split your own amount" />
      <h4 className="mt-3 text-base font-semibold">Where every {money(amount).replace(".00", "")} of UK Aid Went in {year}</h4>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs text-muted-foreground">Amount:</span>
        {[10, 100, 1000].map((v) => (
          <button key={v} type="button" onClick={() => setAmount(v)} aria-pressed={v === amount} className={"rounded-full border px-3 py-1 text-xs font-medium tabular-nums transition-colors " + (v === amount ? "border-foreground bg-foreground text-background" : "bg-card text-muted-foreground hover:text-foreground")}>
            £{v.toLocaleString("en-GB")}
          </button>
        ))}
      </div>
      <ul className="mt-4 space-y-2.5">
        {shown.map((r) => (
          <li key={r.sector} className="grid grid-cols-[minmax(0,1fr)_5rem] items-center gap-3 text-sm">
            <div className="min-w-0">
              <span className="block truncate">{r.sector}</span>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full" style={{ width: (r.amt / max) * 100 + "%", backgroundColor: GREEN }} />
              </div>
            </div>
            <span className="text-right font-semibold tabular-nums">{money((amount * r.amt) / (total || 1))}</span>
          </li>
        ))}
      </ul>
      {list.length > 6 ? (
        <button type="button" onClick={() => setAll((a) => !a)} className="mt-3 text-sm font-medium underline underline-offset-2">
          {all ? "Show fewer" : `Show ${list.length - 6} more purposes`}
        </button>
      ) : null}
      <p className="mt-3 text-xs text-muted-foreground">Each amount is that purpose's share of all UK aid in {year}. Small negative adjustments (such as loan repayments) are left out, so amounts may not add to exactly {money(amount)}. {SRC}</p>
      <BrandStrip pad="p5s" />
    </div>
  );
}

type Place = { name: string; region: string; kind: string; by: Record<number, number> };
type Tab = "country" | "regional" | "all";

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Title", initialValue: "Where UK Aid Goes, and What It Is Spent On" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Subtitle",
    initialValue:
      "Every pound of UK Official Development Assistance (ODA), by country, purpose, year and government department. Official statistics, 2017 to 2025.",
  });
  const gniNow = useTextSetting({ name: "gni-now", label: "Share of national income, latest year", initialValue: "0.44%" });
  const gniPrev = useTextSetting({ name: "gni-prev", label: "Share of national income, previous year", initialValue: "0.50%" });
  const policy = useTextSetting({
    name: "policy-note",
    label: "Policy note",
    initialValue:
      "The Government has decided to reduce UK aid to 0.3% of national income (GNI) by 2027 to fund higher defence spending, so these figures are expected to fall further.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Source: Statistics on International Development: Final UK ODA Spend 2025 (FCDO, published 17 September 2026) and its project-level data for 2017 to 2025. Figures are net ODA spend in £ millions, calendar years, as published. 'Aid' here means ODA as defined by the OECD, which includes some money spent inside the UK (such as support for refugees). Spend shown against a region covers programmes for that region as a whole. Small countries receiving under £5m in 2025 are grouped in the sector breakdown. Totals may not add exactly because of rounding.",
  });

  const cyQ = useRecords({ from: ds.cy, select: cySel, count: 100 });
  const csQ = useRecords({ from: ds.cs, select: csSel, count: 100 });
  const syQ = useRecords({ from: ds.sy, select: sySel, count: 100 });
  const dyQ = useRecords({ from: ds.dy, select: dySel, count: 100 });
  const tyQ = useRecords({ from: ds.ty, select: tySel, count: 100 });

  useEffect(() => {
    [cyQ, csQ, syQ, dyQ, tyQ].forEach((r) => {
      if (r.hasNextPage && !r.isFetchingNextPage) r.fetchNextPage();
    });
  }, [cyQ.data, csQ.data, syQ.data, dyQ.data, tyQ.data, cyQ.hasNextPage, csQ.hasNextPage, syQ.hasNextPage, dyQ.hasNextPage, tyQ.hasNextPage]);

  const [year, setYear] = useState(2025);
  const [tab, setTab] = useState<Tab>("country");
  const [term, setTerm] = useState("");
  const [shown, setShown] = useState(15);
  const [open, setOpen] = useState<string | null>(null);
  const [deptShown, setDeptShown] = useState(8);

  useEffect(() => {
    setShown(15);
    setOpen(null);
  }, [tab, term, year]);

  const rowsOf = (r: any): any[] => (r.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);

  const places: Place[] = useMemo(
    () =>
      rowsOf(cyQ)
        .map((f: any) => {
          const name = String(f.country ?? "").trim();
          const by: Record<number, number> = {};
          YEARS.forEach((y) => (by[y] = toNum(f["y" + y])));
          return { name, region: String(f.region ?? "").trim(), kind: kindOf(name), by } as Place;
        })
        .filter((p: Place) => p.name),
    [cyQ.data]
  );

  const sectorRows = useMemo(
    () =>
      rowsOf(syQ).map((f: any) => ({
        year: toNum(f.year),
        sector: SECTOR_LABEL[String(f.sector ?? "").trim()] ?? String(f.sector ?? "").trim(),
        amt: toNum(f.amt),
      })),
    [syQ.data]
  );
  const deptRows = useMemo(
    () => rowsOf(dyQ).map((f: any) => ({ year: toNum(f.year), dept: String(f.dept ?? "").trim(), amt: toNum(f.amt) })),
    [dyQ.data]
  );
  const typeRows = useMemo(
    () => rowsOf(tyQ).map((f: any) => ({ year: toNum(f.year), type: String(f.type ?? "").trim(), amt: toNum(f.amt) })),
    [tyQ.data]
  );
  const csRows = useMemo(() => rowsOf(csQ), [csQ.data]);

  const totalOf = (y: number) => sectorRows.filter((r) => r.year === y).reduce((s, r) => s + r.amt, 0);
  const total = totalOf(year);
  const prevTotal = totalOf(year - 1);
  const change = prevTotal ? ((total - prevTotal) / prevTotal) * 100 : null;

  const yearPlaces = places.map((p) => ({ ...p, amt: p.by[year] ?? 0 }));
  const unspecified = yearPlaces.filter((p) => p.kind === "unspecified").reduce((s, p) => s + p.amt, 0);
  const named = yearPlaces.filter((p) => p.kind === "country").reduce((s, p) => s + p.amt, 0);
  const regionalTotal = yearPlaces.filter((p) => p.kind === "regional").reduce((s, p) => s + p.amt, 0);
  const countryCount = yearPlaces.filter((p) => p.kind === "country" && p.amt >= 0.05).length;
  const refugees = sectorRows.find((r) => r.year === year && r.sector === "Refugees in Donor Countries")?.amt ?? 0;
  const multi = typeRows.find((r) => r.year === year && r.type === "Multilateral")?.amt ?? 0;
  const topCountry = [...yearPlaces].filter((p) => p.kind === "country").sort((a, b) => b.amt - a.amt)[0];

  const regionTotals = useMemo(() => {
    const m: Record<string, number> = {};
    yearPlaces.forEach((p) => {
      if (p.kind === "unspecified") return;
      m[p.region || "Other"] = (m[p.region || "Other"] ?? 0) + p.amt;
    });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [places, year]);

  const list = useMemo(() => {
    const t = term.trim().toLowerCase();
    return yearPlaces
      .filter((p) => (tab === "all" ? p.kind !== "unspecified" : p.kind === tab))
      .filter((p) => !t || p.name.toLowerCase().includes(t) || p.region.toLowerCase().includes(t))
      .sort((a, b) => b.amt - a.amt);
  }, [places, year, tab, term]);

  const listMax = Math.max(1, ...list.map((p) => p.amt));
  const sectorsNow = sectorRows.filter((r) => r.year === year && Math.abs(r.amt) >= 0.05).sort((a, b) => b.amt - a.amt);
  const sectorMax = Math.max(1, ...sectorsNow.map((r) => r.amt));
  const depts = deptRows.filter((r) => r.year === year && r.amt >= 0.05).sort((a, b) => b.amt - a.amt);
  const deptMax = Math.max(1, ...depts.map((r) => r.amt));

  const trend = YEARS.map((y) => {
    const g = (t: string) => typeRows.find((r) => r.year === y && r.type === t)?.amt ?? 0;
    return { y, other: g("Other bilateral"), bim: g("Bi through Multi"), mul: g("Multilateral"), total: totalOf(y) };
  });
  const trendMax = Math.max(1, ...trend.map((t) => t.other + t.bim + t.mul));

  const loading = [cyQ, csQ, syQ, dyQ, tyQ].some((r) => r.status === "pending" || r.hasNextPage || r.isFetchingNextPage);
  const failed = [cyQ, csQ, syQ, dyQ, tyQ].some((r) => r.status === "error");

  const cards = [
    {
      l: "Total UK aid",
      v: fm(total),
      s: change === null ? "Official ODA spend" : (change < 0 ? "Down " : "Up ") + Math.abs(change).toFixed(1) + "% on " + (year - 1),
    },
    year === 2025
      ? { l: "Share of national income", v: gniNow, s: gniPrev + " in 2024" }
      : { l: "Recipient countries", v: String(countryCount), s: "Named countries receiving aid" },
    { l: "Traced to a named country", v: pct(named, total), s: fm(named) + " of " + fm(total) },
    { l: "Spent on refugees in the UK", v: fm(refugees), s: pct(refugees, total) + " of all aid; spent inside the UK" },
    { l: "Paid through multilateral bodies", v: fm(multi), s: pct(multi, total) + " (World Bank, UN, etc.)" },
  ];

  const AID_SRC = "Source: FCDO · Final UK ODA Spend 2025, published 17 Sep 2026 · Official statistics";
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const BAR_N = 10;
  const bars10 = (id: string, t: string, sub: string, rows: { label: string; value: number; text: string; hi?: boolean }[], more?: (n: number) => string, headline?: string) => (): ShareSpec => ({
    id,
    title: t,
    topic: "Foreign aid",
    date: String(year),
    headline: rows.length ? headline : undefined,
    subtitle: sub + (rows.length > BAR_N ? ". " + (more ? more(BAR_N) : "The top " + BAR_N + " of " + rows.length + " shown") : ""),
    bars: rows.slice(0, BAR_N),
    foot: AID_SRC,
  });
  const cardHeadline = (l: string): string | undefined => {
    if (!total) return undefined;
    if (l === "Total UK aid") return `The UK spent ${fm(total)} on aid in ${year}` + (change === null ? "" : `, ${change < 0 ? "down" : "up"} ${Math.abs(change).toFixed(1)}% on ${year - 1}`);
    if (l === "Share of national income") return gniNow ? `UK aid was ${gniNow} of national income in ${year}` : undefined;
    if (l === "Recipient countries") return `${countryCount} named countries received UK aid in ${year}`;
    if (l === "Traced to a named country") return `${pct(named, total)} of UK aid in ${year} can be traced to a named country`;
    if (l === "Spent on refugees in the UK") return `${fm(refugees)} of UK aid in ${year} was spent on refugees in the UK`;
    if (l === "Paid through multilateral bodies") return `${fm(multi)} of UK aid in ${year} was paid through multilateral bodies`;
    return undefined;
  };
  const specCard = (c: { l: string; v: string; s: string }): ShareSpec => ({
    id: slug(c.l),
    title: (/^Total UK aid$/.test(c.l) ? c.l : "UK aid: " + c.l.charAt(0).toLowerCase() + c.l.slice(1)) + ", " + year,
    topic: "Foreign aid",
    date: String(year),
    headline: cardHeadline(c.l),
    subtitle: "Official Development Assistance (ODA), calendar year " + year,
    figure: c.v,
    change: c.l === "Total UK aid" && change !== null ? `${change < 0 ? "▼" : "▲"} ${Math.abs(change).toFixed(1)}% on ${year - 1}` : undefined,
    figureNote: c.l === "Total UK aid" ? undefined : c.s,
    foot: AID_SRC,
  });
  const WHERE: Record<string, string> = { "Named countries": "went to named countries", "Regional programmes": "went to regional programmes", "Not tied to a country": "was not tied to any one country" };
  const specWhere = (b: { l: string; v: number }): ShareSpec => ({
    id: slug(b.l),
    title: "UK aid, " + year + ": " + b.l.toLowerCase(),
    topic: "Foreign aid",
    date: String(year),
    headline: total && WHERE[b.l] ? `${fm(b.v)} of UK aid in ${year} (${pct(b.v, total)}) ${WHERE[b.l]}` : undefined,
    subtitle: "Where the money goes",
    figure: fm(b.v),
    figureNote: "Of " + fm(total) + " total UK aid (" + pct(b.v, total) + ").",
    foot: AID_SRC,
  });
  const listLabel = tab === "regional" ? "regional programme" : tab === "all" ? "country and region" : "country";
  const specList = bars10("by-country", "UK aid by " + listLabel + ", " + year, "Net ODA, calendar year" + (term.trim() ? ', matching "' + term.trim() + '"' : ""), list.map((p) => ({ label: p.name, value: p.amt, text: fm(p.amt) })), (n) => "The " + n + " largest of " + list.length + " shown", list[0] && !term.trim() ? `${list[0].name} received the most UK aid in ${year}, ${fm(list[0].amt)}` : undefined);
  const specRegions = bars10("by-region", "UK Aid by World Region, " + year, "Countries plus regional programmes. Excludes spend not tied to any place", regionTotals.map(([r, v]) => ({ label: r, value: v, text: fm(v) })), undefined, regionTotals[0] ? `${regionTotals[0][0]} received the most UK aid in ${year}, ${fm(regionTotals[0][1])}` : undefined);
  const specPurpose = bars10("by-purpose", "UK aid by purpose, " + year, "Total UK aid " + fm(total), sectorsNow.map((r) => ({ label: r.sector, value: r.amt, text: fm(r.amt) + " (" + pct(r.amt, total) + ")" })), (n) => "The " + n + " largest of " + sectorsNow.length + " purposes shown", sectorsNow[0] ? `${sectorsNow[0].sector} was the largest use of UK aid in ${year}, at ${fm(sectorsNow[0].amt)}` : undefined);
  const specTrend = (): ShareSpec => {
    const pts = trend.map((t, i) => ({ x: i, y: t.other + t.bim + t.mul }));
    const a = pts[0], z = pts[pts.length - 1];
    const ch = a && z && a.y ? ((z.y - a.y) / a.y) * 100 : null;
    return {
      id: "trend",
      title: "UK aid, " + YEARS[0] + " to " + YEARS[YEARS.length - 1],
      topic: "Foreign aid",
      date: YEARS[0] + " to " + YEARS[YEARS.length - 1],
      headline: z && z.y && ch !== null ? `UK aid was ${fm(z.y)} in ${YEARS[YEARS.length - 1]}, ${ch < 0 ? "down" : "up"} ${Math.abs(ch).toFixed(0)}% since ${YEARS[0]}` : undefined,
      subtitle: "Total net ODA each year",
      xLabels: YEARS.map(String),
      yFmt: (v) => "£" + (v / 1000).toLocaleString("en-GB", { maximumFractionDigits: 1 }) + "bn",
      lines: [{ pts, color: GREEN, label: z ? fm(z.y) : "" }],
      foot: AID_SRC,
    };
  };
  const specDepts = bars10("by-department", "UK aid by department, " + year, "Total UK aid " + fm(total), depts.map((d) => ({ label: DEPT_SHORT[d.dept] ?? d.dept, value: d.amt, text: fm(d.amt) + " (" + pct(d.amt, total) + ")" })), (n) => "The " + n + " largest of " + depts.length + " bodies shown", depts[0] ? `${DEPT_SHORT[depts[0].dept] ?? depts[0].dept} spent the most UK aid in ${year}, ${fm(depts[0].amt)}` : undefined);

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
          <Eyebrow>Foreign aid</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
        </div>

        {failed && <p className="rounded-xl border p-6 text-center text-muted-foreground">The aid figures couldn't be loaded. Please refresh the page.</p>}
        {!failed && loading && <Skeleton className="h-96 rounded-2xl" />}

        {!failed && !loading && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Year</span>
              {YEARS.map((y) => (
                <button
                  key={y}
                  onClick={() => setYear(y)}
                  className={"rounded-full border px-3.5 py-1.5 text-sm tabular-nums transition-colors " + (year === y ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted")}
                >
                  {y}
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {cards.map((c, ci) => (
                <div key={c.l} data-share-id={slug(c.l)} className={"flex flex-col rounded-[22px] border bg-card p-4 shadow-sm" + (ci === 0 ? " c10-lead" : "")} style={topBar(GREEN)}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground lg:min-h-[2.6em]">{c.l}</p>
                    <div className="-my-2 -mr-2 shrink-0"><ShareMenu spec={() => specCard(c)} /></div>
                  </div>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-tight">{c.v}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground lg:min-h-[2.6em]">{c.s}</p>
                  <div className="mt-auto pt-3">
                    <BrandStrip pad="p4s" compact><div className="flex items-center justify-between gap-2 min-w-0">
                      <a href={SRC_URL} target="_blank" rel="noopener noreferrer" className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground">FCDO</a>
                    </div></BrandStrip>
                  </div>
                </div>
              ))}
            </div>

            {year === 2025 && (
              <div className="flex gap-3 rounded-[22px] border bg-muted/40 p-4 text-sm text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{policy}</p>
              </div>
            )}

            {/* WHERE IT GOES */}
            <section className="space-y-4">
              <div className="max-w-3xl">
                <h3 className="text-xl font-bold tracking-tight">Where the Money Goes in {year}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Only {pct(named, total)} of UK aid ({fm(named)}) can be traced to a single named country. A further {fm(regionalTotal)} goes to regional programmes, and {fm(unspecified)} ({pct(unspecified, total)}) is not tied to any one country: it covers refugee support in the UK, core payments to international bodies, running costs and global programmes.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { l: "Named countries", v: named },
                  { l: "Regional programmes", v: regionalTotal },
                  { l: "Not tied to a country", v: unspecified },
                ].map((b, bi) => (
                  <div key={b.l} data-share-id={slug(b.l)} className="flex flex-col rounded-[22px] border bg-card p-4" style={topBar(GREEN)}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 text-xs text-muted-foreground">{b.l}</p>
                      <div className="-my-2 -mr-2 shrink-0"><ShareMenu spec={() => specWhere(b)} /></div>
                    </div>
                    <p className="text-lg font-bold tabular-nums">{fm(b.v)}</p>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full" style={{ width: Math.max(0, (b.v / (total || 1)) * 100) + "%", backgroundColor: GREEN }} />
                    </div>
                    <BrandStrip pad="p4s" />
                  </div>
                ))}
              </div>

              {Math.abs(total - named - regionalTotal - unspecified) > 1 ? (
                <p className="text-xs text-muted-foreground">
                  These three add up to {fm(named + regionalTotal + unspecified)}. The remaining {fm(total - named - regionalTotal - unspecified)} of the {fm(total)} total is not broken down by place in the official data.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">These three add up to the full {fm(total)}.</p>
              )}

              <div data-share-id="by-region" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm" style={topBar(GREEN)}>
                <div className="mb-3"><CardHead title="By world region" share={specRegions} /></div>
                <h4 className="text-base font-semibold">UK Aid by World Region, {year}</h4>
                <p className="mb-3 text-xs text-muted-foreground">Countries plus regional programmes, {year}. Excludes spend not tied to any place.</p>
                <ol className="space-y-2">
                  {regionTotals.map(([r, v], ri) => (
                    <li key={r} className="grid grid-cols-[6rem_1fr_5rem] items-center gap-3 text-sm md:grid-cols-[8rem_1fr_6rem]">
                      <span className="truncate font-medium">{r}</span>
                      <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full" style={{ width: Math.max(0, (v / (regionTotals[0]?.[1] || 1)) * 100) + "%", backgroundColor: GREEN }} />
                      </div>
                      <span className="text-right font-semibold tabular-nums">{fm(v)}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-xs text-muted-foreground">{SRC}</p>
                <BrandStrip pad="p5s" />
              </div>

              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="flex gap-1 rounded-full border bg-card p-1 text-sm">
                  {([
                    ["country", "Countries"],
                    ["regional", "Regional programmes"],
                    ["all", "Both"],
                  ] as [Tab, string][]).map(([id, label]) => (
                    <button key={id} onClick={() => setTab(id)} className={"rounded-full px-3.5 py-1.5 " + (tab === id ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    placeholder="Search a country or region"
                    className="h-11 w-full rounded-full border bg-card pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>

              <div data-share-id="by-country" className="overflow-hidden rounded-[22px] border bg-card shadow-sm">
                <div className="border-b px-4 py-3">
                  <CardHead title={`UK aid by ${tab === "regional" ? "regional programme" : tab === "all" ? "country and region" : "country"}, ${year}`} share={specList} />
                </div>
                <ul>
                  {list.slice(0, shown).map((p, i) => {
                    const isOpen = open === p.name;
                    const cs = csRows.find((r: any) => String(r.country ?? "").trim() === p.name);
                    const trendMaxP = Math.max(0.01, ...YEARS.map((y) => p.by[y] ?? 0));
                    const parts = cs
                      ? SECTORS.map((s) => ({ ...s, v: toNum((cs as any)[s.key]) }))
                          .filter((s) => Math.abs(s.v) >= 0.05)
                          .sort((a, b) => b.v - a.v)
                      : [];
                    const partMax = Math.max(0.01, ...parts.map((s) => s.v));
                    return (
                      <Fragment key={p.name}>
                        <li>
                          <button onClick={() => setOpen(isOpen ? null : p.name)} className="grid w-full grid-cols-[1.5rem_minmax(0,1fr)_5.5rem_1rem] items-center gap-3 border-b px-4 py-3 text-left text-sm hover:bg-muted/30 md:grid-cols-[1.5rem_13rem_1fr_6rem_1rem]">
                            <span className="text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                            <span className="min-w-0">
                              <span className="block truncate font-medium">{p.name}</span>
                              <span className="block text-xs text-muted-foreground">{p.region}</span>
                            </span>
                            <div className="hidden h-2.5 overflow-hidden rounded-full bg-muted md:block">
                              <div className="h-full rounded-full" style={{ width: Math.max(Math.max(0, p.amt) / listMax * 100, p.amt > 0 ? 1.5 : 0) + "%", backgroundColor: GREEN }} />
                            </div>
                            <span className="text-right font-semibold tabular-nums">{fm(p.amt)}</span>
                            <ChevronDown className={"h-4 w-4 text-muted-foreground transition-transform " + (isOpen ? "rotate-180" : "")} />
                          </button>
                        </li>
                        {isOpen && (
                          <li className="border-b bg-muted/20 px-4 py-4">
                            <div className="grid gap-6 md:grid-cols-2">
                              <div>
                                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Spend each year</p>
                                <div className="flex h-28 items-end gap-1.5">
                                  {YEARS.map((y) => (
                                    <div key={y} className="flex flex-1 flex-col items-center justify-end gap-1">
                                      <span className="text-[10px] tabular-nums text-muted-foreground">{fm(p.by[y] ?? 0).replace("£", "")}</span>
                                      <div className={"w-full rounded-t " + (y === year ? "bg-primary" : "bg-primary/35")} style={{ height: Math.max(2, (Math.max(0, p.by[y] ?? 0) / trendMaxP) * 72) + "px" }} />
                                      <span className="text-[10px] text-muted-foreground">{String(y).slice(2)}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <div>
                                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">What it was spent on in 2025</p>
                                {parts.length === 0 ? (
                                  <p className="text-sm text-muted-foreground">A purpose breakdown is shown for places receiving £5m or more in 2025.</p>
                                ) : (
                                  <ul className="space-y-1.5">
                                    {parts.map((s) => (
                                      <li key={s.key} className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-3 text-sm" title={s.note}>
                                        <div>
                                          <div className="flex justify-between gap-2">
                                            <span className="truncate">{s.label}</span>
                                          </div>
                                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                                            <div className="h-full rounded-full bg-primary/70" style={{ width: Math.max(0, (s.v / partMax) * 100) + "%" }} />
                                          </div>
                                        </div>
                                        <span className="text-right font-medium tabular-nums">{fm(s.v)}</span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </div>
                          </li>
                        )}
                      </Fragment>
                    );
                  })}
                  {list.length === 0 && <li className="px-4 py-10 text-center text-muted-foreground">Nothing matches your search.</li>}
                </ul>
                {list.length > shown ? (
                  <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-muted-foreground">
                    <span>
                      Showing {shown} of {list.length}
                    </span>
                    <Button variant="outline" size="sm" className="rounded-full" onClick={() => setShown(shown + 20)}>
                      Show More
                    </Button>
                  </div>
                ) : (
                  <div className="px-4 py-3 text-sm text-muted-foreground">Showing all {list.length}</div>
                )}
              </div>
              {topCountry && (
                <p className="text-xs text-muted-foreground">
                  Largest single country in {year}: {topCountry.name} ({fm(topCountry.amt)}). Click any row for its year-by-year trend and, for 2025, what the money was spent on.
                </p>
              )}
            </section>

            {/* WHAT FOR */}
            <section className="space-y-4">
              <div className="max-w-3xl">
                <h3 className="text-xl font-bold tracking-tight">What the Money Is For in {year}</h3>
                <p className="mt-1 text-sm text-muted-foreground">UK aid by purpose, across all countries and programmes.</p>
              </div>
              <SplitAid rows={sectorsNow} total={total} year={year} />
              <div data-share-id="by-purpose" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm" style={topBar(GREEN)}>
                <div className="mb-4"><CardHead title={`UK aid by purpose, ${year}`} share={specPurpose} /></div>
                <ol className="space-y-3">
                  {sectorsNow.map((r) => (
                    <li key={r.sector} className="text-sm">
                      <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_3.5rem] items-center gap-3">
                        <span className="truncate font-medium">{r.sector}</span>
                        <span className="text-right font-semibold tabular-nums">{fm(r.amt)}</span>
                        <span className="text-right text-xs tabular-nums text-muted-foreground">{pct(r.amt, total)}</span>
                      </div>
                      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full" style={{ width: Math.max(0, (r.amt / sectorMax) * 100) + "%", backgroundColor: GREEN }} />
                      </div>
                      {SECTOR_NOTE[r.sector] && <p className="mt-1 text-xs text-muted-foreground">{SECTOR_NOTE[r.sector]}</p>}
                    </li>
                  ))}
                </ol>
                <div className="mt-4 grid grid-cols-[minmax(0,1fr)_4.5rem_3.5rem] items-center gap-3 border-t pt-3 text-sm font-semibold">
                  <span>Total UK aid</span>
                  <span className="text-right tabular-nums">{fm(total)}</span>
                  <span className="text-right text-xs tabular-nums text-muted-foreground">100%</span>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">{SRC}</p>
                <BrandStrip pad="p5s" />
              </div>
              <p className="text-sm text-muted-foreground">
                "Refugees in Donor Countries" is money spent inside the UK, mainly on support for asylum seekers and refugees in their first year here, including people who arrived by small boat and those on resettlement schemes. For arrivals and asylum hotel spending, see our{" "}
                <a href="/small-boat-channel-crossings" className="font-medium text-foreground underline underline-offset-2">Small boats page</a>, and for all government spending, the{" "}
                <a href="/spending-page" className="font-medium text-foreground underline underline-offset-2">Spending page</a>.
              </p>
            </section>

            {/* TREND */}
            <section className="space-y-4">
              <div className="max-w-3xl">
                <h3 className="text-xl font-bold tracking-tight">How UK Aid Has Changed, 2017 to 2025</h3>
                <p className="mt-1 text-sm text-muted-foreground">Total UK aid each year, split by how it was delivered. Click a year to update the page.</p>
              </div>
              <div data-share-id="trend" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm" style={topBar(GREEN)}>
                <div className="mb-4"><CardHead title="UK aid, 2017 to 2025" share={specTrend} /></div>
                <p className="mb-2 text-xs text-muted-foreground sm:hidden">Yearly totals in £ billion</p>
                <div className="flex h-56 items-end gap-1 sm:gap-2 md:gap-4">
                  {trend.map((t) => {
                    const sum = t.other + t.bim + t.mul;
                    const h = (sum / trendMax) * 170;
                    return (
                      <button key={t.y} onClick={() => setYear(t.y)} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
                        <span className="text-[10px] font-semibold tabular-nums sm:hidden">{(sum / 1000).toFixed(1)}</span>
                        <span className="hidden text-[11px] font-semibold tabular-nums sm:inline">{fm(sum)}</span>
                        <div className={"flex w-full flex-col-reverse overflow-hidden rounded-t " + (t.y === year ? "" : "opacity-70")} style={{ height: Math.max(2, h) + "px" }}>
                          <div style={{ backgroundColor: GREEN, height: (t.other / (sum || 1)) * 100 + "%" }} />
                          <div style={{ backgroundColor: SAGE, height: (t.bim / (sum || 1)) * 100 + "%" }} />
                          <div style={{ backgroundColor: LSAGE, height: (t.mul / (sum || 1)) * 100 + "%" }} />
                        </div>
                        <span className={"text-xs tabular-nums " + (t.y === year ? "font-bold" : "text-muted-foreground")}>{t.y}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: GREEN }} /> Direct (bilateral)</span>
                  <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: SAGE }} /> Bilateral, delivered through multilateral bodies</span>
                  <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: LSAGE }} /> Core payments to multilateral bodies</span>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">{SRC}</p>
                <BrandStrip pad="p5s" />
              </div>
            </section>

            {/* DEPARTMENTS */}
            <section className="space-y-4">
              <div className="max-w-3xl">
                <h3 className="text-xl font-bold tracking-tight">Which Part of Government Spends It, {year}</h3>
                <p className="mt-1 text-sm text-muted-foreground">Not all UK aid is spent by the Foreign Office. The Home Office, for example, accounts for the in-UK refugee and asylum costs.</p>
              </div>
              <div data-share-id="by-department" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm" style={topBar(GREEN)}>
                <div className="mb-4"><CardHead title={`UK aid by department, ${year}`} share={specDepts} /></div>
                <ol className="space-y-2.5">
                  {depts.slice(0, deptShown).map((d) => (
                    <li key={d.dept} className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-3 text-sm">
                      <div>
                        <div className="truncate font-medium">{DEPT_SHORT[d.dept] ?? d.dept}</div>
                        <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full" style={{ width: Math.max((d.amt / deptMax) * 100, 1.5) + "%", backgroundColor: GREEN }} />
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold tabular-nums">{fm(d.amt)}</div>
                        <div className="text-xs tabular-nums text-muted-foreground">{pct(d.amt, total)}</div>
                      </div>
                    </li>
                  ))}
                </ol>
                {depts.length > deptShown && (
                  <Button variant="outline" size="sm" className="mt-4 rounded-full" onClick={() => setDeptShown(deptShown + 20)}>
                    Show all {depts.length} bodies
                  </Button>
                )}
                <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3 text-sm font-semibold">
                  <span>Total, all {depts.length} bodies</span>
                  <span className="tabular-nums">{fm(deptRows.filter((r) => r.year === year).reduce((s, r) => s + r.amt, 0))}</span>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">{SRC}</p>
                <BrandStrip pad="p5s" />
              </div>
            </section>

            <section className="rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-1"><CardHead title="About UK aid" /></div>
              <ExpandInfo q="What counts as aid?">
                UK aid here means Official Development Assistance (ODA), as defined by the OECD's Development Assistance Committee: government money whose main aim is the economic development and welfare of developing countries. It includes grants, some loans on generous terms, and payments to international bodies such as the World Bank and UN agencies.
              </ExpandInfo>
              <ExpandInfo q="Why is some aid spent in the UK?">
                International rules let donor countries count some of the cost of supporting refugees and asylum seekers in their first year in the country as aid. In the UK this is mainly asylum support paid for by the Home Office, shown above as "Refugees in Donor Countries". For arrivals and asylum hotel spending, see our <a href="/small-boat-channel-crossings" className={LINK}>Small boats page</a>.
              </ExpandInfo>
              <ExpandInfo q="What is the difference between bilateral and multilateral aid?">
                Bilateral aid is spent directly by the UK on programmes it chooses, sometimes delivered through other organisations. Multilateral aid is core funding paid to international bodies such as the World Bank, UN agencies and global health funds, which pool money from many countries and decide how to spend it.
              </ExpandInfo>
              <ExpandInfo q="What is the aid target?">
                The{" "}
                <a href="https://www.legislation.gov.uk/ukpga/2015/12" target="_blank" rel="noopener noreferrer" className={LINK}>International Development (Official Development Assistance Target) Act 2015</a>{" "}
                set a target of spending 0.7% of national income (GNI) on aid. The government cut this to 0.5% from 2021, and in February 2025 announced it would fall to 0.3% by 2027 to help pay for higher defence spending. See our <a href="/defence-resilience-page" className={LINK}>Defence page</a> for defence spending.
              </ExpandInfo>
              <ExpandInfo q="Why can a country's figure be negative?">
                These are net figures. If loan repayments or returned money from a country are larger than new aid in a year, its figure can be below zero.
              </ExpandInfo>
              <p className="pt-3 text-sm text-muted-foreground">
                Aid is about 1% of all government spending. See where the rest goes on our <a href="/spending-page" className={LINK}>Spending page</a>.
              </p>
            </section>

            <p className="text-xs text-muted-foreground">
              {footnote}{" "}
              <a href={SRC_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">Read the FCDO publication on GOV.UK</a>.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
