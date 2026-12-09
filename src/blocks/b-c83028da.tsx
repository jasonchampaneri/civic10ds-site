import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { Share2, Link2, Image as ImageIcon } from "lucide-react";

const ds = datasource.define({ kpis: "kpis", breakdown: "breakdown", regions: "regions" });

const kpiSelect = q.select({
  metric: "Metric",
  group: "Group",
  value: "Value",
  unit: "Unit",
  period: "Period",
  note: "Note",
  sort: "Sort",
  prev: "Previous",
  prevPeriod: "Previous Period",
  change: "Change",
  changePct: "Change (%)",
});
const brSelect = q.select({
  group: "Group",
  category: "Category",
  value: "Value",
  share: "Share (%)",
  sort: "Sort",
  period: "Period",
  note: "Note",
});
const regSelect = q.select({
  region: "Region",
  requests: "Requests for Support",
  lt: "Long-term Support Clients",
  pop: "Population (Census 2021)",
  ltRate: "Long-term Support per 100,000",
  reqRate: "Requests per 100,000",
  period: "Period",
});

const nf = (min: number, max: number) =>
  new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const fmtCount = (v: number) => nf(0, 0).format(v);

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}

function useAll(query: any): { rows: any[]; ready: boolean; failed: boolean } {
  const { data, status, hasNextPage, fetchNextPage, isFetching } = query;
  useEffect(() => {
    if (hasNextPage && !isFetching) fetchNextPage();
  }, [hasNextPage, isFetching]);
  const rows = useMemo(
    () => (data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any),
    [data]
  );
  return { rows, ready: status === "success" && !hasNextPage, failed: status === "error" };
}

// Friendlier wording for the official category names
const LABELS: Record<string, string> = {
  "CASSR managed personal budget": "Personal budget managed by the council",
  "CASSR commissioned support": "Services arranged by the council",
  "Direct payment": "Direct payment to the person",
  "Joint client and social care funded": "Paid jointly by the person and the council",
  "Fully social care funded": "Paid fully by the council",
  "Fully client funded": "Paid fully by the person",
  "Short Term Care": "Short-term support",
  "Long Term Care": "Long-term care",
  "No further action": "No further action (advice, signposting or no need)",
  "Admitted to hospital": "Admitted to hospital",
};
const label = (s: string) => LABELS[s] ?? s;
const KCOL: Record<string, string> = { "Asking for help": "var(--c-ink)", "Support provided": "var(--c-ink)" };
const GCOLS = ["var(--c-ink)", "var(--c-ink)", "var(--c-ink)", "var(--c-ink)"];
const topBar = (c: string) => ({ borderTop: "4px solid " + c });
const GREEN = "var(--c-ink)";
const BRASS = "var(--c-s3)"; // mint, the second colour (was mustard)

// ---------- The Civic 10DS card look (as on the Immigration page) ----------
const MINT = "var(--c-s3)";
const CREAM = "var(--c-card)";
const C10_CSS = ".c10-lead{background:var(--c-ink) !important;border-color:var(--c-ink) !important;color:var(--c-card)}.c10-lead .text-muted-foreground{color:var(--c-raised) !important}.c10-lead .text-foreground,.c10-lead .text-card-foreground{color:var(--c-card) !important}.c10-lead button{color:var(--c-raised)}.c10-lead .bg-card.shadow-lg{color:var(--c-ink)}.c10-lead .bg-card.shadow-lg button{color:var(--c-ink) !important}.c10-lead .bg-card.shadow-lg [style*='color']{color:var(--c-ink) !important}.c10-lead .bg-card.shadow-lg [class*='bg-muted']{background:transparent !important}.c10-lead .bg-card.shadow-lg button:hover{background:var(--c-raised) !important}.c10-strip a{color:var(--c-comp);text-decoration:underline;text-underline-offset:2px}.c10-strip a:hover{color:var(--c-card)}.c10-strip p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";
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
        {compact ? null : <span className="whitespace-nowrap text-[12px] font-bold text-white">Civic 10 Downing Street</span>}
        {children ? <div className={(compact ? "" : "ml-auto text-right ") + "min-w-0 truncate text-[11px]"} style={{ color: "var(--c-comp)" }}>{children}</div> : null}
      </div>
    </div>
  );
}

