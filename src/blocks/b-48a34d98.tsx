import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";

const LINK = "font-medium text-foreground underline underline-offset-2";
const URL_CENSUS = "https://www.ons.gov.uk/census";
const URL_LM = "https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/employmentandemployeetypes/bulletins/regionallabourmarket/latest";
// The small site tag on each card was removed; share images carry the brand instead.
function Brand() {
  return null;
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

const ds = datasource.define({ profiles: "profiles", work: "work" });

const profileSelect = q.select({
  area: "Area",
  type: "Type",
  pop: "Population",
  u16: "Aged Under 16 (%)",
  o65: "Aged 65+ (%)",
  age: "Median Age (Years)",
  born: "Born Outside UK (%)",
  eth: "Ethnic Minority (%)",
  noq: "No Qualifications (%)",
  deg: "Degree Level (%)",
  bad: "Bad or Very Bad Health (%)",
  care: "Unpaid Carers 20h+ (%)",
  own: "Owned Outright (%)",
  mort: "Owned With Mortgage (%)",
  soc: "Social Rented (%)",
  priv: "Private Rented (%)",
});
const workSelect = q.select({
  region: "Region",
  type: "Type",
  emp: "Employment Rate (%)",
  un: "Unemployment Rate (%)",
  ina: "Inactivity Rate (%)",
  period: "Period",
  cc: "Claimant Rate (%)",
  ccPeriod: "Claimant Period",
});

const nf = (min: number, max: number) =>
  new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function fmtPeriod(p: string, rolling: boolean): string {
  const s = String(p ?? "").trim();
  const m = s.match(/^(\d{4})\s+([A-Za-z]{3})$/);
  if (!m) return s;
  const y = Number(m[1]);
  const i = MON.findIndex((x) => x.toLowerCase() === m[2].toLowerCase());
  if (i < 0) return s;
  if (!rolling) return `${MON[i]} ${y}`;
  const a = (i + 11) % 12;
  const b = (i + 1) % 12;
  const yStart = i === 0 ? y - 1 : y;
  const yEnd = i === 11 ? y + 1 : y;
  return yStart === yEnd ? `${MON[a]} to ${MON[b]} ${yEnd}` : `${MON[a]} ${yStart} to ${MON[b]} ${yEnd}`;
}

const GCOL: Record<string, string> = { People: "var(--c-ink)", Work: "var(--c-ink)", Education: "var(--c-ink)", Health: "var(--c-ink)", Housing: "var(--c-ink)" };
const topBar = (c: string) => ({ borderTop: "4px solid " + c });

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
  yFmt?: (v: number) => string;
  marker?: { x: number; y: number; label: string }; // e.g. same point last year
  legend?: { label: string; color: string; dashed?: boolean }[];
  table?: { head: string[]; rows: string[][]; hi?: number; align?: ("left" | "right")[] };
  foot: string; // "Source: X · detail" (used when source/status are not given)
  source?: string;
  status?: string; // e.g. "Official statistics · as at 28 Oct 2026 · provisional"
};
const SHARE_TOPIC = "Regional profiles";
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

// How many bars the share image has room for (mirrors renderShare's layout), so the
// image never drops rows silently: extra rows are cut here and the footer says so.
function shareFitBars(spec: ShareSpec, keep?: (b: ShareBar) => boolean): ShareSpec {
  const bars = spec.bars || [];
  if (bars.length < 6) return spec;
  let room = 6;
  try {
    const ctx = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
    const F = "Inter, 'Helvetica Neue', Arial, sans-serif";
    let hs = 44;
    ctx.font = `700 ${hs}px ${F}`;
    let n = sWrap(ctx, spec.headline || spec.title, 1072).length;
    if (n > 2) {
      hs = 38;
      ctx.font = `700 ${hs}px ${F}`;
      n = Math.min(3, sWrap(ctx, spec.headline || spec.title, 1072).length);
    }
    let top = 104 + n * hs * 1.16 + 30 + 30;
    if (spec.headline ? spec.title || spec.subtitle : spec.subtitle) top += 38;
    if (spec.legend && spec.legend.length) top += 36;
    if (spec.change) top += 24 * 1.75 + 14;
    room = Math.max(1, Math.floor((675 - 96 - 26 - top) / 24));
  } catch (e) {}
  if (bars.length <= room) return spec;
  let pick = bars.slice(0, room);
  const must = keep ? bars.filter(keep) : [];
  must.forEach((b) => {
    if (pick.indexOf(b) < 0) pick = pick.slice(0, room - 1).concat([b]);
  });
  return { ...spec, bars: pick, foot: spec.foot + " · " + room + " of " + bars.length + " shown" };
}

