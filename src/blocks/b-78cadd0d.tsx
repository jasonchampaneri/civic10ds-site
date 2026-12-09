import { useRecords, q, datasource } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Search, ChevronDown, ExternalLink, Share2, Link2, Image as ImageIcon } from "lucide-react";
import { format } from "date-fns";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

const select = q.select({
  name: "MP Name",
  constituency: "Constituency",
  party: "Party",
  earn: "Employment & Earnings (£)",
  don: "Donations & Support (£)",
  gift: "Gifts & Hospitality (£)",
  since: "Member Since",
  charity: "Donated to Charity",
  years: "Years Served",
  verified: "Last Verified",
});

const nf = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const gbp = (n: number) => "£" + nf.format(Math.round(n));
const short = (n: number) =>
  n >= 1_000_000 ? "£" + (n / 1_000_000).toFixed(2) + "m" : n >= 10_000 ? "£" + Math.round(n / 1000) + "k" : gbp(n);

function toNum(v: unknown): number {
  if (v === null || v === undefined || v === "") return 0;
  if (typeof v === "number") return isNaN(v) ? 0 : v;
  const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ""));
  return isNaN(n) ? 0 : n;
}

function toDate(v: unknown): Date | null {
  if (!v) return null;
  const s = String(v).trim();
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

const yearsSince = (d: Date | null) => (d ? Math.max(0, (Date.now() - d.getTime()) / 31557600000) : 0);

const PARTY_COLOURS: Record<string, string> = {
  labour: "#E4003B",
  conservative: "#0087DC",
  "liberal democrat": "#FAA61A",
  "scottish national party": "#C9B800",
  green: "#02A95B",
  "reform uk": "#12B6CF",
  "plaid cymru": "#005B54",
  "democratic unionist party": "#D46A4C",
  "sinn féin": "#326760",
  independent: "var(--c-muted)",
  "your party": "#7B2D8E",
  "restore britain": "#1F3A93",
  alliance: "#F6CB2F",
  "social democratic & labour": "#2AA82C",
  "traditional unionist voice": "#0C3A6A",
  "ulster unionist": "#48A5EE",
  speaker: "var(--c-muted)",
};
const partyColour = (p: string) => {
  const n = p.toLowerCase().replace(/\s*\(.*\)/, "").trim();
  return PARTY_COLOURS[n] ?? PARTY_COLOURS[n.replace(/ party$/, "")] ?? "var(--c-muted)";
};

type Row = {
  key: string;
  name: string;
  constituency: string;
  party: string;
  earn: number;
  don: number;
  gift: number;
  total: number;
  years: number;
  since: Date | null;
  charity: number;
};

type Metric = "total" | "earn" | "don" | "gift" | "years";
const METRICS: { id: Metric; label: string; short: string }[] = [
  { id: "total", label: "Total declared", short: "total declared" },
  { id: "earn", label: "Outside earnings", short: "outside earnings" },
  { id: "don", label: "Donations & support", short: "donations & support" },
  { id: "gift", label: "Gifts & hospitality", short: "gifts & hospitality" },
  { id: "years", label: "Years served", short: "years served" },
];

const PAGE = 25;
const SALARY = 98599;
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
const SHARE_TOPIC = "MPs' interests";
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
const SITE_PATH = "civic10ds.co.uk/mp-financial-interests-disclosures-page";
// The small site tag on each card was removed; share images carry the brand instead.
function Brand(_: { short?: boolean }) {
  return null;
}
function CardHead({ title, short, share }: { title: string; short?: boolean; share?: () => ShareSpec }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="flex items-center gap-1">
        <Brand short={short} />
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
const TBL_CSS = "@media (max-width: 767px){.mp-tbl th,.mp-tbl td{padding-left:8px !important;padding-right:8px !important;font-size:13px}.mp-tbl th{font-size:10px}.mp-tbl td:first-child,.mp-tbl th:first-child{padding-left:14px !important}.mp-tbl td:first-child{overflow-wrap:anywhere}}";

const xds = datasource.define({ mps: "mps", ids: "ids" });
const idSel = q.select({ name: "MP", id: "Member ID" });
const REG_URL = "https://www.parliament.uk/mps-lords-and-offices/standards-and-financial-interests/parliamentary-commissioner-for-standards/registers-of-interests/register-of-members-financial-interests/";
function Src({ label, url }: { label: string; url: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className="font-medium text-[var(--c-ink)] underline underline-offset-2">
      {label}
    </a>
  );
}
function findDeep(id: string): HTMLElement | null {
  const roots: any[] = [document];
  for (let i = 0; i < roots.length && i < 500; i++) {
    const r = roots[i];
    const hit = (r.getElementById && r.getElementById(id)) || r.querySelector(`[data-share-id="${id}"]`);
    if (hit) return hit as HTMLElement;
    r.querySelectorAll("*").forEach((e: any) => e.shadowRoot && roots.push(e.shadowRoot));
  }
  return null;
}
function goTo(id: string): boolean {
  const el = findDeep(id);
  if (!el) return false;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 84, behavior: "smooth" });
  try {
    history.replaceState(null, "", "#" + id);
  } catch (e) {}
  return true;
}
const NAV: [string, string][] = [
  ["top-10", "Top 10 MPs"],
  ["by-party", "By party"],
  ["every-mp", "Every MP"],
  ["outside-money", "Outside work and pay"],
  ["what-mps-own", "Property and shares"],
  ["mp-offices", "Family and office costs"],
  ["ministers-and-parties", "Ministers and party donations"],
  ["over-time", "Month by month"],
  ["about-the-register", "About These Figures"],
];
function PageNav() {
  return (
    <nav aria-label="On this page" className="flex flex-wrap items-center gap-2 text-xs">
      <span className="pr-1 font-semibold uppercase tracking-wider text-muted-foreground">On this page</span>
      {NAV.map(([id, label]) => (
        <a
          key={id}
          href={"#" + id}
          onClick={(e) => {
            if (goTo(id)) e.preventDefault();
          }}
          className="rounded-full border bg-card px-3 py-1 font-semibold hover:border-[var(--c-ink)] hover:text-[var(--c-ink)]"
        >
          {label}
        </a>
      ))}
    </nav>
  );
}

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Title", initialValue: "Who Declares What: Every MP's Registered Financial Interests" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Subtitle",
    initialValue:
      "Every sitting MP in the House of Commons, with their party, constituency, years served and the interests they have declared on the Parliament register.",
  });
  const salaryNote = useTextSetting({
    name: "salary-note",
    label: "Salary note",
    initialValue:
      "Every MP is paid a basic salary of £98,599 (IPSA, from 1 April 2026). Ministerial and other parliamentary pay is set separately and is not part of this register, so the figures below are interests declared on top of that salary.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Source: UK Parliament Register of Members' Financial Interests, via the Parliament Members API. Figures are the sum of the amounts shown on each MP's current register entries, so they can span several years. Where an entry gives a rate (for example per year or per quarter), one period's figure is counted. 'Donations & support' covers money and help given to support an MP's activities, such as staff and office costs or all-party group secretariats, and is not personal income. Some MPs donate declared earnings to charity; that is not deducted here. Amounts are as declared, not independently audited.",
  });

  const { data, status, hasNextPage, fetchNextPage, isFetchingNextPage } = useRecords({ from: xds.mps, select, count: 100 });

  // Page size is capped at 100, so keep loading until every MP is in
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [data, hasNextPage, isFetchingNextPage]);

  const idq: any = useRecords({ from: xds.ids, select: idSel, count: 100 });
  useEffect(() => {
    if (idq.hasNextPage && !idq.isFetching) idq.fetchNextPage();
  }, [idq.hasNextPage, idq.isFetching]);
  const idMap = useMemo(() => {
    const o: Record<string, number> = {};
    (idq.data?.pages.flatMap((p: any) => p.items) ?? []).forEach((it: any) => {
      const f = it.fields as any;
      if (f.name) o[String(f.name)] = Number(f.id) || 0;
    });
    return o;
  }, [idq.data]);
  const mpUrl = (name: string) =>
    idMap[name] ? `https://members.parliament.uk/member/${idMap[name]}/registeredinterests` : "https://members.parliament.uk/members/commons?SearchText=" + encodeURIComponent(name);
  const [term, setTerm] = useState("");
  const [party, setParty] = useState("all");
  const [metric, setMetric] = useState<Metric>("total");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);

  const rows: Row[] = useMemo(
    () =>
      (data?.pages.flatMap((p) => p.items) ?? [])
        .map((item: any, i: number) => {
          const f = item.fields as any;
          const earn = toNum(f.earn);
          const don = toNum(f.don);
          const gift = toNum(f.gift);
          return {
            key: String(item.id ?? i),
            name: String(f.name ?? "").trim(),
            constituency: String(f.constituency ?? "").trim(),
            party: String(f.party ?? "").trim() || "Independent",
            earn,
            don,
            gift,
            total: earn + don + gift,
            years: toNum(f.years) || yearsSince(toDate(f.since)),
            since: toDate(f.since),
            charity: toNum(f.charity),
          } as Row;
        })
        .filter((r: Row) => r.name) as Row[],
    [data]
  );

  const latest = useMemo(() => {
    const ds = (data?.pages.flatMap((p) => p.items) ?? []).map((i: any) => toDate((i.fields as any).verified)).filter(Boolean) as Date[];
    return ds.length ? new Date(Math.max(...ds.map((d) => d.getTime()))) : null;
  }, [data]);

  const parties = useMemo(() => {
    const c: Record<string, number> = {};
    rows.forEach((r) => (c[r.party] = (c[r.party] ?? 0) + 1));
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [rows]);

  const partyRows = useMemo(() => {
    const m: Record<string, { n: number; earnN: number; earn: number; total: number }> = {};
    rows.forEach((r) => {
      const p = m[r.party] ?? (m[r.party] = { n: 0, earnN: 0, earn: 0, total: 0 });
      p.n += 1;
      if (r.earn > 0) p.earnN += 1;
      p.earn += r.earn;
      p.total += r.total;
    });
    return Object.entries(m).sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]));
  }, [rows]);
  const allEarnN = rows.filter((r) => r.earn > 0).length;
  const allEarn = rows.reduce((s, r) => s + r.earn, 0);
  const allTotal = rows.reduce((s, r) => s + r.total, 0);

  const filtered = useMemo(() => {
    const t = term.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (party !== "all" && r.party !== party) return false;
      if (!t) return true;
      return (r.name + " " + r.constituency + " " + r.party).toLowerCase().includes(t);
    });
    return list.sort((a, b) => (b[metric] as number) - (a[metric] as number) || a.name.localeCompare(b.name));
  }, [rows, term, party, metric]);

  useEffect(() => {
    setShown(PAGE);
    setOpen(null);
  }, [term, party, metric]);

  const top = filtered.slice(0, 10);
  const topMax = Math.max(1, ...top.map((r) => r[metric] as number));
  const m = METRICS.find((x) => x.id === metric)!;
  const fmtMetric = (r: Row) => (metric === "years" ? r.years.toFixed(1) + " yrs" : gbp(r[metric] as number));

  const sumEarn = filtered.reduce((s, r) => s + r.earn, 0);
  const sumDon = filtered.reduce((s, r) => s + r.don, 0);
  const sumGift = filtered.reduce((s, r) => s + r.gift, 0);
  const sumChar = filtered.reduce((s, r) => s + r.charity, 0);
  const withEarn = filtered.filter((r) => r.earn > 0).length;
  const visible = filtered.slice(0, shown);
  const loadingAll = status === "pending" || hasNextPage || isFetchingNextPage;

  const REG_DATE = latest ? format(latest, "d MMM yyyy") : undefined;
  const REG_SRC = "Source: UK Parliament · Register of Members' Financial Interests" + (REG_DATE ? ", as at " + REG_DATE : "");
  const sel = (party === "all" ? "All parties" : party) + (term.trim() ? ', matching "' + term.trim() + '"' : "");
  const everyone = party === "all" && !term.trim();
  const TOP_N = 10;
  const specTop = (): ShareSpec => ({
    id: "top-10",
    title: "MPs' declared interests: top " + Math.min(TOP_N, top.length) + " by " + m.short,
    topic: "MPs' interests",
    date: REG_DATE,
    subtitle: sel + ". As registered, not annual income",
    bars: top.slice(0, TOP_N).map((r, i) => ({ label: i + 1 + ". " + r.name + " (" + r.party + ")", value: r[metric] as number, text: metric === "years" ? r.years.toFixed(1) + " yrs" : short(r[metric] as number) })),
    foot: REG_SRC,
  });
  const PARTY_N = 10;
  const specParty = (): ShareSpec => ({
    id: "by-party",
    title: "MPs with declared outside earnings, by party",
    topic: "MPs' interests",
    date: REG_DATE,
    headline: rows.length ? `${nf.format(allEarnN)} of ${nf.format(rows.length)} MPs (${Math.round((allEarnN / rows.length) * 100)}%) declare outside earnings` : undefined,
    subtitle: "All " + nf.format(rows.length) + " sitting MPs. Parties with 5 or more MPs, ranked by share",
    bars: partyRows
      .filter(([, v]) => v.n >= 5)
      .slice(0, PARTY_N)
      .sort((a, b) => (b[1].n ? b[1].earnN / b[1].n : 0) - (a[1].n ? a[1].earnN / a[1].n : 0) || b[1].n - a[1].n)
      .map(([p, v]) => ({ label: p, value: v.n ? v.earnN / v.n : 0, text: nf.format(v.earnN) + " of " + nf.format(v.n) + " (" + Math.round((v.earnN / v.n) * 100) + "%)", color: partyColour(p) })),
    foot: REG_SRC,
  });

  const specAll = (): ShareSpec => ({
    id: "every-mp",
    title: "MPs' declared interests, ranked by " + m.short,
    topic: "MPs' interests",
    date: REG_DATE,
    subtitle: sel + ". As registered, not annual income",
    table: {
      head: ["MP", "Party", m.label],
      rows: filtered.slice(0, 6).map((r) => [r.name, r.party, metric === "years" ? r.years.toFixed(1) + " yrs" : short(r[metric] as number)]),
    },
    foot: REG_SRC,
  });
  const statHeadline = (l: string): string | undefined => {
    if (!everyone || !rows.length) return undefined;
    if (l === "MPs shown") return `${nf.format(withEarn)} of ${nf.format(filtered.length)} MPs declare outside earnings`;
    if (l === "Earnings") return `MPs have declared ${short(sumEarn)} in outside earnings on the current register`;
    if (l === "Donations") return `MPs have declared ${short(sumDon)} in donations and support for their work`;
    if (l === "Gifts") return `MPs have declared ${short(sumGift)} in gifts, benefits and hospitality`;
    return undefined;
  };
  const specStat = (s: { l: string; v: string; s: string }): ShareSpec => ({
    id: "mp-" + s.l.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    title: "MPs' declared interests: " + s.l.toLowerCase(),
    topic: "MPs' interests",
    date: REG_DATE,
    headline: statHeadline(s.l),
    subtitle: sel + ". As registered, not annual income",
    figure: s.v,
    figureNote: s.s,
    foot: REG_SRC,
  });

  // Open a shared link: scroll to the card and highlight it briefly
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (loadingAll) return;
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
  }, [loadingAll]);

  const th = (id: Metric, label: string, hide?: boolean) => (
    <th className={"px-4 py-3 text-right" + (hide ? " hidden md:table-cell" : "")}>
      <button
        onClick={() => setMetric(id)}
        className={"inline-flex items-center gap-1 uppercase tracking-wider " + (metric === id ? "text-foreground" : "hover:text-foreground")}
      >
        {label}
        {metric === id ? <span aria-hidden>▼</span> : null}
      </button>
    </th>
  );

  return (
    <div ref={rootRef} className="container py-8 md:py-10">
      <div className="content space-y-6">
        <div className="max-w-3xl">
          <style>{C10_CSS}</style>
          <Eyebrow>MPs' interests</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
        </div>
        <PageNav />

        {status === "error" && (
          <p className="rounded-xl border p-6 text-center text-muted-foreground">The register couldn't be loaded. Please refresh the page.</p>
        )}
        {status === "pending" && <Skeleton className="h-96 rounded-2xl" />}

        {status === "success" && (
          <>
            <div className="rounded-[22px] border bg-muted/40 p-4 text-sm text-muted-foreground">{salaryNote}</div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { l: "MPs shown", v: nf.format(filtered.length), s: nf.format(withEarn) + " declare outside earnings" },
                { l: "Earnings", v: short(sumEarn), s: sumChar > 0 ? "Outside earnings declared; " + short(sumChar) + " marked as donated to charity" : "Outside earnings declared" },
                { l: "Donations", v: short(sumDon), s: "Donations & support for MP work; not personal income" },
                { l: "Gifts", v: short(sumGift), s: "Gifts, benefits & hospitality" },
              ].map((s, c10i) => (
                <div key={s.l} data-share-id={"mp-" + s.l.toLowerCase().replace(/[^a-z0-9]+/g, "-")} className={"flex flex-col rounded-[22px] border bg-card p-4 shadow-sm" + (c10i === 0 ? " c10-lead" : "")}>
                  <CardHead title={s.l} short share={() => specStat(s)} />
                  <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-tight">{s.v}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{s.s}</p>
                  <BrandStrip pad="p4s" />
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 md:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="Search by MP, constituency or party"
                  className="h-11 w-full rounded-full border bg-card pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <select
                value={party}
                onChange={(e) => setParty(e.target.value)}
                aria-label="Filter by party"
                className="h-11 rounded-full border bg-card px-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="all">All parties ({rows.length})</option>
                {parties.map(([p, n]) => (
                  <option key={p} value={p}>
                    {p} ({n})
                  </option>
                ))}
              </select>
              <select
                value={metric}
                onChange={(e) => setMetric(e.target.value as Metric)}
                aria-label="Sort by"
                className="h-11 rounded-full border bg-card px-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              >
                {METRICS.map((x) => (
                  <option key={x.id} value={x.id}>
                    Sort by {x.label.toLowerCase()}
                  </option>
                ))}
              </select>
            </div>

            <div data-share-id="top-10" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm">
              <div className="mb-3"><CardHead title="Top 10" share={specTop} /></div>
              <h3 className="text-base font-semibold">MPs' declared interests: top 10 by {m.short}</h3>
              <p className="mb-4 text-xs text-muted-foreground">
                {party === "all" ? "All parties" : party}
                {term.trim() ? ` · matching "${term.trim()}"` : ""} · as registered, not annual income
              </p>
              {top.length === 0 || topMax <= 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">Nothing to show for this selection.</p>
              ) : (
                <ol className="space-y-2.5">
                  {top.map((r, i) => (
                    <li key={r.key}>
                     <a
                      href={mpUrl(r.name)}
                      target="_blank"
                      rel="noreferrer"
                      title="See the official register entry"
                      className="-mx-2 grid grid-cols-[1.5rem_minmax(0,11rem)_1fr_5.5rem] items-center gap-3 rounded-md px-2 py-0.5 text-sm hover:bg-muted/60 md:grid-cols-[1.5rem_14rem_1fr_6.5rem]"
                     >
                      <span className="text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                      <span className="truncate font-medium" title={r.name + " (" + r.party + ")"}>
                        <span className="mr-2 inline-block h-2 w-2 rounded-full align-middle" style={{ background: partyColour(r.party) }} />
                        {r.name}
                      </span>
                      <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full"
                          style={{ width: Math.max(((r[metric] as number) / topMax) * 100, (r[metric] as number) > 0 ? 1.5 : 0) + "%", background: "var(--c-ink)" }}
                        />
                      </div>
                      <span className="text-right font-semibold tabular-nums">{metric === "years" ? r.years.toFixed(1) + " yrs" : short(r[metric] as number)}</span>
                     </a>
                    </li>
                  ))}
                </ol>
              )}
              <p className="mt-4 text-xs text-muted-foreground">
                Tap an MP to open their official register entry. Source: <Src label="UK Parliament, Register of Members' Financial Interests" url={REG_URL} />.
              </p>
              <BrandStrip pad="p5s" />
            </div>

            <div data-share-id="by-party" className="overflow-hidden rounded-[22px] border bg-card shadow-sm">
              <div className="p-5 pb-3">
                <CardHead title="By party" share={specParty} />
                <h3 className="mt-3 text-base font-semibold">MPs' Declared Interests by Party</h3>
                <p className="text-xs text-muted-foreground">All {nf.format(rows.length)} sitting MPs, whatever the search above. Parties ordered by number of MPs. Tap a party to list its MPs in the table below.</p>
              </div>
              <style>{TBL_CSS}</style>
              <table className="mp-tbl w-full text-sm">
                <thead>
                  <tr className="border-y bg-muted/50 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-2.5">Party</th>
                    <th className="px-4 py-2.5 text-right">MPs</th>
                    <th className="px-4 py-2.5 text-right">With outside earnings</th>
                    <th className="hidden px-4 py-2.5 text-right md:table-cell">Outside earnings</th>
                    <th className="px-4 py-2.5 text-right">Total declared</th>
                  </tr>
                </thead>
                <tbody>
                  {partyRows.map(([p, v]) => (
                    <tr
                      key={p}
                      title={"Show " + p + " MPs in the table below"}
                      className="cursor-pointer border-b last:border-0 hover:bg-muted/30"
                      onClick={() => {
                        setTerm("");
                        setParty(p);
                        setTimeout(() => goTo("every-mp"), 60);
                      }}
                    >
                      <td className="px-5 py-2.5 font-medium">
                        <span className="mr-2 inline-block h-2 w-2 rounded-full align-middle" style={{ background: partyColour(p) }} />
                        {p}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{nf.format(v.n)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {nf.format(v.earnN)}
                        <span className="ml-1 text-xs text-muted-foreground">({Math.round((v.earnN / v.n) * 100)}%)</span>
                      </td>
                      <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{v.earn ? short(v.earn) : "–"}</td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{v.total ? short(v.total) : "–"}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t bg-muted/40 font-semibold">
                    <td className="px-5 py-3">All MPs</td>
                    <td className="px-4 py-3 text-right tabular-nums">{nf.format(rows.length)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {nf.format(allEarnN)}
                      <span className="ml-1 text-xs font-normal text-muted-foreground">({rows.length ? Math.round((allEarnN / rows.length) * 100) : 0}%)</span>
                    </td>
                    <td className="hidden px-4 py-3 text-right tabular-nums md:table-cell">{short(allEarn)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{short(allTotal)}</td>
                  </tr>
                </tfoot>
              </table>
              <p className="border-t px-5 py-3 text-xs text-muted-foreground">
                Larger parties have more MPs, so their totals are naturally bigger; the "with outside earnings" share is the fairer comparison. Source: <Src label="UK Parliament, Register of Members' Financial Interests" url={REG_URL} />.
              </p>
            </div>

            {false && (
            <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm">
              <div className="mb-1"><CardHead title="About the register" /></div>
              <ExpandInfo q="What counts as outside earnings?">
                Money an MP is paid for work outside their job as an MP: for example a second job, a directorship, speeches, writing, media appearances or consultancy. It is declared under "Employment and earnings" on the register. It is on top of the MP's basic salary of £98,599.
              </ExpandInfo>
              <ExpandInfo q="What are donations and support?">
                Money or help given to support an MP's work, such as paying for staff, research, office costs or the running of a group the MP chairs. It is not paid to the MP personally. Donations to a political party are recorded separately by the Electoral Commission and are not shown here.
              </ExpandInfo>
              <ExpandInfo q="What are gifts and hospitality?">
                Gifts, tickets, meals, travel and other benefits an MP or their partner receives that relate to being an MP, from sources in the UK or abroad. Only items above a set value have to be registered.
              </ExpandInfo>
              <ExpandInfo q="What is not counted in these figures?">
                The register has other categories that are not added up here: visits abroad, land and property, shareholdings, family members employed, and miscellaneous interests. You can see them on each MP's official register entry (open a row in the table below and follow the link). Ministers' extra pay is also not part of the register.
              </ExpandInfo>
              <ExpandInfo q="Why can one MP's total cover several years?">
                The figures add up the amounts on each MP's current register entries. Some entries stay on the register for a year or more, so a total can include payments from more than one year. Where an entry gives a rate, such as a monthly fee, one payment is counted. Amounts are as the MP declared them; they are not audited.
              </ExpandInfo>
              <p className="pt-3 text-sm text-muted-foreground">
                For seats, polling and new laws, see our{" "}
                <a href="/parliament-polling-legislation-tracker-page" className="font-medium text-foreground underline underline-offset-2">Parliament & Politics page</a>.
              </p>
              <BrandStrip pad="p5s" />
            </div>
            )}

            <div id="every-mp" data-share-id="every-mp" className="overflow-hidden rounded-[22px] border bg-card shadow-sm">
              <div className="p-5 pb-3">
                <CardHead title="Every MP" share={specAll} />
                <h3 className="mt-3 text-base font-semibold">Every MP's Declared Interests</h3>
                <p className="text-xs text-muted-foreground">Tap a column heading to sort, or a row for details. On a phone, open a row to see donations and gifts.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="mp-tbl w-full text-sm md:min-w-[820px]">
                  <thead>
                    <tr className="border-b bg-muted/50 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-3">MP</th>
                      {th("years", "Years", true)}
                      {th("earn", "Outside earnings")}
                      {th("don", "Donations & support", true)}
                      {th("gift", "Gifts", true)}
                      {th("total", "Total")}
                      <th className="w-10 px-2 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => {
                      const isOpen = open === r.key;
                      const parts = [
                        { l: "Outside earnings", v: r.earn, c: "bg-primary" },
                        { l: "Donations & support", v: r.don, c: "bg-primary/55" },
                        { l: "Gifts & hospitality", v: r.gift, c: "bg-primary/25" },
                      ];
                      return (
                        <Fragment key={r.key}>
                          <tr className="cursor-pointer border-b hover:bg-muted/30" onClick={() => setOpen(isOpen ? null : r.key)}>
                            <td className="px-4 py-2.5">
                              <div className="font-medium">{r.name}</div>
                              <div className="text-xs text-muted-foreground">
                                <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: partyColour(r.party) }} />
                                {r.party} · {r.constituency || "Constituency not listed"}
                              </div>
                            </td>
                            <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{r.years ? r.years.toFixed(1) : "–"}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">
                              {r.earn ? gbp(r.earn) : "–"}
                              {r.charity > 0 && <div className="text-[11px] text-muted-foreground">{short(r.charity)} donated to charity</div>}
                            </td>
                            <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{r.don ? gbp(r.don) : "–"}</td>
                            <td className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{r.gift ? gbp(r.gift) : "–"}</td>
                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{r.total ? gbp(r.total) : "–"}</td>
                            <td className="px-2 py-2.5 text-muted-foreground">
                              <ChevronDown className={"h-4 w-4 transition-transform " + (isOpen ? "rotate-180" : "")} />
                            </td>
                          </tr>
                          {isOpen && (
                            <tr className="border-b bg-muted/20">
                              <td colSpan={7} className="px-4 py-4">
                                <div className="grid gap-4 md:grid-cols-2">
                                  <div className="space-y-1 text-sm">
                                    <p><span className="text-muted-foreground">Constituency:</span> {r.constituency || "Not listed"}</p>
                                    <p><span className="text-muted-foreground">Party:</span> {r.party}</p>
                                    {r.charity > 0 && (
                                      <p>
                                        <span className="text-muted-foreground">Earnings marked as donated to charity:</span> {gbp(r.charity)}
                                      </p>
                                    )}
                                    {r.earn > 0 && (
                                      <p>
                                        <span className="text-muted-foreground">Outside earnings compared with the basic MP salary (£98,599):</span>{" "}
                                        {Math.round((r.earn / SALARY) * 100)}%
                                        <span className="text-xs text-muted-foreground"> (entries can cover more than one year)</span>
                                      </p>
                                    )}
                                    <p>
                                      <span className="text-muted-foreground">Current term began:</span>{" "}
                                      {r.since ? format(r.since, "d MMM yyyy") : "Not listed"}
                                      {r.years ? ` · ${r.years.toFixed(1)} years as an MP in total` : ""}
                                    </p>
                                    <p>
                                      <a
                                        className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline"
                                        href={mpUrl(r.name)}
                                        target="_blank"
                                        rel="noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        See the official register entry <ExternalLink className="h-3.5 w-3.5" />
                                      </a>
                                    </p>
                                  </div>
                                  <div>
                                    <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                                      {r.total > 0 &&
                                        parts.map((p) => (
                                          <div key={p.l} className={p.c} style={{ width: (p.v / r.total) * 100 + "%" }} />
                                        ))}
                                    </div>
                                    <ul className="mt-2 space-y-1 text-sm">
                                      {parts.map((p) => (
                                        <li key={p.l} className="flex items-center justify-between gap-3">
                                          <span className="flex items-center gap-2">
                                            <span className={"inline-block h-2.5 w-2.5 rounded-full " + p.c} />
                                            {p.l}
                                          </span>
                                          <span className="tabular-nums">{gbp(p.v)}</span>
                                        </li>
                                      ))}
                                      <li className="flex items-center justify-between gap-3 border-t pt-1 font-semibold">
                                        <span>Total declared</span>
                                        <span className="tabular-nums">{gbp(r.total)}</span>
                                      </li>
                                    </ul>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                    {visible.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                          No MPs match your search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t bg-muted/40 font-semibold">
                      <td className="px-4 py-3">All {nf.format(filtered.length)} MPs shown</td>
                      <td className="hidden md:table-cell" />
                      <td className="px-4 py-3 text-right tabular-nums">{gbp(sumEarn)}</td>
                      <td className="hidden px-4 py-3 text-right tabular-nums md:table-cell">{gbp(sumDon)}</td>
                      <td className="hidden px-4 py-3 text-right tabular-nums md:table-cell">{gbp(sumGift)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{gbp(sumEarn + sumDon + sumGift)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
              {filtered.length > shown ? (
                <div className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground">
                  <span>
                    Showing {nf.format(shown)} of {nf.format(filtered.length)} MPs
                  </span>
                  <Button variant="outline" size="sm" className="rounded-full" onClick={() => setShown(shown + PAGE)}>
                    Show More MPs
                  </Button>
                </div>
              ) : (
                <div className="border-t px-4 py-3 text-sm text-muted-foreground">
                  {loadingAll ? "Loading every MP…" : `Showing all ${nf.format(filtered.length)} MPs`}
                </div>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              {footnote}
              {latest ? ` Last refreshed ${format(latest, "d MMM yyyy")}.` : ""} See the <Src label="official register" url={REG_URL} />.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