const kebab = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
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
  labelW?: number; // bars: widest label column in px (default 430)
  yAuto?: boolean; // lines: fit the y axis to the data instead of starting at zero
  foot: string; // "Source: X · detail" (used when source/status are not given)
  source?: string;
  status?: string; // e.g. "Official statistics · as at 28 Oct 2026 · provisional"
};
const SHARE_TOPIC = "Adult social care";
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
    const n = Math.max(1, Math.min(spec.bars.length, Math.floor((bottom - top) / 20)));
    const bars = spec.bars.slice(0, n);
    const fs = n > 8 ? 20 : 22;
    const max = Math.max(1e-9, ...bars.map((b) => Math.abs(b.value)));
    const anyHi = bars.some((b) => b.hi);
    const rowH = (bottom - top) / bars.length;
    ctx.font = `700 ${fs}px ${F}`;
    const valW = Math.max(...bars.map((b) => ctx.measureText(b.text).width)) + 18;
    const longest = Math.max(...bars.map((b) => ctx.measureText(b.label).width));
    const lwMax = spec.labelW || 430;
    const stack = longest > lwMax && rowH >= 60;
    const lw = stack ? 0 : Math.min(lwMax, longest + 24);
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
    const nice = sNice(spec.yAuto ? Math.min(...all.map((p) => p.y)) : Math.min(0, ...all.map((p) => p.y)), Math.max(...all.map((p) => p.y)));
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
      const xlw = Math.max(...xl.map((s) => ctx.measureText(s).width)) + 28;
      const every = Math.max(1, Math.ceil(xl.length / 8), Math.ceil(xlw / ((x1 - x0) / Math.max(1, xl.length - 1))));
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
const ASC_URL = "https://www.gov.uk/government/statistics/adult-social-care-activity-report-england-2024-to-2025";
function Brand() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground" aria-label="Civic 10DS">
      <span className="inline-grid h-4 w-4 place-items-center rounded-[4px] text-[8px] font-bold leading-none text-white" style={{ backgroundColor: "var(--c-ink)" }} aria-hidden="true">10</span>
      <span aria-hidden="true">civic10ds.co.uk</span>
    </span>
  );
}
function CardHead({ title, share, id }: { title: string; share?: () => ShareSpec; id?: string }) {
  return (
    <div data-share-id={id} className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="flex items-center gap-1">
        {share ? <ShareMenu spec={share} /> : null}
      </div>
    </div>
  );
}
function Src() {
  return (
    <p className="mt-3 text-xs text-muted-foreground">
      Source: <a href={ASC_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">DHSC, Adult social care activity report, England</a>.
    </p>
  );
}

const GROUP_ORDER = [
  { id: "Long-term support by type of care", title: "Type of care", sub: "Where people with long-term support are looked after" },
  { id: "Long-term support by who pays", title: "Who pays", sub: "Funding of long-term support. A quarter of cases have no funding status recorded." },
  { id: "Community support by how it is arranged", title: "How community support is arranged", sub: "For people supported at home or in the community" },
  { id: "Long-term support by main reason", title: "Main reason for support", sub: "Primary reason recorded by the council" },
];

function BarRows({ rows, fmt, max, highlight, color = "var(--c-ink)" }: { rows: { name: string; v: number; extra?: string }[]; fmt: (v: number) => string; max?: number; highlight?: string; color?: string }) {
  const m = max ?? Math.max(...rows.map((r) => r.v), 1);
  return (
    <ol className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name} className="grid grid-cols-[1fr_5.5rem] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[16rem_1fr_6.5rem]">
          <span className={"leading-snug " + (r.name === highlight ? "font-bold" : "font-medium")} title={r.name}>
            {r.name}
          </span>
          <div className="order-last col-span-2 h-3 rounded-full bg-muted/60 sm:order-none sm:col-span-1">
            <div className="h-full rounded-full" style={{ width: Math.max(1.5, (r.v / m) * 100) + "%", backgroundColor: color }} />
          </div>
          <span className="text-right font-semibold tabular-nums">
            {fmt(r.v)}
            {r.extra ? <span className="ml-1 text-xs font-normal text-muted-foreground">{r.extra}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

// Accessibility: every dropdown has a name for screen readers (19 Nov 2026)
function LabelledSelect(props: any) {
  const label = props["aria-label"] || "Choose what the chart shows";
  return <select {...props} aria-label={label} />;
}

import { useEffect as useEffectMD, useState as useStateMD } from "react";

// More detail: this section starts closed so the page stays short. It opens when tapped, or when a link points into it.
const MD_ANCHOR = "adult-social-care";
const MD_PREFIXES: string[] = ["requests-for-support", "people-asking", "requests-from", "short-term-support", "people-receiving", "aged-", "request-outcomes", "type-of-care", "who-pays", "how-community", "main-reason", "regions", "adult-social-care"];
const MD_TITLE = "Adult social care";
const MD_SUB = "Requests for help, the support people get, and who pays";

export default function Block() {
  const [open, setOpen] = useStateMD(false);
  useEffectMD(() => {
    const check = () => {
      const h = decodeURIComponent((window.location.hash || "").slice(1));
      if (h && (h === MD_ANCHOR || MD_PREFIXES.some((p) => h.startsWith(p)))) setOpen(true);
    };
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
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Adult social care" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Section subtitle",
    initialValue:
      "Care and support arranged by councils in England for adults. These are annual official figures, published once a year by the Department of Health and Social Care.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Source: Department of Health and Social Care, Adult social care activity report, England (official statistics; published each autumn, with the next report due around late November 2026). The data cover requests for support, short-term support and long-term support arranged or funded by councils; people who arrange and pay for all of their own care are largely not counted. Figures are rounded by DHSC to the nearest 5. Requests and short-term support figures are not comparable with years before 2023 to 2024 because the data source changed. Regional rates are per 100,000 of all residents (Census 2021) and are not adjusted for age, so regions with older populations will show higher rates. Previous-year comparisons appear once a second year of data is held.",
  });

  const kQ = useAll(useRecords({ from: ds.kpis, select: kpiSelect, count: 100 }));
  const bQ = useAll(useRecords({ from: ds.breakdown, select: brSelect, count: 100 }));
  const rQ = useAll(useRecords({ from: ds.regions, select: regSelect, count: 100 }));

  const [metric, setMetric] = useState<string>("lt");

  const loading = ![kQ, bQ, rQ].every((x) => x.ready || x.failed);
  const failed = kQ.failed || bQ.failed;

  const kpis = useMemo(
    () =>
      kQ.rows
        .map((f) => ({
          metric: String(f.metric ?? "").trim(),
          group: String(f.group ?? "").trim(),
          value: toNum(f.value),
          unit: String(f.unit ?? "").trim(),
          period: String(f.period ?? "").trim(),
          note: String(f.note ?? "").trim(),
          sort: toNum(f.sort) ?? 0,
          prev: toNum(f.prev),
          prevPeriod: String(f.prevPeriod ?? "").trim(),
          changePct: toNum(f.changePct),
        }))
        .filter((k) => k.metric && k.value !== null)
        .sort((a, b) => a.sort - b.sort),
    [kQ.rows]
  );

  const groups = useMemo(() => {
    const m: Record<string, { name: string; v: number; share: number | null }[]> = {};
    bQ.rows
      .map((f) => ({ group: String(f.group ?? "").trim(), category: String(f.category ?? "").trim(), value: toNum(f.value), share: toNum(f.share), sort: toNum(f.sort) ?? 0 }))
      .filter((r) => r.group && r.category && r.value !== null)
      .sort((a, b) => a.sort - b.sort)
      .forEach((r) => {
        (m[r.group] = m[r.group] || []).push({ name: label(r.category), v: r.value as number, share: r.share });
      });
    return m;
  }, [bQ.rows]);

  const regions = useMemo(
    () =>
      rQ.rows
        .map((f) => ({ name: String(f.region ?? "").trim(), requests: toNum(f.requests), lt: toNum(f.lt), pop: toNum(f.pop), ltRate: toNum(f.ltRate), reqRate: toNum(f.reqRate) }))
        .filter((r) => r.name),
    [rQ.rows]
  );
  const period = kpis[0]?.period ?? "";
  const metricKey = metric === "lt" ? "ltRate" : "reqRate";
  const regRows = regions
    .map((r) => ({ name: r.name, v: (r as any)[metricKey] as number | null }))
    .filter((r): r is { name: string; v: number } => r.v !== null)
    .sort((a, b) => b.v - a.v);
  const allPop = regions.reduce((s, r) => s + (r.pop ?? 0), 0);
  const engAvg =
    allPop > 0
      ? Math.round(((regions.reduce((s, r) => s + ((metric === "lt" ? r.lt : r.requests) ?? 0), 0)) / allPop) * 100000)
      : null;
  const regMax = Math.max(...regRows.map((r) => r.v), engAvg ?? 0, 1);

  const KPI_GROUPS = ["Asking for help", "Support provided"];

  // ---------- what each card's share image shows ----------
  const ASC_SRC = "Source: DHSC · Adult social care activity report, England (official statistics)";
  const fit = (h: string) => (h.length <= 90 ? h : undefined);
  const pct = (s: number | null) => (s !== null ? ` (${nf(0, 0).format(s)}%)` : "");
  const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  const specKpi = (k: (typeof kpis)[number]) => (): ShareSpec => {
    const hasChange = k.prev !== null && k.changePct !== null && k.prevPeriod;
    const cp = k.changePct as number;
    const base = `${k.metric}: ${fmtCount(k.value as number)}${k.period ? ` in ${k.period}` : ""}`;
    return {
      id: kebab(k.metric),
      title: `Adult social care, England: ${k.metric}`,
      headline: hasChange && cp ? fit(`${base}, ${cp > 0 ? "up" : "down"} ${nf(1, 1).format(Math.abs(cp))}% on ${k.prevPeriod}`) || fit(base) : fit(base),
      topic: "Adult social care",
      date: k.period || undefined,
      subtitle: k.period ? `Financial year ${k.period} (April to March)` : undefined,
      figure: fmtCount(k.value as number),
      figureNote: k.unit ? k.unit.charAt(0).toUpperCase() + k.unit.slice(1) + "." : undefined,
      change: hasChange ? `${cp > 0 ? "▲ +" : cp < 0 ? "▼ " : ""}${nf(1, 1).format(cp)}% on ${k.prevPeriod}` : undefined,
      foot: ASC_SRC,
    };
  };
  const outcomeRows = groups["What happened to requests for support"] || [];
  const topOutcome = outcomeRows.length ? outcomeRows.reduce((a, r) => (r.v > a.v ? r : a), outcomeRows[0]) : null;
  const specOutcomes = (): ShareSpec => ({
    id: "request-outcomes",
    title: "Adult social care: what happens when someone asks for help?",
    headline: topOutcome ? fit(`Most common outcome: ${lc(topOutcome.name)}${topOutcome.share !== null ? `, ${nf(0, 0).format(topOutcome.share)}% of requests` : ""}`) : undefined,
    topic: "Adult social care",
    date: period || undefined,
    subtitle: `Outcome of each of the ${fmtCount(kpis.find((k) => k.metric === "Requests for support")?.value ?? 0)} requests for support, England`,
    bars: outcomeRows.map((r) => ({ label: r.name, value: r.v, text: fmtCount(r.v) + pct(r.share) })),
    labelW: 560,
    foot: ASC_SRC,
  });
  const specGroup = (g: (typeof GROUP_ORDER)[number], rows: { name: string; v: number; share: number | null }[]) => (): ShareSpec => {
    const top = rows.length ? rows.reduce((a, r) => (r.v > a.v ? r : a), rows[0]) : null;
    return {
      id: kebab(g.title),
      title: `Long-Term Care: ${lc(g.title)}`,
      headline: top ? fit(`${top.name} is the largest group, at ${fmtCount(top.v)}${pct(top.share)}`) : undefined,
      topic: "Adult social care",
      date: period || undefined,
      subtitle: `${g.sub.replace(/\.$/, "")}. England`,
      bars: rows.map((r) => ({ label: r.name, value: r.v, text: fmtCount(r.v) + pct(r.share) })),
      labelW: 520,
      foot: ASC_SRC,
    };
  };
  const specRegions = (): ShareSpec => ({
    id: "regions",
    title: "Adult Social Care Across the English Regions",
    headline: regRows.length ? fit(`${regRows[0].name} has the highest rate, at ${fmtCount(regRows[0].v)} per 100,000 residents`) : undefined,
    topic: "Adult social care",
    date: period || undefined,
    subtitle: `${metric === "lt" ? "People receiving long-term support" : "Requests for support"} per 100,000 residents${engAvg !== null ? `; England ${fmtCount(engAvg)}` : ""}. Not age-adjusted.`,
    bars: regRows.map((r) => ({ label: r.name, value: r.v, text: fmtCount(r.v) })),
    foot: ASC_SRC,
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
        <div>
          <style>{C10_CSS}</style>
          <Eyebrow>Adult social care</Eyebrow>
          <h2 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h2>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
          {period ? <p className="mt-1 text-sm font-medium">Latest data: financial year {period} (April to March)</p> : null}
        </div>

        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-36 rounded-2xl" />
            ))}
          </div>
        )}
        {failed && <p className="rounded-xl border p-6 text-center text-muted-foreground">The latest figures couldn't be loaded. Please refresh the page.</p>}

        {!loading && !failed && kpis.length > 0 && (
          <>
            {KPI_GROUPS.map((g) => {
              const items = kpis.filter((k) => k.group === g);
              if (!items.length) return null;
              return (
                <div key={g}>
                  <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold tracking-tight"><span className="inline-block h-5 w-1.5 rounded-full" style={{ backgroundColor: KCOL[g] }} />{g}</h3>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {items.map((k) => (
                      <div key={k.metric} data-share-id={kebab(k.metric)} className="flex flex-col rounded-[22px] border bg-card p-4 shadow-sm md:p-5" style={topBar(KCOL[g])}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 text-sm font-semibold leading-snug">{k.metric}</p>
                          <div className="-mr-2 -mt-2">
                            <ShareMenu spec={specKpi(k)} />
                          </div>
                        </div>
                        <div className="mt-3 flex items-baseline gap-2">
                          <span className="text-3xl font-bold tabular-nums tracking-tight">{fmtCount(k.value as number)}</span>
                          <span className="text-sm text-muted-foreground">{k.unit}</span>
                        </div>
                        {k.prev !== null && k.changePct !== null ? (
                          <p className="mt-1 text-sm tabular-nums text-muted-foreground">
                            {k.changePct > 0 ? "▲ +" : k.changePct < 0 ? "▼ " : ""}
                            {nf(1, 1).format(k.changePct)}% on {k.prevPeriod}
                          </p>
                        ) : null}
                        <p className="mt-auto pt-3 text-xs leading-snug text-muted-foreground">{k.note}</p>
                        <BrandStrip pad="p4" compact>
                          <a href={ASC_URL} target="_blank" rel="noopener noreferrer">DHSC, {k.period}</a>
                        </BrandStrip>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {groups["What happened to requests for support"] && (
              <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar("var(--c-ink)")}>
                <CardHead title="Adult social care, England" id="request-outcomes" share={specOutcomes} />
                <h3 className="text-lg font-semibold tracking-tight">Adult social care: what happens when someone asks for help?</h3>
                <p className="mb-5 text-sm text-muted-foreground">Outcome of each of the {fmtCount(kpis.find((k) => k.metric === "Requests for support")?.value ?? 0)} requests for support, {period}.</p>
                <BarRows
                  rows={groups["What happened to requests for support"].map((r) => ({ name: r.name, v: r.v, extra: r.share !== null ? nf(0, 0).format(r.share) + "%" : "" }))}
                  fmt={fmtCount}
                  color="var(--c-ink)"
                />
                <Src />
                <BrandStrip pad="p5"><a href={ASC_URL} target="_blank" rel="noopener noreferrer">DHSC, adult social care</a></BrandStrip>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-2">
              {GROUP_ORDER.map((g, gi) => {
                const rows = groups[g.id];
                if (!rows || !rows.length) return null;
                const show = rows.slice(0, 8);
                return (
                  <div key={g.id} className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(GCOLS[gi % 4])}>
                    <CardHead title="Adult social care, England" id={kebab(g.title)} share={specGroup(g, show)} />
                    <h3 className="text-lg font-semibold tracking-tight">Long-Term Care: {g.title.charAt(0).toLowerCase() + g.title.slice(1)}</h3>
                    <p className="mb-5 text-sm text-muted-foreground">{g.sub}</p>
                    <BarRows rows={show.map((r) => ({ name: r.name, v: r.v, extra: r.share !== null ? nf(0, 0).format(r.share) + "%" : "" }))} fmt={fmtCount} color={GCOLS[gi % 4]} />
                    <Src />
                    <BrandStrip pad="p5"><a href={ASC_URL} target="_blank" rel="noopener noreferrer">DHSC, adult social care</a></BrandStrip>
                  </div>
                );
              })}
            </div>

            {regRows.length > 0 && (
              <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar("var(--c-ink)")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardHead title="Adult social care, England" id="regions" share={specRegions} />
                    <h3 className="text-lg font-semibold tracking-tight">Adult Social Care Across the English Regions</h3>
                    <p className="text-sm text-muted-foreground">
                      {metric === "lt" ? "People receiving long-term support during the year" : "Requests for support"}, per 100,000 residents, {period}.
                      {engAvg !== null ? ` England: ${fmtCount(engAvg)}.` : ""}
                    </p>
                  </div>
                  <LabelledSelect value={metric} onChange={(e) => setMetric(e.target.value)} className="rounded-lg border bg-background px-3 py-2 text-sm font-medium">
                    <option value="lt">Long-term support</option>
                    <option value="req">Requests for support</option>
                  </LabelledSelect>
                </div>
                <div className="mt-5">
                  <BarRows rows={regRows} fmt={fmtCount} max={regMax} color="var(--c-ink)" />
                </div>
                <p className="mt-3 text-xs text-muted-foreground">Rates are per 100,000 of all residents and are not age-adjusted.</p>
                <Src />
                <BrandStrip pad="p5"><a href={ASC_URL} target="_blank" rel="noopener noreferrer">DHSC, adult social care</a></BrandStrip>
              </div>
            )}

            <p className="text-xs text-muted-foreground">{footnote}</p>
          </>
        )}
      </div>
    </div>
  );
}
