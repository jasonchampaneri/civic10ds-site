import { useRecords, q, datasource } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ExternalLink, Search, Info, ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";
import { format } from "date-fns";
import { useEffect, useMemo, useRef, useState } from "react";

const ds = datasource.define({ polling: "polling", votes: "votes", bye: "byelections", hist: "pollhist", latest: "polllatest" });

const pollSel = q.select({ party: "Party", share: "Vote Share (%)", change: "7-Day Change", method: "Methodology / Source" });
const histSel = q.select({ date: "Date", lab: "Labour", con: "Conservative", ref: "Reform UK", ld: "Liberal Democrat", grn: "Green Party", n: "Pollsters" });
const latestSel = q.select({ end: "End date", fw: "Fieldwork", who: "Pollster", client: "Client", lab: "Labour", con: "Conservative", ref: "Reform UK", ld: "Liberal Democrat", grn: "Green Party", src: "Source", status: "Status" });
const voteSel = q.select({ date: "Date", title: "Bill / Motion", ayes: "Ayes", noes: "Noes", margin: "Margin", result: "Govt Result", reb: "Rebellions", link: "Link" });
const byeSel = q.select({ date: "Date", seat: "Constituency", party: "Winning Party", outcome: "Outcome", winner: "Winner Name", prev: "Previous Party" });

const PARTY_BG: Record<string, string> = {
  Labour: "bg-red-600",
  Conservative: "bg-blue-700",
  "Reform UK": "bg-cyan-500",
  "Liberal Democrat": "bg-amber-500",
  "Green Party": "bg-green-600",
  SNP: "bg-yellow-400",
  "Scottish National Party": "bg-yellow-400",
  Others: "bg-slate-400",
};
const partyBg = (p: string) => PARTY_BG[p] ?? "bg-slate-400";
// The same party colours as hex, used only to identify parties in share images
const PARTY_HEX: Record<string, string> = {
  Labour: "#dc2626",
  Conservative: "#1d4ed8",
  "Reform UK": "#06b6d4",
  "Liberal Democrat": "#f59e0b",
  "Green Party": "#16a34a",
  SNP: "var(--c-signal)",
  "Scottish National Party": "var(--c-signal)",
  Others: "var(--c-muted)",
};

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const s = String(v).replace(/[^0-9.\-+]/g, "");
  if (!/\d/.test(s)) return null;
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}
function toDate(v: unknown): Date | null {
  if (!v) return null;
  const s = String(v).trim();
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}
const fmtDate = (d: Date | null) => (d ? format(d, "d MMM yyyy") : "");

const PAGE = 10;
const SITE_PATH = "civic10ds.co.uk/parliament-polling-legislation-tracker-page";
const POLLS_URL = "https://en.wikipedia.org/wiki/Opinion_polling_for_the_next_United_Kingdom_general_election";
const VOTES_URL = "https://votes.parliament.uk/votes/commons";
const MEMBERS_URL = "https://members.parliament.uk/";
const SRCLINK = "underline underline-offset-2 hover:text-foreground";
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
const SHARE_TOPIC = "Polling";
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

