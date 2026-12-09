import { useRecords, q, datasource } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";

const ds = datasource.define({ kpis: "kpis", parties: "parties", mps: "mps", polls: "polls" });
const mpSel = q.select({ name: "MP Name", constituency: "Constituency", party: "Party" });
const pollSel = q.select({ party: "Party", share: "Vote Share (%)" });
// Seats won at the general election of 4 July 2024 (UK Parliament election results; independents 6 and the Speaker 1 make up the 650)
const GE2024: Record<string, number> = {
  Labour: 411, Conservative: 121, "Liberal Democrat": 72, "Scottish National Party": 9, "Sinn Féin": 7, Independent: 6,
  "Reform UK": 5, "Democratic Unionist Party": 5, "Green Party": 4, "Plaid Cymru": 4, "Social Democratic & Labour Party": 2,
  Alliance: 1, "Ulster Unionist Party": 1, "Traditional Unionist Voice": 1, Speaker: 1,
};
const GE_URL = "https://electionresults.parliament.uk/general-elections/6/political-parties";
const normParty = (p: string) => p.replace(/\s*\(co-op\)/i, "").trim();
const pollName = (p: string) => (p === "SNP" ? "Scottish National Party" : p);
const kpiSel = q.select({ name: "Metric Name", value: "Value", sub: "Subtext" });
const partySel = q.select({ party: "Party", seats: "Seats", status: "Status" });

const PARTY_BG: Record<string, string> = {
  Labour: "bg-red-600",
  Conservative: "bg-blue-700",
  "Liberal Democrat": "bg-amber-500",
  "Reform UK": "bg-cyan-500",
  "Scottish National Party": "bg-yellow-400",
  "Green Party": "bg-green-600",
  "Plaid Cymru": "bg-emerald-800",
  "Democratic Unionist Party": "bg-red-900",
  "Sinn Féin": "bg-teal-700",
  "Social Democratic & Labour Party": "bg-teal-500",
  "Your Party": "bg-purple-500",
  Alliance: "bg-yellow-500",
  "Restore Britain": "bg-sky-600",
  "Traditional Unionist Voice": "bg-blue-900",
  "Ulster Unionist Party": "bg-blue-400",
  Independent: "bg-slate-400",
  Speaker: "bg-stone-500",
};
const bg = (p: string) => PARTY_BG[p] ?? "bg-slate-400";
// The same party colours as hex, used only to identify parties in share images
const PARTY_HEX: Record<string, string> = {
  Labour: "#dc2626",
  Conservative: "#1d4ed8",
  "Liberal Democrat": "#f59e0b",
  "Reform UK": "#06b6d4",
  "Scottish National Party": "var(--c-signal)",
  "Green Party": "#16a34a",
  "Plaid Cymru": "#065f46",
  "Democratic Unionist Party": "#7f1d1d",
  "Sinn Féin": "#0f766e",
  "Social Democratic & Labour Party": "#14b8a6",
  "Your Party": "#a855f7",
  Alliance: "#eab308",
  "Restore Britain": "#0284c7",
  "Traditional Unionist Voice": "#1e3a8a",
  "Ulster Unionist Party": "#60a5fa",
  Independent: "var(--c-muted)",
  Speaker: "#78716c",
};

const KPI_ORDER = ["Governing Seats", "Opposition Strength", "Working Majority", "By-Election Defeats"];

const STATUS_PILL: Record<string, string> = {
  Government: "bg-[var(--c-raised)] text-[var(--c-ink)] dark:bg-[var(--c-ink)]/30 dark:text-[var(--c-comp)]",
  "Official Opposition": "bg-[var(--c-raised)] text-[var(--c-ink)] dark:bg-[var(--c-comp)]/20 dark:text-[var(--c-raised)]",
};
const pill = (s: string) => STATUS_PILL[s] ?? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";