const SHARE_WRAP = "-my-2 -mr-2 shrink-0";

type Src = "census" | "work";
type Fmt = "pct" | "age" | "pop";
type Metric = { id: string; label: string; src: Src; fmt: Fmt; group: string; note?: string };

const METRICS: Metric[] = [
  { id: "pop", label: "Population", src: "census", fmt: "pop", group: "People" },
  { id: "age", label: "Median age", src: "census", fmt: "age", group: "People" },
  { id: "u16", label: "Aged under 16", src: "census", fmt: "pct", group: "People" },
  { id: "o65", label: "Aged 65 and over", src: "census", fmt: "pct", group: "People" },
  { id: "born", label: "Born outside the UK", src: "census", fmt: "pct", group: "People" },
  { id: "eth", label: "Ethnic minority", src: "census", fmt: "pct", group: "People", note: "Anyone not White English, Welsh, Scottish, Northern Irish or British" },
  { id: "emp", label: "Employment rate", src: "work", fmt: "pct", group: "Work" },
  { id: "un", label: "Unemployment rate", src: "work", fmt: "pct", group: "Work" },
  { id: "ina", label: "Economic inactivity", src: "work", fmt: "pct", group: "Work" },
  { id: "cc", label: "Claimant count rate", src: "work", fmt: "pct", group: "Work" },
  { id: "deg", label: "Degree-level qualified", src: "census", fmt: "pct", group: "Education", note: "Share of residents aged 16 and over" },
  { id: "noq", label: "No qualifications", src: "census", fmt: "pct", group: "Education", note: "Share of residents aged 16 and over" },
  { id: "bad", label: "Bad or very bad health", src: "census", fmt: "pct", group: "Health" },
  { id: "care", label: "Unpaid carers (20+ hours a week)", src: "census", fmt: "pct", group: "Health", note: "Share of residents aged 5 and over" },
  { id: "own", label: "Own outright", src: "census", fmt: "pct", group: "Housing", note: "Share of households" },
  { id: "mort", label: "Own with a mortgage", src: "census", fmt: "pct", group: "Housing", note: "Share of households" },
  { id: "soc", label: "Social rented", src: "census", fmt: "pct", group: "Housing", note: "Share of households" },
  { id: "priv", label: "Private rented", src: "census", fmt: "pct", group: "Housing", note: "Share of households" },
];
const GROUPS = ["People", "Work", "Education", "Health", "Housing"];

function show(m: Metric, v: number): string {
  if (m.fmt === "pop") return nf(0, 0).format(v);
  if (m.fmt === "age") return nf(1, 1).format(v) + " yrs";
  return nf(1, 1).format(v) + "%";
}
function gap(m: Metric, v: number, b: number): string {
  const d = v - b;
  const sign = d > 0 ? "+" : "";
  if (m.fmt === "pop") return "";
  if (m.fmt === "age") return `${sign}${nf(1, 1).format(d)} yrs`;
  return `${sign}${nf(1, 1).format(d)} pts`;
}