// ---------- polling average, day by day ----------
type TrendRow = { d: Date; lab: number; con: number; ref: number; ld: number; grn: number; n: number };
const TREND_PARTIES: { k: "lab" | "con" | "ref" | "ld" | "grn"; name: string }[] = [
  { k: "lab", name: "Labour" },
  { k: "con", name: "Conservative" },
  { k: "ref", name: "Reform UK" },
  { k: "ld", name: "Liberal Democrat" },
  { k: "grn", name: "Green Party" },
];
const fmtDay = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** One line per party; slide a finger or the mouse along it to read any day. */
function PollTrend({ rows }: { rows: TrendRow[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(280, el.clientWidth)));
    ro.observe(el);
    setW(Math.max(280, el.clientWidth));
    return () => ro.disconnect();
  }, []);
  if (rows.length < 2) return null;
  const narrow = w < 520;
  const H = narrow ? 240 : 300;
  const padL = 30, padR = narrow ? 46 : 120, padT = 12, padB = 26;
  const vals = rows.flatMap((r) => TREND_PARTIES.map((p) => r[p.k]));
  const hi = Math.ceil((Math.max(...vals) + 2) / 5) * 5;
  const lo = 0;
  const t0 = rows[0].d.getTime(), t1 = rows[rows.length - 1].d.getTime();
  const sx = (t: number) => padL + ((t - t0) / (t1 - t0 || 1)) * (w - padL - padR);
  const sy = (v: number) => padT + (1 - (v - lo) / (hi - lo || 1)) * (H - padT - padB);
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += hi > 30 ? 10 : 5) ticks.push(v);
  // month or year labels along the bottom
  const spanDays = (t1 - t0) / 86400000;
  const xt: { t: number; label: string }[] = [];
  const start = new Date(rows[0].d.getFullYear(), rows[0].d.getMonth() + 1, 1);
  const stepM = spanDays > 500 ? 6 : spanDays > 200 ? 3 : 1;
  for (let d = new Date(start); d.getTime() <= t1; d = new Date(d.getFullYear(), d.getMonth() + stepM, 1)) {
    xt.push({ t: d.getTime(), label: d.getMonth() === 0 || stepM >= 6 ? d.toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : d.toLocaleDateString("en-GB", { month: "short" }) });
  }
  const last = rows[rows.length - 1];
  // end labels, nudged apart so they never overlap
  const ends = TREND_PARTIES.map((p) => ({ p, y: sy(last[p.k]), v: last[p.k] })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  const pick = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const t = t0 + ((clientX - r.left - padL) / (w - padL - padR)) * (t1 - t0);
    let best = 0;
    for (let i = 1; i < rows.length; i++) if (Math.abs(rows[i].d.getTime() - t) < Math.abs(rows[best].d.getTime() - t)) best = i;
    setHover(best);
  };
  const hv = hover !== null ? rows[hover] : null;
  return (
    <div ref={box} className="relative select-none" style={{ touchAction: "pan-y" }}
      onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={() => setHover(null)}>
      <svg width={w} height={H} role="img" aria-label="Polling average for each party, day by day">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={padL} x2={w - padR} y1={sy(v)} y2={sy(v)} stroke="var(--c-line)" strokeDasharray={v === 0 ? undefined : "3 4"} />
            <text x={padL - 6} y={sy(v) + 4} textAnchor="end" fontSize="11" fill="var(--c-muted)">{v}%</text>
          </g>
        ))}
        {xt.map((x) => (
          <text key={x.t} x={sx(x.t)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--c-muted)">{x.label}</text>
        ))}
        {TREND_PARTIES.map((p) => (
          <polyline key={p.k} fill="none" stroke={PARTY_HEX[p.name]} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round"
            points={rows.map((r) => sx(r.d.getTime()).toFixed(1) + "," + sy(r[p.k]).toFixed(1)).join(" ")} />
        ))}
        {TREND_PARTIES.map((p) => <circle key={p.k} cx={sx(last.d.getTime())} cy={sy(last[p.k])} r={3.5} fill={PARTY_HEX[p.name]} />)}
        {ends.map((e) => (
          <text key={e.p.k} x={w - padR + 8} y={e.y + 4} fontSize="12" fontWeight="700" fill={PARTY_HEX[e.p.name]}>
            {narrow ? e.v.toFixed(0) + "%" : e.p.name.replace("Liberal Democrat", "Lib Dem").replace("Green Party", "Green") + " " + e.v.toFixed(1)}
          </text>
        ))}
        {hv && <line x1={sx(hv.d.getTime())} x2={sx(hv.d.getTime())} y1={padT} y2={H - padB} stroke="var(--c-ink)" strokeOpacity={0.35} />}
        {hv && TREND_PARTIES.map((p) => <circle key={p.k} cx={sx(hv.d.getTime())} cy={sy(hv[p.k])} r={4} fill="var(--c-card)" stroke={PARTY_HEX[p.name]} strokeWidth={2} />)}
      </svg>
      {hv && (
        <div className="pointer-events-none absolute top-1 rounded-xl border bg-card px-3 py-2 text-xs shadow-md"
          style={{ left: Math.min(Math.max(0, sx(hv.d.getTime()) + 12), w - 170), width: 160 }}>
          <p className="mb-1 font-semibold">{fmtDay(hv.d)}</p>
          {TREND_PARTIES.slice().sort((a, b) => hv[b.k] - hv[a.k]).map((p) => (
            <p key={p.k} className="flex items-center justify-between gap-2 tabular-nums">
              <span className="flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full" style={{ background: PARTY_HEX[p.name] }} />{p.name.replace("Liberal Democrat", "Lib Dem")}</span>
              <b>{hv[p.k].toFixed(1)}%</b>
            </p>
          ))}
          <p className="mt-1 text-[10px] text-muted-foreground">{hv.n} pollsters</p>
        </div>
      )}
    </div>
  );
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
function Brand() {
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
const short = (p: string) => (p === "Scottish National Party" ? "SNP" : p);

type VKind = "bill" | "opp" | "regs" | "other";
function voteKind(t: string): { cat: VKind; k: string; d: string } {
  if (/opposition day/i.test(t)) return { cat: "opp", k: "Opposition day motion", d: "A debate on a subject chosen by the opposition parties. The result is not legally binding on the Government." };
  if (/third reading/i.test(t)) return { cat: "bill", k: "Third reading", d: "The final vote on a bill in the Commons. If it passes, the bill moves on to the House of Lords, or towards Royal Assent if it started there." };
  if (/second reading/i.test(t)) return { cat: "bill", k: "Second reading", d: "A vote on the main principles of a bill. If it passes, the bill moves on to detailed line-by-line scrutiny." };
  if (/new clause/i.test(t)) return { cat: "bill", k: "Proposed new clause", d: "An attempt to add a new section to a bill. These are often put forward by opposition or backbench MPs." };
  if (/amendment/i.test(t) && /bill/i.test(t)) return { cat: "bill", k: "Amendment to a bill", d: "A proposed change to the wording of a bill." };
  if (/regulations|order|draft|code of practice|rules/i.test(t)) return { cat: "regs", k: "Regulations or order", d: "Approval of secondary legislation: detailed rules made by ministers using powers in an existing Act. MPs can approve or reject them but cannot change them." };
  if (/bill/i.test(t)) return { cat: "bill", k: "Vote on a bill", d: "A vote at one of the stages of a bill." };
  return { cat: "other", k: "Motion", d: "A proposal put to the House for a decision." };
}
const VFILTERS: { id: string; label: string }[] = [
  { id: "all", label: "All votes" },
  { id: "bill", label: "Bills" },
  { id: "regs", label: "Regulations & orders" },
  { id: "opp", label: "Opposition day motions" },
  { id: "reb", label: "With rebels" },
];

export default function Block() {
  const pollTitle = useTextSetting({ name: "poll-title", label: "Polling title", initialValue: "Voting Intention: The Polling Average" });
  const pollSub = useTextSetting({
    name: "poll-sub",
    label: "Polling subtitle",
    initialValue: "How Britain would vote if there were a general election tomorrow, averaged across the major pollsters. Updated daily.",
  });
  const pollHow = useTextSetting({
    name: "poll-how",
    label: "How the average is worked out",
    initialValue:
      "We take the most recent poll from each pollster in the last 14 days and average them, party by party. Using one poll per pollster stops firms that publish weekly from counting more than the rest. The change compares the same calculation a week earlier. 'Others' is everything left over (including Plaid Cymru, Restore Britain and Your Party). Polls are a snapshot of opinion, not a forecast, and each carries a margin of error of a few points.",
  });
  const votesTitle = useTextSetting({ name: "votes-title", label: "Votes title", initialValue: "Recent Votes in the House of Commons" });
  const votesSub = useTextSetting({
    name: "votes-sub",
    label: "Votes subtitle",
    initialValue:
      "The latest recorded votes (divisions), with routine procedural votes left out. 'Rebels' are MPs from the governing party who voted against their own party's majority. Where MPs were given a free vote, no rebellion is counted.",
  });
  const byeTitle = useTextSetting({ name: "bye-title", label: "By-elections title", initialValue: "By-Elections in This Parliament" });
  const byeSub = useTextSetting({
    name: "bye-sub",
    label: "By-elections subtitle",
    initialValue: "Every Commons by-election since the 2024 general election, with the party that held the seat before. Results come from Parliament's own records.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Sources: Parliament's Commons Votes service (votes), Parliament's Members service (seats and by-elections) and published opinion polls as compiled by Wikipedia's UK opinion polling table (polling). All updated automatically.",
  });

  const pq = useRecords({ from: ds.polling, select: pollSel, count: 100 });
  const vq = useRecords({ from: ds.votes, select: voteSel, count: 100 });
  const bq = useRecords({ from: ds.bye, select: byeSel, count: 100 });
  const hq = useRecords({ from: ds.hist, select: histSel, count: 100 });
  const lq = useRecords({ from: ds.latest, select: latestSel, count: 100 });

  useEffect(() => {
    [pq, vq, bq, hq, lq].forEach((r) => {
      if (r.hasNextPage && !r.isFetchingNextPage) r.fetchNextPage();
    });
  }, [pq.data, vq.data, bq.data, hq.data, lq.data, pq.hasNextPage, vq.hasNextPage, bq.hasNextPage, hq.hasNextPage, lq.hasNextPage]);

  const [term, setTerm] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [vFilter, setVFilter] = useState("all");
  const [openVote, setOpenVote] = useState<string | null>(null);
  useEffect(() => {
    setShown(PAGE);
    setOpenVote(null);
  }, [term, vFilter]);

  const rowsOf = (r: any): any[] => (r.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);

  const polls = useMemo(() => {
    const rows = rowsOf(pq)
      .map((f: any) => {
        let s = num(f.share);
        if (s !== null && s <= 1) s = s * 100;
        return { party: String(f.party ?? "").trim(), share: s ?? 0, change: num(f.change), method: String(f.method ?? "") };
      })
      .filter((r) => r.party)
      .sort((a, b) => (a.party === "Others" ? 1 : 0) - (b.party === "Others" ? 1 : 0) || b.share - a.share);
    return rows;
  }, [pq.data]);
  const method = polls[0]?.method ?? "";
  const pollMax = Math.max(1, ...polls.map((p) => p.share));
  const ranked = polls.filter((p) => p.party !== "Others");
  const lead = ranked.length > 1 ? ranked[0].share - ranked[1].share : null;
  const seconds = ranked.length > 1 ? ranked.slice(1).filter((p) => Math.abs(p.share - ranked[1].share) < 0.05).map((p) => p.party) : [];
  const secondName = seconds.length > 1 ? seconds.slice(0, -1).join(", ") + " and " + seconds[seconds.length - 1] + " (tied)" : ranked[1]?.party ?? "";
  const pollSum = polls.reduce((s, p) => s + p.share, 0);
  const updatedOn = (/Updated (\d{1,2} \w{3} \d{4})/.exec(method) || [])[1] || "";
  const newestPoll = (/Newest poll: ([^.]+)\./.exec(method) || [])[1] || "";

  // day-by-day average and the latest polls (Polling_History / Polling_Latest tabs)
  const trend: TrendRow[] = useMemo(
    () =>
      rowsOf(hq)
        .map((f: any) => ({ d: toDate(f.date), lab: num(f.lab), con: num(f.con), ref: num(f.ref), ld: num(f.ld), grn: num(f.grn), n: num(f.n) ?? 0 }))
        .filter((r: any) => r.d && r.lab !== null && r.con !== null)
        .map((r: any) => ({ ...r, ref: r.ref ?? 0, ld: r.ld ?? 0, grn: r.grn ?? 0 }))
        .sort((a: any, b: any) => a.d.getTime() - b.d.getTime()),
    [hq.data]
  );
  const [range, setRange] = useState<"3m" | "1y" | "all">("1y");
  const trendShown = useMemo(() => {
    if (!trend.length || range === "all") return trend;
    const end = trend[trend.length - 1].d.getTime();
    const from = end - (range === "3m" ? 92 : 366) * 86400000;
    return trend.filter((r) => r.d.getTime() >= from);
  }, [trend, range]);
  const latestPolls = useMemo(
    () =>
      rowsOf(lq)
        .map((f: any) => ({ end: toDate(f.end), fw: String(f.fw ?? ""), who: String(f.who ?? "").trim(), client: String(f.client ?? "").trim(),
          lab: num(f.lab), con: num(f.con), ref: num(f.ref), ld: num(f.ld), grn: num(f.grn), src: String(f.src ?? ""), status: String(f.status ?? "") }))
        .filter((p: any) => p.who)
        .sort((a: any, b: any) => (b.end?.getTime() ?? 0) - (a.end?.getTime() ?? 0)),
    [lq.data]
  );
  const LATEST_N = 12;
  const specTrend = (): ShareSpec => {
    const pts = trendShown.filter((_, i) => i % Math.max(1, Math.round(trendShown.length / 120)) === 0 || i === trendShown.length - 1);
    const lastT = trendShown[trendShown.length - 1];
    return {
      id: "polling-trend",
      title: "Westminster voting intention, polling average day by day",
      topic: "Polling",
      date: lastT ? fmtDay(lastT.d) : "",
      headline: lastT ? TREND_PARTIES.slice().sort((a, b) => lastT[b.k] - lastT[a.k]).slice(0, 3).map((p) => p.name + " " + lastT[p.k].toFixed(1) + "%").join(", ") : undefined,
      subtitle: "Average of each pollster's latest poll in the previous 14 days, worked out for every day" + (range === "3m" ? ", last three months" : range === "1y" ? ", last 12 months" : " since the 2024 general election"),
      lines: TREND_PARTIES.map((p) => ({ label: p.name.replace("Liberal Democrat", "Lib Dem").replace("Green Party", "Green"), color: PARTY_HEX[p.name], pts: pts.map((r, i) => ({ x: i, y: r[p.k] })) })),
      xLabels: pts.map((r) => r.d.toLocaleDateString("en-GB", { month: "short", year: "2-digit" })),
      yFmt: (v: number) => v.toFixed(0) + "%",
      foot: "Source: published opinion polls (British Polling Council members), via Wikipedia's UK opinion polling table",
    };
  };
  const specLatest = (): ShareSpec => ({
    id: "latest-polls",
    title: "The latest voting intention polls",
    topic: "Polling",
    date: latestPolls[0]?.end ? fmtDay(latestPolls[0].end) : "",
    subtitle: "Newest first. Shares of the vote in Great Britain",
    table: {
      head: ["Pollster", "Fieldwork", "Lab", "Con", "Ref", "LD", "Grn"],
      rows: latestPolls.slice(0, 8).map((p) => [p.who, p.fw, ...[p.lab, p.con, p.ref, p.ld, p.grn].map((v) => (v === null ? "–" : v + "%"))]),
      align: ["left", "left", "right", "right", "right", "right", "right"],
    },
    foot: "Source: each pollster's published results, via Wikipedia's UK opinion polling table",
  });

  const votes = useMemo(
    () =>
      rowsOf(vq)
        .map((f: any) => ({
          date: toDate(f.date),
          title: String(f.title ?? "").trim(),
          ayes: num(f.ayes) ?? 0,
          noes: num(f.noes) ?? 0,
          result: String(f.result ?? "").trim(),
          reb: num(f.reb),
          link: String(f.link ?? ""),
        }))
        .filter((v) => v.title)
        .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0)),
    [vq.data]
  );
  const votesShown = useMemo(() => {
    const t = term.trim().toLowerCase();
    return votes.filter((v) => {
      if (t && !v.title.toLowerCase().includes(t)) return false;
      if (vFilter === "reb") return (v.reb ?? 0) > 0;
      if (vFilter !== "all") return voteKind(v.title).cat === vFilter;
      return true;
    });
  }, [votes, term, vFilter]);
  const withRebels = votes.filter((v) => (v.reb ?? 0) > 0);
  const biggestRebellion = withRebels.reduce((b: any, v) => (!b || (v.reb ?? 0) > (b.reb ?? 0) ? v : b), null);

  const byes = useMemo(
    () =>
      rowsOf(bq)
        .map((f: any) => ({
          date: toDate(f.date),
          seat: String(f.seat ?? "").trim(),
          party: String(f.party ?? "").trim(),
          outcome: String(f.outcome ?? "").trim(),
          winner: String(f.winner ?? "").trim(),
          prev: String(f.prev ?? "").trim(),
        }))
        .filter((b) => b.seat)
        .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0)),
    [bq.data]
  );
  const gains = byes.filter((b) => /gain/i.test(b.outcome)).length;

  const loading = [pq, vq, bq].some((r) => r.status === "pending" || r.hasNextPage || r.isFetchingNextPage);
  const trendLoading = [hq, lq].some((r) => r.status === "pending" || r.hasNextPage || r.isFetchingNextPage);
  const failed = [pq, vq, bq].some((r) => r.status === "error");

  const POLL_N = 10;
  const specPolls = (): ShareSpec => ({
    id: "polling-average",
    title: "Westminster voting intention, polling average",
    topic: "Polling",
    date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
    headline: lead !== null ? `${ranked[0].party} lead ${secondName} by ${lead.toFixed(1)} points` : undefined,
    subtitle: "Average of each pollster's latest poll. Change against a week ago in brackets" + (polls.length > POLL_N ? ". " + POLL_N + " of " + polls.length + " shown" : ""),
    bars: polls.slice(0, POLL_N).map((p) => ({ label: p.party, value: p.share, text: p.share.toFixed(1) + "%" + (p.change === null ? "" : p.change === 0 ? " (no change)" : " (" + (p.change > 0 ? "+" : "-") + Math.abs(p.change).toFixed(1) + ")"), color: PARTY_HEX[p.party] ?? "var(--c-muted)" })),
    foot: "Source: Published opinion polls · as compiled in Wikipedia's UK opinion polling table",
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
      <div className="content space-y-12">
        {failed && <p className="rounded-xl border p-6 text-center text-muted-foreground">The Parliament data couldn't be loaded. Please refresh the page.</p>}
        {!failed && loading && <Skeleton className="h-96 rounded-2xl" />}

        {!failed && !loading && (
          <>
            {/* POLLING */}
            <section className="space-y-4">
              <div className="max-w-3xl">
                <style>{C10_CSS}</style>
                <Eyebrow>Polling and votes</Eyebrow>
                <h2 className="text-2xl font-bold tracking-tight">{pollTitle}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{pollSub}</p>
              </div>
              <div data-share-id="polling-average" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm">
                <div className="mb-2"><CardHead title="Westminster voting intention, polling average" share={specPolls} /></div>
                {(updatedOn || newestPoll) && (
                  <p className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    {updatedOn && <span className="rounded-full bg-[var(--c-raised)] px-2.5 py-0.5 font-semibold text-[var(--c-ink)]">Updated {updatedOn}</span>}
                    {newestPoll && <span>Newest poll: {newestPoll}</span>}
                  </p>
                )}
                <ol className="space-y-3.5">
                  {polls.map((p) => (
                    <li key={p.party} className="grid grid-cols-[6.5rem_1fr_3.5rem_4.5rem] items-center gap-3 text-sm md:grid-cols-[10rem_1fr_4rem_6rem]">
                      <span className="flex items-center gap-2 font-medium">
                        <span className={"inline-block h-2.5 w-2.5 rounded-full " + partyBg(p.party)} />
                        {p.party}
                      </span>
                      <div className="h-3 overflow-hidden rounded-full bg-muted">
                        <div className={"h-full rounded-full " + partyBg(p.party)} style={{ width: Math.max((p.share / pollMax) * 100, 1.5) + "%" }} />
                      </div>
                      <span className="text-right font-bold tabular-nums">{p.share.toFixed(1)}%</span>
                      <span className="text-right text-xs tabular-nums text-muted-foreground">
                        {p.change === null ? "–" : p.change === 0 ? "no change" : (p.change > 0 ? "▲ " : "▼ ") + Math.abs(p.change).toFixed(1) + " pts"}
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
                  {lead !== null && (
                    <span className="font-medium text-foreground">
                      {ranked[0].party} lead {secondName} by {lead.toFixed(1)} points.{" "}
                    </span>
                  )}
                  Polls are surveys, not results, and any single poll can be a few points out. Change shown is against a week ago. Together the parties add up to {pollSum.toFixed(0)}%. {method}{" "}
                  Source: each pollster's published results, compiled via <a href={POLLS_URL} target="_blank" rel="noopener noreferrer" className={SRCLINK}>Wikipedia's UK opinion polling table</a>.
                </p>
                <BrandStrip pad="p5s" />
              </div>
              {trendLoading ? (
                <Skeleton className="h-80 rounded-[22px]" />
              ) : trend.length > 1 ? (
                <div data-share-id="polling-trend" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
                  <div className="mb-2"><CardHead title="The polling average, day by day" share={specTrend} /></div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">Worked out for every day from each pollster's latest poll in the previous 14 days. Slide along the chart to read any day.</p>
                    <div className="flex gap-1 rounded-full bg-muted p-1">
                      {([["3m", "3 months"], ["1y", "1 year"], ["all", "Since 2024"]] as const).map(([k, label]) => (
                        <button key={k} onClick={() => setRange(k)}
                          className={"rounded-full px-3 py-1 text-xs font-semibold " + (range === k ? "bg-[var(--c-ink)] text-white" : "text-muted-foreground hover:text-foreground")}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <PollTrend rows={trendShown} />
                  <p className="mt-3 text-xs text-muted-foreground">
                    Days with fewer than four pollsters are left out. The line moves when a new poll is published, so most days it stays the same.
                  </p>
                  <BrandStrip pad="p5"><a href={POLLS_URL} target="_blank" rel="noopener noreferrer">Via Wikipedia</a></BrandStrip>
                </div>
              ) : null}

              {!trendLoading && latestPolls.length > 0 && (
                <div data-share-id="latest-polls" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
                  <div className="mb-1"><CardHead title="The latest polls" share={specLatest} /></div>
                  <p className="mb-3 text-xs text-muted-foreground">Newest first. Tap a pollster to open its own published results.</p>
                  <div className="divide-y md:hidden">
                    {latestPolls.slice(0, LATEST_N).map((p, i) => {
                      const out = !/^in the average/i.test(p.status);
                      const vals = [p.lab, p.con, p.ref, p.ld, p.grn];
                      const top = Math.max(...vals.map((v) => v ?? 0));
                      return (
                        <div key={p.who + i} className={"py-3 " + (out ? "opacity-90" : "")}>
                          <div className="flex items-baseline justify-between gap-2">
                            <a href={p.src || POLLS_URL} target="_blank" rel="noopener noreferrer" className="font-medium underline-offset-2 hover:underline">{p.who}</a>
                            <span className="whitespace-nowrap text-xs text-muted-foreground">{p.fw}</span>
                          </div>
                          {p.client && <p className="text-[11px] text-muted-foreground">for {p.client}</p>}
                          <div className="mt-1.5 grid grid-cols-5 gap-1 text-center text-xs tabular-nums">
                            {TREND_PARTIES.map((pp, k) => (
                              <span key={pp.k} className="rounded-lg bg-muted/60 px-1 py-1">
                                <span className="block text-[10px] text-muted-foreground"><span className="inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: PARTY_HEX[pp.name] }} /> {pp.k === "ld" ? "LD" : pp.k === "grn" ? "Grn" : pp.k === "ref" ? "Ref" : pp.k === "con" ? "Con" : "Lab"}</span>
                                <span className={vals[k] !== null && vals[k] === top ? "font-bold" : ""}>{vals[k] === null ? "–" : vals[k] + "%"}</span>
                              </span>
                            ))}
                          </div>
                          {out && <p className={"mt-1 text-[11px] " + (/held back/i.test(p.status) ? "text-amber-700" : "text-muted-foreground")}>{p.status}</p>}
                        </div>
                      );
                    })}
                  </div>
                  <div className="-mx-5 hidden overflow-x-auto px-5 md:-mx-6 md:block md:px-6">
                    <table className="w-full min-w-[560px] text-sm">
                      <thead>
                        <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                          <th className="py-2 pr-3 font-semibold">Pollster</th>
                          <th className="py-2 pr-3 font-semibold">Fieldwork</th>
                          {TREND_PARTIES.map((p) => (
                            <th key={p.k} className="py-2 pl-2 text-right font-semibold">
                              <span className="inline-block h-2 w-2 rounded-full align-middle" style={{ background: PARTY_HEX[p.name] }} /> {p.k === "ld" ? "LD" : p.k === "grn" ? "Grn" : p.k === "ref" ? "Ref" : p.k === "con" ? "Con" : "Lab"}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {latestPolls.slice(0, LATEST_N).map((p, i) => {
                          const out = !/^in the average/i.test(p.status);
                          const vals = [p.lab, p.con, p.ref, p.ld, p.grn];
                          const top = Math.max(...vals.map((v) => v ?? 0));
                          return (
                            <tr key={p.who + i} className="border-t align-top">
                              <td className="py-2.5 pr-3">
                                <a href={p.src || POLLS_URL} target="_blank" rel="noopener noreferrer" className="font-medium underline-offset-2 hover:underline">{p.who}</a>
                                {p.client && <span className="block text-[11px] text-muted-foreground">for {p.client}</span>}
                                {out && <span className={"mt-0.5 block text-[11px] " + (/held back/i.test(p.status) ? "text-amber-700" : "text-muted-foreground")}>{p.status}</span>}
                              </td>
                              <td className="whitespace-nowrap py-2.5 pr-3 text-muted-foreground">{p.fw}</td>
                              {vals.map((v, k) => (
                                <td key={k} className={"py-2.5 pl-2 text-right tabular-nums " + (v !== null && v === top ? "font-bold" : "") + (out ? " text-muted-foreground" : "")}>{v === null ? "–" : v + "%"}</td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Only British Polling Council members count towards the average, and seat projections (MRP) are left out. A poll that moves a party by more than 6 points from the same pollster's previous poll is held back for a day while it is checked.
                  </p>
                  <BrandStrip pad="p5"><a href={POLLS_URL} target="_blank" rel="noopener noreferrer">All polls</a></BrandStrip>
                </div>
              )}

              <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
                <div className="mb-1"><CardHead title="About the polls" /></div>
                <ExpandInfo q="How is the average worked out?">{pollHow}</ExpandInfo>
                <ExpandInfo q="How accurate are polls?">
                  Each poll asks a sample of people, usually one to two thousand, so any single poll can be a few points out. Averaging several pollsters smooths out some of that, but all polls can miss in the same direction: they underestimated the Conservatives at the 1992 and 2015 general elections, for example.
                </ExpandInfo>
                <ExpandInfo q="Does the polling average tell you how many seats each party would win?">
                  No. MPs are elected by first past the post in 650 separate constituencies, so seats depend on where each party's votes are. A party can win a large share of the vote and few seats if its support is spread thinly, or many seats from a smaller share if it is concentrated.
                </ExpandInfo>
                <ExpandInfo q="Why is a poll not a prediction?">
                  A poll measures how people say they would vote today. Opinion can change a lot before an election, and not everyone who answers a poll will vote.
                </ExpandInfo>
                <BrandStrip pad="p5" />
              </div>
            </section>

            {/* VOTES */}
            <section className="space-y-4">
              <div className="max-w-3xl">
                <h2 className="text-2xl font-bold tracking-tight">{votesTitle}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{votesSub}</p>
              </div>
              <div className="relative max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="Search votes by bill or motion"
                  className="h-11 w-full rounded-full border bg-card pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {VFILTERS.map((f) => (
                  <button key={f.id} type="button" onClick={() => setVFilter(f.id)} aria-pressed={vFilter === f.id} className={"rounded-full border px-3 py-1 text-xs font-medium transition-colors " + (vFilter === f.id ? "border-foreground bg-foreground text-background" : "bg-card text-muted-foreground hover:text-foreground")}>
                    {f.label}
                  </button>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">
                {votes.length} recent votes recorded. {withRebels.length === 0 ? "None had governing-party rebels." : `${withRebels.length} had governing-party rebels; the largest rebellion was ${biggestRebellion?.reb} MPs, on "${biggestRebellion?.title}".`} Tap a vote for details.
              </p>
              <div className="overflow-hidden rounded-[22px] border bg-card shadow-sm">
                <div className="border-b px-4 py-3"><CardHead title="House of Commons votes" /></div>
                <ul>
                  {votesShown.slice(0, shown).map((v, i) => {
                    const tot = Math.max(1, v.ayes + v.noes);
                    const passed = v.ayes > v.noes;
                    return (
                      <li key={v.link + i} className="border-b">
                      <div role="button" tabIndex={0} aria-expanded={openVote === v.link + i} onClick={() => setOpenVote((o) => (o === v.link + i ? null : v.link + i))} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenVote((o) => (o === v.link + i ? null : v.link + i)); } }} className="grid cursor-pointer grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/30 md:grid-cols-[6.5rem_minmax(0,1fr)_14rem_6.5rem_5rem]">
                        <span className="hidden text-xs tabular-nums text-muted-foreground md:block">{fmtDate(v.date)}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium" title={v.title}>
                            {v.title}
                          </span>
                          <span className="block text-xs text-muted-foreground md:hidden">{fmtDate(v.date)}</span>
                        </span>
                        <div className="hidden md:block">
                          <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
                            <div className="bg-[var(--c-ink)]" style={{ width: (v.ayes / tot) * 100 + "%" }} />
                            <div className="bg-[var(--c-comp)]" style={{ width: (v.noes / tot) * 100 + "%" }} />
                          </div>
                          <div className="mt-1 flex justify-between text-[11px] tabular-nums text-muted-foreground">
                            <span>{v.ayes} Aye</span>
                            <span>{v.noes} No</span>
                          </div>
                        </div>
                        <span className="flex items-center justify-end gap-1.5 md:justify-start">
                        <span className={"w-fit rounded-full px-2.5 py-0.5 text-xs font-medium " + (passed ? "bg-[var(--c-raised)] text-[var(--c-ink)] dark:bg-[var(--c-ink)]/30 dark:text-[var(--c-comp)]" : "bg-[var(--c-raised)] text-[var(--c-ink)] dark:bg-[var(--c-comp)]/20 dark:text-[var(--c-raised)]")}>
                          {passed ? "Agreed" : v.ayes === v.noes ? "Tied" : "Rejected"}
                        </span>
                        <ChevronDown className={"h-4 w-4 shrink-0 text-muted-foreground transition-transform " + (openVote === v.link + i ? "rotate-180" : "")} />
                        </span>
                        <span className="hidden items-center justify-end gap-2 text-xs md:flex">
                          <span className="tabular-nums text-muted-foreground" title="Governing-party MPs who voted against their party's majority">
                            {v.reb === null ? "Free vote" : v.reb + (v.reb === 1 ? " rebel" : " rebels")}
                          </span>
                          {v.link && (
                            <a href={v.link} target="_blank" rel="noreferrer" aria-label="See how every MP voted" className="text-primary" onClick={(e) => e.stopPropagation()}>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </span>
                      </div>
                      {openVote === v.link + i ? (() => {
                        const kind = voteKind(v.title);
                        return (
                          <div className="space-y-3 bg-muted/20 px-4 pb-4 pt-1 text-sm">
                            <p className="font-medium">{v.title}</p>
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">What kind of vote: {kind.k}</p>
                              <p className="mt-1 text-muted-foreground">{kind.d}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                              <div><p className="text-xs text-muted-foreground">Aye</p><p className="text-lg font-bold tabular-nums">{v.ayes}</p></div>
                              <div><p className="text-xs text-muted-foreground">No</p><p className="text-lg font-bold tabular-nums">{v.noes}</p></div>
                              <div><p className="text-xs text-muted-foreground">Margin</p><p className="text-lg font-bold tabular-nums">{Math.abs(v.ayes - v.noes)}</p></div>
                              <div><p className="text-xs text-muted-foreground">Governing-party rebels</p><p className="text-lg font-bold tabular-nums">{v.reb === null ? "Free vote" : v.reb}</p></div>
                            </div>
                            <p className="text-xs text-muted-foreground">{v.ayes + v.noes} of 650 MPs voted ({fmtDate(v.date)}). MPs who did not vote may have been absent, abstained or been paired with an MP from the other side.</p>
                            {v.link ? (
                              <a href={v.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-2">
                                See how every MP voted on Parliament's website <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                          </div>
                        );
                      })() : null}
                      </li>
                    );
                  })}
                  {votesShown.length === 0 && <li className="px-4 py-10 text-center text-muted-foreground">No votes match your search.</li>}
                </ul>
                {votesShown.length > shown ? (
                  <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-muted-foreground">
                    <span>
                      Showing {shown} of {votesShown.length} votes
                    </span>
                    <Button variant="outline" size="sm" className="rounded-full" onClick={() => setShown(shown + PAGE)}>
                      Show More
                    </Button>
                  </div>
                ) : (
                  <div className="px-4 py-3 text-sm text-muted-foreground">Showing all {votesShown.length} votes</div>
                )}
              </div>
              <p className="text-xs text-muted-foreground">Aye and No are the two sides of the question put to the House. 'Agreed' means the Ayes won, whether the motion came from the Government or the Opposition. Tap a vote to see what kind of vote it was and how every MP voted. Source: <a href={VOTES_URL} target="_blank" rel="noopener noreferrer" className={SRCLINK}>UK Parliament, Commons Votes</a>.</p>
            </section>

            {/* BY-ELECTIONS */}
            <section className="space-y-4">
              <div className="max-w-3xl">
                <h2 className="text-2xl font-bold tracking-tight">{byeTitle}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{byeSub}</p>
              </div>
              <div className="overflow-hidden rounded-[22px] border bg-card shadow-sm">
                <div className="border-b px-4 py-3"><CardHead title="By-elections since 2024" /></div>
                <ul>
                  {byes.map((b, i) => {
                    const gain = /gain/i.test(b.outcome);
                    return (
                      <li key={b.seat + i} className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 border-b px-4 py-3 text-sm md:grid-cols-[6.5rem_minmax(0,1fr)_13rem_14rem]">
                        <span className="hidden text-xs tabular-nums text-muted-foreground md:block">{fmtDate(b.date)}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{b.seat}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            <span className="md:hidden">{fmtDate(b.date)} · </span>
                            {b.winner}
                          </span>
                        </span>
                        <span className="hidden items-center gap-2 md:flex">
                          <span className={"inline-block h-2.5 w-2.5 rounded-full " + partyBg(b.party)} />
                          <span className="truncate">{b.party}</span>
                        </span>
                        <span className={"w-fit justify-self-end whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium md:justify-self-start " + (gain ? "bg-[var(--c-raised)] text-[var(--c-ink)] dark:bg-[var(--c-s3)]/20 dark:text-[var(--c-s3)]" : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300")}>
                          {gain ? "Gain from " + short(b.prev) : "Held by " + short(b.prev || b.party)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <div className="px-4 py-3 text-sm text-muted-foreground">
                  {byes.length} by-elections this Parliament: {gains} changed hands, {byes.length - gains} were held. Source: <a href={MEMBERS_URL} target="_blank" rel="noopener noreferrer" className={SRCLINK}>UK Parliament, Members service</a>.
                </div>
              </div>
            </section>

            <p className="text-sm text-muted-foreground">Words on this page, explained in the <a href="/glossary" className={SRCLINK}>Glossary</a>: <a href="/glossary#opinion-poll" className={SRCLINK}>opinion polls</a>{" · "}<a href="/glossary#margin-of-error" className={SRCLINK}>margin of error</a>{" · "}<a href="/glossary#majority" className={SRCLINK}>majority</a>{" · "}<a href="/glossary#estimate" className={SRCLINK}>estimates</a>.</p>
            <p className="text-xs text-muted-foreground">{footnote}</p>
          </>
        )}
      </div>
    </div>
  );
}