const SITE_PATH = "civic10ds.co.uk/parliament-polling-legislation-tracker-page";
const SEATS_URL = "https://members.parliament.uk/parties/Commons";
const LINK = "font-medium text-foreground underline underline-offset-2";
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
const SHARE_TOPIC = "Parliament";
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
function CardFoot({ href, label }: { href: string; label: string }) {
  return (
    <div className="mt-auto pt-3">
      <BrandStrip pad="p5s" compact><div className="flex items-center justify-between gap-2 min-w-0">
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground">{label}</a>
      </div></BrandStrip>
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

function num(v: unknown): number {
  if (typeof v === "number") return isNaN(v) ? 0 : v;
  const n = parseFloat(String(v ?? "").replace(/[^0-9.\-]/g, ""));
  return isNaN(n) ? 0 : n;
}

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Title", initialValue: "Parliament at a Glance" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Subtitle",
    initialValue: "Who holds the 650 seats in the House of Commons right now, and what that means for the Government's ability to pass its plans.",
  });
  const note = useTextSetting({
    name: "note",
    label: "Note",
    initialValue:
      "Seats come from Parliament's own daily record of the state of the parties. The Speaker and Sinn Féin (who do not take their seats) do not vote, so the working majority counts only the MPs who can. A working majority is the Government's seats minus every other voting MP.",
  });

  const kq = useRecords({ from: ds.kpis, select: kpiSel, count: 100 });
  const pq = useRecords({ from: ds.parties, select: partySel, count: 100 });
  useEffect(() => {
    [kq, pq].forEach((r) => {
      if (r.hasNextPage && !r.isFetchingNextPage) r.fetchNextPage();
    });
  }, [kq.data, pq.data, kq.hasNextPage, pq.hasNextPage]);

  const [all, setAll] = useState(false);
  const [openParty, setOpenParty] = useState<string | null>(null);
  const [allMps, setAllMps] = useState(false);
  const mq = useRecords({ from: ds.mps, select: mpSel, count: 100 });
  const plq = useRecords({ from: ds.polls, select: pollSel, count: 20 });
  useEffect(() => {
    if (mq.hasNextPage && !mq.isFetchingNextPage) mq.fetchNextPage();
  }, [mq.data, mq.hasNextPage, mq.isFetchingNextPage]);
  useEffect(() => setAllMps(false), [openParty]);
  const rowsOf = (r: any): any[] => (r.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);

  const kpis = useMemo(() => {
    const rows = rowsOf(kq).map((f: any) => ({ name: String(f.name ?? "").trim(), value: num(f.value), sub: String(f.sub ?? "") })).filter((k) => k.name);
    const idx = (n: string) => (KPI_ORDER.indexOf(n) === -1 ? 99 : KPI_ORDER.indexOf(n));
    return rows.sort((a, b) => idx(a.name) - idx(b.name));
  }, [kq.data]);

  const parties = useMemo(
    () =>
      rowsOf(pq)
        .map((f: any) => ({ party: String(f.party ?? "").trim(), seats: num(f.seats), status: String(f.status ?? "").trim() }))
        .filter((p) => p.party && p.seats > 0)
        .sort((a, b) => b.seats - a.seats || a.party.localeCompare(b.party)),
    [pq.data]
  );
  const total = parties.reduce((s, p) => s + p.seats, 0);
  const mpsByParty = useMemo(() => {
    const m: Record<string, { name: string; constituency: string }[]> = {};
    rowsOf(mq).forEach((f: any) => {
      const name = String(f.name ?? "").trim();
      if (!name) return;
      const p = normParty(String(f.party ?? "").trim() || "Independent");
      (m[p] = m[p] ?? []).push({ name, constituency: String(f.constituency ?? "").trim() });
    });
    Object.values(m).forEach((l) => l.sort((a, b) => a.name.localeCompare(b.name)));
    return m;
  }, [mq.data]);
  const pollOf = useMemo(() => {
    const m: Record<string, number> = {};
    rowsOf(plq).forEach((f: any) => {
      let s = num(f.share);
      if (s > 0 && s <= 1) s = s * 100;
      const p = pollName(String(f.party ?? "").trim());
      if (p && p !== "Others") m[p] = s;
    });
    return m;
  }, [plq.data]);
  const mpsLoading = mq.status === "pending" || mq.hasNextPage || mq.isFetchingNextPage;
  const needed = Math.floor(total / 2) + 1;
  const loading = [kq, pq].some((r) => r.status === "pending" || r.hasNextPage || r.isFetchingNextPage);
  const failed = [kq, pq].some((r) => r.status === "error");
  const listed = all ? parties : parties.slice(0, 8);
  const wm = kpis.find((k) => k.name === "Working Majority")?.value ?? null;
  const rebelsNeeded = wm !== null && wm > 0 ? Math.floor(wm / 2) + 1 : null;

  const PARL_SRC = "Source: UK Parliament · State of the parties, updated daily";
  const TODAY = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const PARTY_N = 10;
  const specParties = (): ShareSpec => ({
    id: "state-of-the-parties",
    title: "House of Commons Seats by Party",
    topic: "Parliament",
    date: TODAY,
    headline: parties[0] && total ? `${parties[0].party} holds ${parties[0].seats} of the ${total} seats in the House of Commons` : undefined,
    subtitle: total + " seats. A majority of the whole House is " + needed + (parties.length > PARTY_N ? ". The " + PARTY_N + " largest of " + parties.length + " parties and groups shown" : ""),
    bars: parties.slice(0, PARTY_N).map((p) => ({ label: p.party, value: p.seats, text: p.seats + " (" + ((p.seats / total) * 100).toFixed(1) + "%)", color: PARTY_HEX[p.party] ?? "var(--c-muted)" })),
    foot: PARL_SRC,
  });
  const kpiHeadline = (name: string, v: number): string | undefined => {
    if (name === "Governing Seats" && total) return `The governing party holds ${v} of the ${total} seats in the House of Commons`;
    if (name === "Working Majority") return `The Government's working majority in the Commons is ${v}`;
    return undefined;
  };
  const specKpi = (k: { name: string; value: number; sub: string }): ShareSpec => ({
    id: slug(k.name),
    title: "House of Commons: " + k.name.toLowerCase(),
    topic: "Parliament",
    date: TODAY,
    headline: kpiHeadline(k.name, k.value),
    subtitle: "UK Parliament, " + total + " seats",
    figure: String(k.value),
    figureNote: k.sub || undefined,
    foot: PARL_SRC,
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
      <div className="content space-y-6">
        <div className="max-w-3xl">
          <style>{C10_CSS}</style>
          <Eyebrow>Parliament</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
        </div>

        {failed && <p className="rounded-xl border p-6 text-center text-muted-foreground">The Parliament figures couldn't be loaded. Please refresh the page.</p>}
        {!failed && loading && <Skeleton className="h-80 rounded-2xl" />}

        {!failed && !loading && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {kpis.map((k, c10i) => (
                <div key={k.name} data-share-id={slug(k.name)} className={"flex flex-col rounded-[22px] border bg-card p-4 shadow-sm" + (c10i === 0 ? " c10-lead" : "")}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{k.name}</p>
                    <div className="-my-2 -mr-2 shrink-0"><ShareMenu spec={() => specKpi(k)} /></div>
                  </div>
                  <p className="mt-1.5 text-3xl font-bold tabular-nums tracking-tight">{k.value}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground lg:min-h-[2.6em]">{k.sub}</p>
                  <CardFoot href={SEATS_URL} label="UK Parliament" />
                </div>
              ))}
            </div>

            <div data-share-id="state-of-the-parties" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm">
              <div className="mb-3"><CardHead title="State of the parties" share={specParties} /></div>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-base font-semibold">House of Commons Seats by Party <span className="block text-xs font-normal text-muted-foreground sm:inline">Tap a party for more</span></h3>
                <span className="text-xs tabular-nums text-muted-foreground">{total} seats</span>
              </div>
              <div className="relative mt-4">
                <div className="flex h-6 overflow-hidden rounded-full bg-muted">
                  {parties.map((p) => (
                    <div key={p.party} className={bg(p.party)} style={{ width: (p.seats / total) * 100 + "%" }} title={p.party + ": " + p.seats} />
                  ))}
                </div>
                <div className="absolute -top-1.5 bottom-[-6px] w-px bg-foreground/70" style={{ left: "50%" }} />
              </div>
              <p className="mt-2 text-center text-[11px] text-muted-foreground">Line marks {needed} seats, a majority of the whole House</p>

              <ul className="mt-5 divide-y">
                {listed.map((p) => (
                  <li key={p.party}>
                  <button type="button" onClick={() => setOpenParty((o) => (o === p.party ? null : p.party))} aria-expanded={openParty === p.party} className="grid w-full grid-cols-[minmax(0,1fr)_3rem_4rem_1rem] items-center gap-3 rounded-lg py-2.5 text-left text-sm transition-colors hover:bg-muted/40 md:grid-cols-[14rem_1fr_3.5rem_4rem_11rem_1rem]">
                    <span className="flex min-w-0 items-center gap-2 font-medium">
                      <span className={"inline-block h-2.5 w-2.5 shrink-0 rounded-full " + bg(p.party)} />
                      <span className="truncate">{p.party}</span>
                    </span>
                    <div className="hidden h-2 overflow-hidden rounded-full bg-muted md:block">
                      <div className={"h-full rounded-full " + bg(p.party)} style={{ width: Math.max((p.seats / (parties[0]?.seats || 1)) * 100, 1.5) + "%" }} />
                    </div>
                    <span className="text-right font-bold tabular-nums">{p.seats}</span>
                    <span className="text-right text-xs tabular-nums text-muted-foreground">{((p.seats / total) * 100).toFixed(1)}%</span>
                    <span className={"hidden w-fit rounded-full px-2.5 py-0.5 text-xs font-medium md:inline-block " + pill(p.status)}>{p.status}</span>
                    <ChevronDown className={"h-4 w-4 text-muted-foreground transition-transform " + (openParty === p.party ? "rotate-180" : "")} />
                  </button>
                  {openParty === p.party ? (() => {
                    const ge = GE2024[p.party] ?? 0;
                    const diff = p.seats - ge;
                    const poll = pollOf[p.party];
                    const list = mpsByParty[p.party] ?? [];
                    const shownMps = allMps ? list : list.slice(0, 12);
                    return (
                      <div className="mb-3 rounded-xl border bg-muted/30 p-4 text-sm">
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div>
                            <p className="text-xs text-muted-foreground">Seats now</p>
                            <p className="text-lg font-bold tabular-nums">{p.seats} <span className="text-xs font-normal text-muted-foreground">({((p.seats / total) * 100).toFixed(1)}% of MPs)</span></p>
                            <p className="text-xs text-muted-foreground">{p.status}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Won at the July 2024 election</p>
                            <p className="text-lg font-bold tabular-nums">{ge}</p>
                            <p className="text-xs text-muted-foreground">{diff === 0 ? "No change since" : (diff > 0 ? "Up " : "Down ") + Math.abs(diff) + (Math.abs(diff) === 1 ? " seat" : " seats") + " since"}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Polling average</p>
                            <p className="text-lg font-bold tabular-nums">{poll !== undefined ? poll.toFixed(1) + "%" : "–"}</p>
                            <p className="text-xs text-muted-foreground">{poll !== undefined ? "Great Britain voting intention" : "Not shown separately in the polls"}</p>
                          </div>
                        </div>
                        {diff !== 0 ? (
                          <p className="mt-3 text-xs text-muted-foreground">Seats change between elections through by-elections, MPs switching party, and MPs losing or giving up the party whip.</p>
                        ) : null}
                        {p.party === "Speaker" ? (
                          <p className="mt-3 text-xs text-muted-foreground">The Speaker is elected by MPs to chair the Commons and stops being a party politician. The Speaker only votes to break a tie.</p>
                        ) : null}
                        <div className="mt-4 border-t pt-3">
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{p.party === "Speaker" ? "The Speaker" : p.party === "Independent" ? "Independent MPs" : "Its MPs"}{list.length ? ` (${list.length})` : ""}</p>
                          {mpsLoading && !list.length ? (
                            <p className="mt-2 text-xs text-muted-foreground">Loading MPs…</p>
                          ) : list.length ? (
                            <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                              {shownMps.map((m) => (
                                <li key={m.name + m.constituency} className="min-w-0 truncate">
                                  <span className="font-medium">{m.name}</span>
                                  <span className="text-muted-foreground"> · {m.constituency}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-2 text-xs text-muted-foreground">No MPs listed.</p>
                          )}
                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                            {list.length > 12 ? (
                              <button type="button" onClick={() => setAllMps((a) => !a)} className="text-xs font-medium underline underline-offset-2">{allMps ? "Show fewer" : `Show all ${list.length} MPs`}</button>
                            ) : null}
                            <a href="/mp-financial-interests-disclosures-page" className="text-xs font-medium underline underline-offset-2">See what they have declared</a>
                          </div>
                        </div>
                        <p className="mt-3 text-[11px] text-muted-foreground">
                          Sources: UK Parliament (seats and MPs, today); <a href={GE_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">UK Parliament election results</a> (2024 results); polling average from published polls.
                        </p>
                      </div>
                    );
                  })() : null}
                  </li>
                ))}
              </ul>
              {parties.length > 8 && (
                <Button variant="outline" size="sm" className="mt-3 rounded-full" onClick={() => setAll(!all)}>
                  {all ? "Show fewer parties" : "Show all " + parties.length + " parties"}
                </Button>
              )}
              <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3 text-sm font-semibold">
                <span>All {parties.length} parties and groups</span>
                <span className="tabular-nums">{total} seats · 100%</span>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Source: <a href={SEATS_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">UK Parliament, state of the parties</a>, updated daily.
              </p>
              <BrandStrip pad="p5s" />
            </div>

            <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-1"><CardHead title="How the numbers work" /></div>
              <ExpandInfo q="What is a working majority?">
                It is the number of seats the Government has over every other MP who can vote. The Speaker does not vote (except to break a tie), and Sinn Féin MPs do not take their seats, so neither is counted. A bigger working majority means the Government can lose more votes from its own side and still win.
              </ExpandInfo>
              {rebelsNeeded !== null ? (
                <ExpandInfo q="How many rebels would it take to defeat the Government?">
                  With a working majority of {wm}, the Government would lose a vote if {rebelsNeeded} of its own MPs voted against it and every other voting MP did the same. Each rebel who switches sides takes one vote away from the Government and adds one to the other side. In practice MPs also abstain, so real votes are rarely that simple.
                </ExpandInfo>
              ) : null}
              <ExpandInfo q={`Why are ${needed} seats a majority?`}>
                There are {total} MPs, so a party needs more than half of them, {needed}, to have a majority of the whole House. Because the Speaker and Sinn Féin do not vote, a government can in practice win votes with slightly fewer.
              </ExpandInfo>
              <ExpandInfo q="Why do the numbers change between elections?">
                MPs can leave or join a party, lose the whip and sit as independents, or be replaced at a by-election. The seat numbers here update every day from Parliament's own record, so they reflect those changes.
              </ExpandInfo>
              <p className="pt-3 text-sm text-muted-foreground">
                See what every MP has declared on the <a href="/mp-financial-interests-disclosures-page" className={LINK}>MP Financial Interests page</a>, or find your local MP in the <a href="/councils" className={LINK}>Council Directory</a>.
              </p>
              <BrandStrip pad="p5" />
            </div>
            <p className="text-xs text-muted-foreground">{note}</p>
          </>
        )}
      </div>
    </div>
  );
}