const ORDER = [
  "England and Wales",
  "England",
  "Wales",
  "Scotland",
  "Northern Ireland",
  "North East",
  "North West",
  "Yorkshire and The Humber",
  "East Midlands",
  "West Midlands",
  "East of England",
  "London",
  "South East",
  "South West",
];

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Regional profiles" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Section subtitle",
    initialValue: "A snapshot of who lives where in the UK, from the 2021 Census and the latest official labour market figures. Pick an area to see how it compares.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Sources: Office for National Statistics. Population, age, birthplace, ethnicity, qualifications, health, unpaid care and housing come from the 2021 Census (21 March 2021) for England and Wales; the census is held every ten years and Scotland and Northern Ireland publish their own, so those two areas show labour market figures only for now. Work figures are seasonally adjusted Labour Force Survey estimates (employment, unemployment and inactivity, rolling three months) and the claimant count. Comparisons are against England and Wales for census figures and the UK for work figures.",
  });

  const pQ = useRecords({ from: ds.profiles, select: profileSelect, count: 30 });
  const wQ = useRecords({ from: ds.work, select: workSelect, count: 30 });

  const [sel, setSel] = useState<string>("London");
  const [cmp, setCmp] = useState<string>("deg");

  const loading = [pQ, wQ].some((x) => x.status === "pending");
  const failed = [pQ, wQ].some((x) => x.status === "error");
  const items = (r: any): any[] => (r.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);

  const census = useMemo(() => {
    const m: Record<string, any> = {};
    items(pQ).forEach((f) => {
      const name = String(f.area ?? "").trim();
      if (!name) return;
      m[name] = { type: String(f.type ?? "").trim() };
      METRICS.filter((x) => x.src === "census").forEach((x) => (m[name][x.id] = toNum(f[x.id])));
    });
    return m;
  }, [pQ.data]);

  const work = useMemo(() => {
    const m: Record<string, any> = {};
    items(wQ).forEach((f) => {
      const name = String(f.region ?? "").trim();
      if (!name) return;
      m[name] = {
        type: String(f.type ?? "").trim(),
        emp: toNum(f.emp),
        un: toNum(f.un),
        ina: toNum(f.ina),
        cc: toNum(f.cc),
        period: String(f.period ?? "").trim(),
        ccPeriod: String(f.ccPeriod ?? "").trim(),
      };
    });
    return m;
  }, [wQ.data]);

  const names = ORDER.filter((n) => census[n] || work[n]);
  const get = (name: string, m: Metric): number | null => {
    const src = m.src === "census" ? census[name] : work[name];
    const v = src ? src[m.id] : null;
    return v === undefined ? null : v;
  };
  const bench = (m: Metric): { v: number | null; label: string } =>
    m.src === "census"
      ? { v: census["England and Wales"] ? census["England and Wales"][m.id] : null, label: "England and Wales" }
      : { v: work["United Kingdom"] ? work["United Kingdom"][m.id] : null, label: "the UK" };

  const selName = names.includes(sel) ? sel : names[0];
  const workPeriod = work["United Kingdom"] ? fmtPeriod(work["United Kingdom"].period, true) : "";
  const ccPeriod = work["United Kingdom"] ? fmtPeriod(work["United Kingdom"].ccPeriod, false) : "";
  const hasCensus = !!census[selName];

  const cmpMetric = METRICS.find((m) => m.id === cmp) ?? METRICS[0];
  const cmpBench = bench(cmpMetric);
  const cmpRows = names
    .filter((n) => !["England and Wales", "England"].includes(n))
    .map((n) => ({ n, v: get(n, cmpMetric) }))
    .filter((r): r is { n: string; v: number } => r.v !== null);
  cmpRows.sort((a, b) => b.v - a.v);
  const cmpMax = Math.max(...cmpRows.map((r) => r.v), 1);

  const groupSpec = (g: string) => (): ShareSpec => {
    const rows = METRICS.filter((m) => m.group === g && get(selName, m) !== null);
    const isWork = g === "Work";
    const isBench = selName === "England and Wales" || selName === "United Kingdom";
    const gapTxt = (m: Metric, v: number) => {
      const b = bench(m);
      return b.v !== null && !isBench && m.fmt !== "pop" ? " (" + gap(m, v, b.v) + ")" : "";
    };
    const lead = rows.filter((m) => m.fmt !== "pct").map((m) => { const v = get(selName, m) as number; return m.label + " " + show(m, v) + gapTxt(m, v); });
    // the biggest gap from the comparison area, as the takeaway
    let far: { m: Metric; v: number; b: number } | null = null;
    if (!isBench)
      rows.filter((m) => m.fmt === "pct").forEach((m) => {
        const v = get(selName, m) as number;
        const b = bench(m).v;
        if (b === null || b === undefined) return;
        if (!far || Math.abs(v - b) > Math.abs(far.v - far.b)) far = { m, v, b };
      });
    const f = far as { m: Metric; v: number; b: number } | null;
    const bl = isWork ? "the UK" : "England and Wales";
    return {
      id: "profile-" + g.toLowerCase(),
      title: selName + ": " + g.toLowerCase(),
      headline: f && Math.abs(f.v - f.b) >= 0.05 ? `${selName} differs most from ${bl} on ${f.m.label.toLowerCase()}: ${show(f.m, f.v)} vs ${show(f.m, f.b)}` : undefined,
      topic: "Regional profiles · " + g,
      date: isWork ? workPeriod : "Census 2021",
      subtitle: lead.length ? lead.join(" · ") : undefined,
      bars: rows.filter((m) => m.fmt === "pct").map((m) => { const v = get(selName, m) as number; return { label: m.label, value: v, text: show(m, v) + gapTxt(m, v) }; }),
      foot: isWork
        ? "Source: ONS regional labour market · " + workPeriod + ", seasonally adjusted (claimants " + ccPeriod + ")" + (isBench ? "" : " · gap from the UK in brackets")
        : "Source: ONS Census 2021 · 21 March 2021" + (isBench ? "" : " · gap from England and Wales in brackets"),
    };
  };
  const specCompare = (): ShareSpec => {
    const ranked = cmpRows.map((r, i) => ({ r, i }));
    const top = cmpRows[0];
    const isWork = cmpMetric.src === "work";
    return shareFitBars({
      id: "compare-regions",
      title: "Compare UK Regions: " + cmpMetric.label.toLowerCase(),
      headline: top ? `${top.n} ranks first for ${cmpMetric.label.toLowerCase()}, at ${show(cmpMetric, top.v)}` : undefined,
      topic: "Regional profiles",
      date: isWork ? (cmpMetric.id === "cc" ? ccPeriod : workPeriod) : "Census 2021",
      subtitle: cmpMetric.note ? cmpMetric.note : undefined,
      bars: ranked.map((p) => ({ label: p.i + 1 + ". " + p.r.n, value: p.r.v, text: show(cmpMetric, p.r.v), hi: p.r.n === selName })),
      foot:
        "Source: " + (isWork ? "ONS regional labour market" : "ONS Census 2021") +
        " · " + [cmpBench.v !== null ? cmpBench.label.replace(/^the UK$/, "UK") + ": " + show(cmpMetric, cmpBench.v) : "", isWork ? (cmpMetric.id === "cc" ? ccPeriod : workPeriod) : "21 March 2021"].filter(Boolean).join(" · "),
    }, (b) => !!b.hi);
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

  return (
    <div ref={rootRef} className="container py-8 md:py-10">
      <div className="content space-y-8">
        <div>
          <style>{C10_CSS}</style>
          <Eyebrow>Regional profiles</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-44 rounded-2xl" />
            ))}
          </div>
        )}

        {failed && <p className="rounded-xl border p-6 text-center text-muted-foreground">The latest figures couldn't be loaded. Please refresh the page.</p>}

        {!loading && !failed && names.length > 0 && (
          <>
            <div className="flex flex-wrap gap-2">
              {names.map((n) => (
                <button
                  key={n}
                  onClick={() => setSel(n)}
                  className={"rounded-full border px-3.5 py-1.5 text-sm font-medium transition " + (selName === n ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card text-muted-foreground hover:text-foreground")}
                >
                  {n}
                </button>
              ))}
            </div>

            <div>
              <h3 className="text-xl font-semibold tracking-tight">{selName}</h3>
              {!hasCensus && (
                <p className="mt-1 text-sm text-muted-foreground">
                  Census 2021 figures for {selName} are published separately by its own statistics agency and aren't included yet. The labour market figures below are official ONS estimates.
                </p>
              )}
              <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {GROUPS.map((g, c10i) => {
                  const rows = METRICS.filter((m) => m.group === g && get(selName, m) !== null);
                  if (rows.length === 0) return null;
                  const isWork = g === "Work";
                  return (
                    <div key={g} data-share-id={"profile-" + g.toLowerCase()} className={"flex min-w-0 flex-col rounded-[22px] border bg-card p-4 shadow-sm md:p-5" + (c10i === 0 ? " c10-lead" : "")} style={topBar(GCOL[g] ?? "var(--c-ink)")}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{selName}: {g}</p>
                        <div className={SHARE_WRAP}><ShareMenu spec={groupSpec(g)} /></div>
                      </div>
                      <p className="mb-3 text-[11px] text-muted-foreground">
                        {isWork ? `${workPeriod} (claimants ${ccPeriod}) · gap from the UK` : "Census 2021 · gap from England and Wales"}
                      </p>
                      <ul className="space-y-2.5">
                        {rows.map((m) => {
                          const v = get(selName, m) as number;
                          const b = bench(m);
                          const showGap = b.v !== null && selName !== "England and Wales" && selName !== "United Kingdom" && m.fmt !== "pop";
                          return (
                            <li key={m.id} className="flex items-baseline justify-between gap-3 text-sm">
                              <span className="min-w-0" title={m.note}>
                                {m.label}
                              </span>
                              <span className="shrink-0 text-right">
                                <span className="font-bold tabular-nums">{show(m, v)}</span>
                                {showGap ? <span className="ml-2 text-xs tabular-nums text-muted-foreground">{gap(m, v, b.v as number)}</span> : null}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                      <div className={FOOT + " mt-auto pt-2.5"}>
                        <a href={isWork ? URL_LM : URL_CENSUS} target="_blank" rel="noopener noreferrer" className="max-w-full underline underline-offset-2 hover:text-foreground">{isWork ? "ONS regional labour market" : "ONS Census 2021"}</a>
                        <Brand />
                      </div>
                      <BrandStrip pad="p4" />
                    </div>
                  );
                })}
              </div>
            </div>

            <div data-share-id="compare-regions" className="rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(GCOL[cmpMetric.group] ?? "var(--c-ink)")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">Compare UK Regions: {cmpMetric.label.toLowerCase()}</h3>
                  <p className="text-sm text-muted-foreground">
                    {cmpMetric.label}
                    {cmpMetric.note ? ` (${cmpMetric.note.toLowerCase()})` : ""}
                    {cmpBench.v !== null ? `. ${cmpBench.label}: ${show(cmpMetric, cmpBench.v)}.` : "."}
                  </p>
                </div>
                <div className="flex w-full min-w-0 items-center gap-1 sm:w-auto">
                <select value={cmp} onChange={(e) => setCmp(e.target.value)} className="w-full min-w-0 max-w-full rounded-lg border bg-background px-3 py-2 text-sm font-medium sm:w-auto">
                  {GROUPS.map((g) => (
                    <optgroup key={g} label={g}>
                      {METRICS.filter((m) => m.group === g).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <div className="-mr-2 shrink-0"><ShareMenu spec={specCompare} /></div>
                </div>
              </div>
              <ol className="mt-5 space-y-2">
                {cmpRows.map((r) => (
                  <li key={r.n} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_4rem] items-center gap-2 text-sm md:grid-cols-[12rem_1fr_6rem] md:gap-3">
                    <button className={"truncate text-left font-medium hover:underline " + (r.n === selName ? "text-primary" : "")} onClick={() => setSel(r.n)} title={r.n}>
                      {r.n}
                    </button>
                    <div className="relative h-3 rounded-full bg-muted/60">
                      <div className="h-full rounded-full" style={{ width: Math.max(1.5, (r.v / cmpMax) * 100) + "%", backgroundColor: r.n === selName ? "var(--c-ink)" : "var(--c-s3)", opacity: r.n === selName ? 1 : 0.45 }} />
                      {cmpBench.v !== null ? <div className="absolute inset-y-[-3px] w-0.5 bg-foreground/50" style={{ left: Math.min(100, (cmpBench.v / cmpMax) * 100) + "%" }} /> : null}
                    </div>
                    <span className="text-right font-semibold tabular-nums">{show(cmpMetric, r.v)}</span>
                  </li>
                ))}
              </ol>
              {cmpBench.v !== null ? <p className="mt-3 text-xs text-muted-foreground">The vertical line marks the {cmpBench.label} figure.</p> : null}
              <BrandStrip pad="p5" compact><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
                <a href={cmpMetric.src === "work" ? URL_LM : URL_CENSUS} target="_blank" rel="noopener noreferrer" className="max-w-full underline underline-offset-2 hover:text-foreground">{cmpMetric.src === "work" ? "ONS regional labour market" : "ONS Census 2021"}</a>
              </div></BrandStrip>
            </div>

            <div className="rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">What these figures mean</p>
                <Brand />
              </div>
              <ExpandInfo q="Why are some figures from 2021?">
                Most of the profile comes from the 2021 Census, which counts everyone at the same moment and is the only source detailed enough for every area. The next census is planned for 2031. Work figures are much newer, from the ONS's monthly labour market release.
              </ExpandInfo>
              <ExpandInfo q="Why do Scotland and Northern Ireland only show work figures?">
                Scotland and Northern Ireland run their own censuses, published by National Records of Scotland and NISRA, with slightly different questions. They are not yet included here, so only the UK-wide labour market figures are shown for them.
              </ExpandInfo>
              <ExpandInfo q="What does the 'gap' mean?">
                The difference between the area and the comparison figure: England and Wales for census figures, the UK for work figures. For percentages it is in percentage points, so 30% against 25% is a gap of +5 pts.
              </ExpandInfo>
              <ExpandInfo q="What is the median age?">
                The age of the person in the middle if everyone in the area was lined up from youngest to oldest. Half are younger and half are older.
              </ExpandInfo>
              <p className="pt-3 text-sm text-muted-foreground">
                Go down to your own area in the <a href="/councils" className={LINK}>Council Directory</a>, and see the latest UK jobs and pay figures on <a href="/labour-welfare-unemployment-living-standards" className={LINK}>Jobs, Pay and Prices</a>.
              </p>
            </div>

            <p className="text-xs text-muted-foreground">{footnote}</p>
          </>
        )}
      </div>
    </div>
  );
}
