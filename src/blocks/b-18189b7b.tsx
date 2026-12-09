import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";

const LINK = "font-medium text-foreground underline underline-offset-2";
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

const ds = datasource.define({ kpis: "kpis", traffic: "traffic", cas: "cas", rc: "rc", rating: "rating", rj: "rj", rp: "rp", rcx: "rcx", air: "air", daily: "daily", spend: "spend", spendT: "spendT", veh: "veh", ulev: "ulev", bus: "bus", busS: "busS", speed: "speed" });

const kpiSelect = q.select({ id: "Metric ID", label: "Label", value: "Value", of: "Of Total", unit: "Unit", period: "Period", prior: "Prior Value", priorPeriod: "Prior Period", source: "Source", url: "Source Link" });
const trafficSelect = q.select({ ye: "Year Ending", cars: "Cars and Taxis", lcv: "Light Commercial Vehicles", hgv: "Heavy Goods Vehicles", all: "All Motor Vehicles" });
const casSelect = q.select({ user: "Road User", sev: "Severity", year: "Year", value: "Value", status: "Status" });
const rcSelect = q.select({ cls: "Road Class", area: "Area", year: "Year", pct: "Percent Should Be Considered For Maintenance" });
const ratingSelect = q.select({ rating: "Rating", n: "Authorities", period: "Period" });
const rjSelect = q.select({ period: "Period", v: "Passenger Journeys (million)", status: "Status" });
const OPS = ["Franchised Avanti West Coast", "Franchised c2c", "Franchised Caledonian Sleeper", "Franchised Chiltern Railways", "Franchised CrossCountry", "Franchised East Midlands Railway", "Franchised Elizabeth line", "Franchised Great Western Railway", "Franchised Greater Anglia", "Franchised Greater Thameslink Railway", "Franchised London North Eastern Railway", "Franchised London Overground", "Franchised Merseyrail", "Franchised Northern Trains", "Franchised ScotRail", "Franchised South Western Railway", "Franchised Southeastern", "Franchised TfW Rail", "Franchised TransPennine Express", "Franchised West Midlands Trains", "Open Access Grand Central", "Open Access Heathrow Express", "Open Access Hull Trains", "Open Access Lumo East Coast", "Open Access Lumo West Coast"];
const rpSelect = q.select({ period: "Time Period", gb: "National Great Britain", o0: "Franchised Avanti West Coast", o1: "Franchised c2c", o2: "Franchised Caledonian Sleeper", o3: "Franchised Chiltern Railways", o4: "Franchised CrossCountry", o5: "Franchised East Midlands Railway", o6: "Franchised Elizabeth line", o7: "Franchised Great Western Railway", o8: "Franchised Greater Anglia", o9: "Franchised Greater Thameslink Railway", o10: "Franchised London North Eastern Railway", o11: "Franchised London Overground", o12: "Franchised Merseyrail", o13: "Franchised Northern Trains", o14: "Franchised ScotRail", o15: "Franchised South Western Railway", o16: "Franchised Southeastern", o17: "Franchised TfW Rail", o18: "Franchised TransPennine Express", o19: "Franchised West Midlands Trains", o20: "Open Access Grand Central", o21: "Open Access Heathrow Express", o22: "Open Access Hull Trains", o23: "Open Access Lumo East Coast", o24: "Open Access Lumo West Coast" });
const rcxSelect = q.select({ period: "Time Period", op: "Operator", pct: "Cancelled Percent Period", ann: "Cancelled Percent Moving Annual" });
const airSelect = q.select({ period: "Period", airport: "Airport", pax: "Passengers 12 Months", prior: "Passengers Prior 12 Months", chg: "Change Percent" });
const dailySelect = q.select({ week: "Week Commencing", road: "all_motor_vehicles", rail: "national_rail", bus: "bus_excluding_london", tube: "tfl_tube" });
const SPEND_YEARS: number[] = [];
for (let y = 2006; y <= 2024; y++) SPEND_YEARS.push(y);
const spendSelect = q.select({ fn: "Function", type: "Type", y2006: "2006", y2007: "2007", y2008: "2008", y2009: "2009", y2010: "2010", y2011: "2011", y2012: "2012", y2013: "2013", y2014: "2014", y2015: "2015", y2016: "2016", y2017: "2017", y2018: "2018", y2019: "2019", y2020: "2020", y2021: "2021", y2022: "2022", y2023: "2023", y2024: "2024" });
const spendTSelect = q.select({ cash: "Cash Terms Billion", real: "Real Terms Billion", year: "Financial Year Ending" });
const vehSelect = q.select({ geo: "Geography", date: "Date", cars: "Cars", total: "Total" });
const QTRS: string[] = [];
for (let y = 2016; y <= 2026; y++) for (let n = 1; n <= 4; n++) if (!(y === 2026 && n > 2)) QTRS.push(y + " Q" + n);
const ulevSelect = q.select({ fuel: "Fuel", keep: "Keepership", q2016Q1: "2016 Q1", q2016Q2: "2016 Q2", q2016Q3: "2016 Q3", q2016Q4: "2016 Q4", q2017Q1: "2017 Q1", q2017Q2: "2017 Q2", q2017Q3: "2017 Q3", q2017Q4: "2017 Q4", q2018Q1: "2018 Q1", q2018Q2: "2018 Q2", q2018Q3: "2018 Q3", q2018Q4: "2018 Q4", q2019Q1: "2019 Q1", q2019Q2: "2019 Q2", q2019Q3: "2019 Q3", q2019Q4: "2019 Q4", q2020Q1: "2020 Q1", q2020Q2: "2020 Q2", q2020Q3: "2020 Q3", q2020Q4: "2020 Q4", q2021Q1: "2021 Q1", q2021Q2: "2021 Q2", q2021Q3: "2021 Q3", q2021Q4: "2021 Q4", q2022Q1: "2022 Q1", q2022Q2: "2022 Q2", q2022Q3: "2022 Q3", q2022Q4: "2022 Q4", q2023Q1: "2023 Q1", q2023Q2: "2023 Q2", q2023Q3: "2023 Q3", q2023Q4: "2023 Q4", q2024Q1: "2024 Q1", q2024Q2: "2024 Q2", q2024Q3: "2024 Q3", q2024Q4: "2024 Q4", q2025Q1: "2025 Q1", q2025Q2: "2025 Q2", q2025Q3: "2025 Q3", q2025Q4: "2025 Q4", q2026Q1: "2026 Q1", q2026Q2: "2026 Q2" });
const busSelect = q.select({ ye: "Year ending March", eng: "England", lon: "London", out: "England outside London" });
const busSSelect = q.select({ ye: "Year ending March", area: "Area", fares: "Passenger fare receipts", support: "Gross Public Transport Support" });
const speedSelect = q.select({ metric: "Metric", value: "Value", unit: "Unit", period: "Period", url: "Source Link" });

const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const fmt = (v: number) => nf(0, 0).format(v);
const bn = (m: number) => "£" + nf(1, 1).format(m / 1000) + "bn";

const PAL = ["var(--c-ink)"];
const colFor = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return PAL[h % PAL.length];
};
const topBar = (c: string) => ({ borderTop: "4px solid " + c });

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}
const str = (v: unknown) => String(v ?? "").trim();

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
const SHARE_TOPIC = "Transport";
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

function useAll(query: any): { rows: any[]; ready: boolean; failed: boolean } {
  const { data, status, hasNextPage, fetchNextPage, isFetching } = query;
  useEffect(() => {
    if (hasNextPage && !isFetching) fetchNextPage();
  }, [hasNextPage, isFetching]);
  const rows = useMemo(() => (data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any), [data]);
  return { rows, ready: status === "success" && !hasNextPage, failed: status === "error" };
}

/* ---------- KPI cards ---------- */
type K = { id: string; label: string; value: number | null; of: number | null; unit: string; period: string; prior: number | null; priorPeriod: string; source: string; url: string };
const mapK = (f: any): K => ({ id: str(f.id), label: str(f.label), value: toNum(f.value), of: toNum(f.of), unit: str(f.unit), period: str(f.period), prior: toNum(f.prior), priorPeriod: str(f.priorPeriod), source: str(f.source), url: str(f.url) });

function show(k: K, v: number): { pre: string; n: string; suf: string } {
  const u = k.unit;
  if (u.indexOf("£bn") === 0) return { pre: "£", n: nf(1, 1).format(v), suf: "bn" };
  if (u === "billion vehicle km") return { pre: "", n: nf(1, 1).format(v), suf: "bn km" };
  if (u === "million") return v >= 1000 ? { pre: "", n: nf(2, 2).format(v / 1000), suf: "bn" } : { pre: "", n: fmt(v), suf: "m" };
  if (u === "passengers" || u === "vehicles" || u === "offences") return v >= 1e6 ? { pre: "", n: nf(2, 2).format(v / 1e6), suf: "m" } : { pre: "", n: fmt(v), suf: "" };
  if (u.charAt(0) === "%") return { pre: "", n: nf(1, 1).format(v), suf: "%" };
  if (u.indexOf("ratio") === 0) return { pre: "", n: fmt(v * 100), suf: "%" };
  return { pre: "", n: fmt(v), suf: "" };
}
function showDelta(k: K, c: number): string {
  const a = Math.abs(c), u = k.unit;
  if (u.indexOf("£bn") === 0) return "£" + nf(1, 1).format(a) + "bn";
  if (u === "billion vehicle km") return nf(1, 1).format(a) + "bn km";
  if (u === "million") return a >= 1000 ? nf(2, 2).format(a / 1000) + "bn" : fmt(a) + "m";
  if (u === "passengers" || u === "vehicles" || u === "offences") return a >= 1e6 ? nf(2, 2).format(a / 1e6) + "m" : fmt(a);
  if (u.charAt(0) === "%") return nf(1, 1).format(a) + " pts";
  if (u.indexOf("ratio") === 0) return fmt(a * 100) + " pts";
  return fmt(a);
}

function Delta({ k }: { k: K }) {
  if (k.value === null || k.prior === null) return <p className="mt-2 h-4" />;
  const c = k.value - k.prior;
  const dir = Math.abs(c) < 1e-9 ? 0 : c > 0 ? 1 : -1;
  return (
    <p className="mt-2 text-[13px] font-medium text-muted-foreground">
      <span className="text-xs">{dir > 0 ? "▲" : dir < 0 ? "▼" : "•"} </span>
      {dir === 0 ? "No change" : showDelta(k, c)}
      {k.priorPeriod && dir !== 0 ? <span className="font-normal"> vs {k.priorPeriod}</span> : null}
    </p>
  );
}

function Big({ k, size = "text-4xl" }: { k: K; size?: string }) {
  if (k.value === null) return null;
  const x = show(k, k.value);
  return (
    <p className={"font-bold leading-none tracking-tight tabular-nums " + size}>
      {x.pre}
      {x.n}
      {x.suf ? <span className="text-xl font-semibold text-muted-foreground">{x.suf}</span> : null}
      {k.of !== null ? <span className="text-xl font-semibold text-muted-foreground"> of {fmt(k.of)}</span> : null}
    </p>
  );
}

function SourceLine({ k }: { k: K }) {
  return (
    <BrandStrip pad="p5s" compact><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
      <p className="max-w-full">
        {k.period}
        {k.source ? " · " : ""}
        {k.url ? <a href={k.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{k.source}</a> : k.source}
      </p>
    </div></BrandStrip>
  );
}

function kSpec(k: K, label: string, note: string | undefined, id: string): ShareSpec {
  const x = k.value !== null ? show(k, k.value) : null;
  const xs = x ? x.pre + x.n + x.suf : "";
  let change: string | undefined;
  let hd = "";
  if (k.value !== null && k.prior !== null) {
    const c = k.value - k.prior;
    const same = Math.abs(c) < 1e-9;
    change = (same ? "• No change" : (c > 0 ? "▲ " : "▼ ") + showDelta(k, c)) + (k.priorPeriod ? " vs " + k.priorPeriod : "");
    hd = same ? ", unchanged" + (k.priorPeriod ? " since " + k.priorPeriod : "") : ", " + (c > 0 ? "up " : "down ") + showDelta(k, c) + (k.priorPeriod ? " since " + k.priorPeriod : "");
  }
  return {
    id,
    title: label,
    headline: xs ? label + ": " + xs + (k.of !== null ? " of " + fmt(k.of) : "") + hd : undefined,
    topic: "Transport",
    date: k.period || undefined,
    change,
    figure: xs || "—",
    figureNote: [k.of !== null ? "Of " + fmt(k.of) + "." : "", note ?? ""].filter(Boolean).join(" ") || undefined,
    foot: "Source: " + (k.source || "Department for Transport") + (k.period ? " · " + k.period : ""),
  };
}

function StatCard({ k, label, note, sid, lead }: { k: K; label?: string; note?: string; sid?: string; lead?: boolean }) {
  return (
    <div data-share-id={sid} className={"flex h-full min-w-0 flex-col justify-between rounded-[22px] border border-t-4 bg-card p-5 text-card-foreground shadow-sm" + (lead ? " c10-lead" : "")} style={{ borderTopColor: colFor(k.id) }}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label ?? k.label}</p>
          {sid ? <div className={SHARE_WRAP}><ShareMenu spec={() => kSpec(k, label ?? k.label, note, sid)} /></div> : null}
        </div>
        <div className="mt-2.5"><Big k={k} /></div>
        <Delta k={k} />
        {note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{note}</p> : null}
      </div>
      <SourceLine k={k} />
    </div>
  );
}

/* ---------- line chart ---------- */
type TP = { x: number; label: string; v: number };
type Ser = { name: string; pts: TP[]; tone?: "primary" | "muted" | "dark" };
const STROKE = { primary: "stroke-primary", muted: "stroke-muted-foreground", dark: "stroke-foreground" };
const FILL = { primary: "fill-primary", muted: "fill-muted-foreground", dark: "fill-foreground" };
const BG = { primary: "bg-primary", muted: "bg-muted-foreground", dark: "bg-foreground" };

function smoothPath(pts: { px: number; py: number }[]): string {
  const n = pts.length;
  if (n < 3) return pts.map((p, j) => (j ? "L" : "M") + p.px.toFixed(1) + " " + p.py.toFixed(1)).join(" ");
  const dx: number[] = [], sl: number[] = [];
  for (let i = 0; i < n - 1; i++) { dx.push(pts[i + 1].px - pts[i].px || 1e-6); sl.push((pts[i + 1].py - pts[i].py) / dx[i]); }
  const t: number[] = [sl[0]];
  for (let i = 1; i < n - 1; i++) t.push(sl[i - 1] * sl[i] <= 0 ? 0 : (sl[i - 1] + sl[i]) / 2);
  t.push(sl[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (sl[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / sl[i], b = t[i + 1] / sl[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * sl[i]; t[i + 1] = k * b * sl[i]; }
  }
  let d = "M" + pts[0].px.toFixed(1) + " " + pts[0].py.toFixed(1);
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += " C" + (pts[i].px + h).toFixed(1) + " " + (pts[i].py + t[i] * h).toFixed(1) + " " + (pts[i + 1].px - h).toFixed(1) + " " + (pts[i + 1].py - t[i + 1] * h).toFixed(1) + " " + pts[i + 1].px.toFixed(1) + " " + pts[i + 1].py.toFixed(1);
  }
  return d;
}

function niceStep(raw: number) {
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

function LineChart({ series, fmtTick, fmtTip, label, height = 210, zero = false }: { series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; label: string; height?: number; zero?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState(520);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const set = () => setCw(Math.round(el.getBoundingClientRect().width) || 520);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.pts);
  if (all.length < 2) return <p className="py-8 text-center text-sm text-muted-foreground">Not enough data to chart.</p>;
  const W = Math.max(240, cw), H = height, L = 56, R = 14, T = 14, B = 28;
  const xs = all.map((p) => p.x);
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const vmin = zero ? 0 : Math.min(...all.map((p) => p.v)), vmax = Math.max(...all.map((p) => p.v));
  const pad = zero ? (vmax - vmin) * 0.05 : (vmax - vmin) * 0.18 || Math.abs(vmax) * 0.05 || 1;
  const lo0 = zero ? 0 : vmin - pad, hi0 = vmax + pad;
  const step = niceStep((hi0 - lo0) / 4);
  const lo = Math.floor(lo0 / step) * step, hi = Math.ceil(hi0 / step) * step;
  const x = (v: number) => L + ((v - xmin) / (xmax - xmin || 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  const uniq = Array.from(new Map(all.map((p) => [p.x, p.label])).entries()).sort((a, b) => a[0] - b[0]);
  const nLab = Math.min(W < 380 ? 3 : 4, uniq.length);
  const labelIdx = Array.from(new Set(Array.from({ length: nLab }, (_, i) => Math.round((i * (uniq.length - 1)) / (nLab - 1 || 1)))));
  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0, bd = Infinity;
    uniq.forEach(([ux], i) => { const d = Math.abs(x(ux) - px); if (d < bd) { bd = d; best = i; } });
    setHover(best);
  };
  const hx = hover !== null ? uniq[hover][0] : null;
  const dense = all.length > 24;
  return (
    <div className="relative" ref={wrap}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label={label}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth={1} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground" fontSize={10.5}>{fmtTick(v)}</text>
          </g>
        ))}
        {labelIdx.map((i) => (
          <text key={uniq[i][1]} x={x(uniq[i][0])} y={H - 8} textAnchor={i === 0 ? "start" : i === uniq.length - 1 ? "end" : "middle"} className="fill-muted-foreground" fontSize={10.5}>{uniq[i][1]}</text>
        ))}
        {series.map((s) => {
          const tone = s.tone ?? "primary";
          const d = smoothPath(s.pts.map((p) => ({ px: x(p.x), py: y(p.v) })));
          return (
            <g key={s.name}>
              <path d={d} fill="none" className={tone === "primary" ? undefined : STROKE[tone]} stroke={tone === "primary" ? colFor(label) : undefined} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
              {!dense && s.pts.map((p) => <circle key={p.x} cx={x(p.x)} cy={y(p.v)} r={2.5} className={tone === "primary" ? undefined : FILL[tone]} fill={tone === "primary" ? colFor(label) : undefined} />)}
              {s.pts.length > 0 && <circle cx={x(s.pts[s.pts.length - 1].x)} cy={y(s.pts[s.pts.length - 1].v)} r={4.5} className={tone === "primary" ? undefined : FILL[tone]} fill={tone === "primary" ? colFor(label) : undefined} />}
            </g>
          );
        })}
        {hx !== null && <line x1={x(hx)} x2={x(hx)} y1={T} y2={H - B} className="stroke-muted-foreground" strokeDasharray="3 3" />}
      </svg>
      {hx !== null && (
        <div className="pointer-events-none absolute top-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-md" style={{ left: Math.min(Math.max((x(hx) / W) * 100, 16), 84) + "%", transform: "translateX(-50%)" }}>
          <p className="font-semibold">{uniq[hover as number][1]}</p>
          {series.map((s) => {
            const p = s.pts.find((pp) => pp.x === hx);
            return p ? <p key={s.name} className="tabular-nums">{series.length > 1 ? s.name + ": " : ""}{fmtTip(p.v)}</p> : null;
          })}
        </div>
      )}
    </div>
  );
}

function Legend({ series, label }: { series: Ser[]; label?: string }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
      {series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><span className={"inline-block h-1 w-4 rounded " + ((s.tone ?? "primary") === "primary" ? "" : BG[s.tone ?? "primary"])} style={(s.tone ?? "primary") === "primary" ? { backgroundColor: colFor(label ?? "") } : undefined} />{s.name}</span>)}
    </div>
  );
}

function ChartCard({ title, big, sub, series, fmtTick, fmtTip, source, url, note, height, zero, sid, hl }: { hl?: string; title: string; big?: string; sub?: string; series: Ser[]; fmtTick: (v: number) => string; fmtTip: (v: number) => string; source: string; url?: string; note?: string; height?: number; zero?: boolean; sid?: string }) {
  const spec = (): ShareSpec => {
    const xs = Array.from(new Map(series.flatMap((s) => s.pts).map((p) => [p.x, p.label] as [number, string])).entries()).sort((a, b) => a[0] - b[0]);
    const idx = new Map(xs.map((e, i) => [e[0], i] as [number, number]));
    const main = series.find((s) => (s.tone ?? "primary") === "primary" && s.pts.length > 1) || series.find((s) => s.pts.length > 1);
    const lab = (l: string) => l.replace(/^(\d{4})e$/, "$1 (estimate)");
    let headline: string | undefined;
    if (main) {
      const a = main.pts.find((p) => p.v !== 0) || main.pts[0], b = main.pts[main.pts.length - 1];
      headline = (hl || (series.length === 1 ? title : main.name)) + ": " + fmtTip(b.v) + " in " + lab(b.label) + (b.v === a.v ? ", the same as " : b.v > a.v ? ", up from " : ", down from ") + fmtTip(a.v) + " in " + lab(a.label);
    }
    return {
      id: sid as string,
      title,
      headline,
      topic: "Transport",
      date: xs.length ? lab(xs[xs.length - 1][1]) : undefined,
      subtitle: big ? big + (sub ? ", " + sub : "") : undefined,
      xLabels: xs.map((e) => e[1]),
      yFmt: fmtTick,
      lines: series.map((s) => {
        const t = s.tone ?? "primary";
        const last = s.pts[s.pts.length - 1];
        return { pts: s.pts.map((p) => ({ x: idx.get(p.x) as number, y: p.v })), color: t === "primary" ? GREEN : t === "dark" ? "var(--c-ink)" : "var(--c-comp)", dashed: t === "muted", label: s.name + (last ? ": " + fmtTip(last.v) : "") };
      }),
      foot: "Source: " + source + (note ? " · " + note : ""),
    };
  };
  return (
    <div data-share-id={sid} className="flex h-full min-w-0 flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={topBar(colFor(title))}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        {sid ? <div className={SHARE_WRAP}><ShareMenu spec={spec} /></div> : null}
      </div>
      {big ? (
        <div className="mt-2.5 flex items-end gap-3">
          <p className="text-3xl font-bold leading-none tracking-tight tabular-nums">{big}</p>
          {sub ? <p className="pb-0.5 text-[13px] text-muted-foreground">{sub}</p> : null}
        </div>
      ) : null}
      {note ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{note}</p> : null}
      <div className="mt-3 flex-1">
        <LineChart series={series} fmtTick={fmtTick} fmtTip={fmtTip} label={title} height={height} zero={zero} />
      </div>
      {series.length > 1 ? <Legend series={series} label={title} /> : null}
      <BrandStrip pad="p5s" compact><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
        <span className="max-w-full">{url ? <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{source}</a> : source}</span>
      </div></BrandStrip>
    </div>
  );
}

function Section({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-xl font-bold tracking-tight md:text-2xl">{title}</h3>
        {intro ? <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{intro}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Panel({ title, children, foot, fit, share, sid }: { title: string; children: React.ReactNode; foot?: React.ReactNode; fit?: boolean; share?: () => ShareSpec; sid?: string }) {
  return (
    <div data-share-id={sid} className={(fit ? "flex flex-col" : "flex h-full flex-col") + " min-w-0 rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm"} style={topBar(colFor(title))}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        {share ? <div className={SHARE_WRAP}><ShareMenu spec={share} /></div> : null}
      </div>
      <div className="mt-3 flex-1 space-y-2.5">{children}</div>
      <BrandStrip pad="p5s" compact><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
        <div className="max-w-full">{foot}</div>
      </div></BrandStrip>
    </div>
  );
}

function HBar({ label, value, max, text, sub }: { label: string; value: number; max: number; text: string; sub?: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate">{label}</span>
        <span className="shrink-0 font-semibold tabular-nums">{text}{sub ? <span className="font-normal text-muted-foreground"> {sub}</span> : null}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-muted">
        <div className="h-2 rounded-full" style={{ width: Math.max(1.5, Math.min(100, (value / (max || 1)) * 100)) + "%", backgroundColor: "var(--c-ink)" }} />
      </div>
    </div>
  );
}

const MON: Record<string, number> = { January: 0, February: 1, March: 2, April: 3, May: 4, June: 5, July: 6, August: 7, September: 8, October: 9, November: 10, December: 11 };
const xMonth = (s: string): number | null => { const m = /^([A-Za-z]+) (\d{4})$/.exec(s.trim()); if (!m || MON[m[1]] === undefined) return null; return parseInt(m[2], 10) + MON[m[1]] / 12; };
const xQuarter = (s: string): number | null => { const m = /^(\d{4}) Q([1-4])/.exec(s.trim()); return m ? parseInt(m[1], 10) + (parseInt(m[2], 10) - 1) / 4 : null; };
const qKey = (s: string): string => { const m = /^(\d{4}) Q([1-4])/.exec(s.trim()); return m ? m[1] + " Q" + m[2] : ""; };
const fyLabel = (end: number) => end - 1 + "/" + String(end).slice(2);
const bnV = (v: number) => "£" + nf(1, 1).format(v) + "bn";
const mV = (v: number) => nf(1, 1).format(v) + "m";

function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>;
}
function Cite({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{children}</a>;
}

const TFL_URL = "https://tfl.gov.uk/modes/driving/ultra-low-emission-zone";
const CC_URL = "https://tfl.gov.uk/modes/driving/congestion-charge";
const TFL_MONTHS = ["Apr 2026", "May 2026", "Jun 2026"];
const TFL_ROWS: { label: string; v: string[] }[] = [
  { label: "ULEZ compliance rate (vehicles seen)", v: ["97.7%", "97.7%", "97.7%"] },
  { label: "Non-compliant vehicles seen a day (average)", v: ["50,531", "51,116", "51,387"] },
  { label: "Non-compliant vehicles that paid the charge, a day", v: ["21,715", "21,711", "21,410"] },
  { label: "Penalty charge notices issued a day", v: ["4,259", "4,371", "4,339"] },
  { label: "Penalty charge notices issued in the month", v: ["127,782", "135,503", "130,169"] },
];
const TFL_TYPES: [string, string][] = [["Cars", "98.2%"], ["Vans", "94.2%"], ["Motorcycles", "96.9%"], ["Minibuses", "88.3%"]];

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "Transport and Infrastructure at a Glance" });
  const subtitle = useTextSetting({ name: "subtitle", label: "Section subtitle", initialValue: "Roads, rail, buses, flying and vehicles in Great Britain and the UK, from official statistics. Where no official figure exists, this page says so." });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Sources: Department for Transport (DfT) road traffic estimates, reported road casualties, road conditions in England, local road maintenance ratings, vehicle licensing statistics, bus statistics, daily domestic transport use by mode and Transport Statistics Great Britain (public expenditure); Office of Rail and Road (ORR) passenger rail usage and performance tables; Civil Aviation Authority UK airport data; Home Office police powers and procedures (roads policing); Transport for London ULEZ Key Fact Sheet (April to June 2026). Road traffic, casualty and road-condition figures cover Great Britain or England as labelled. Casualty figures for the latest year are provisional. Speeding figures cover England and Wales excluding the Metropolitan Police and are labelled Official Statistics in Development. Rail periods are 13 four-week periods a year. Spending is public expenditure on transport by all levels of government in cash terms unless a chart says real terms; the year shown is the financial year ending in that year. The ULEZ figures are copied by hand from TfL's published fact sheet and updated when TfL publishes a new one.",
  });

  const kQ = useAll(useRecords({ from: ds.kpis, select: kpiSelect, count: 100 }));
  const tQ = useAll(useRecords({ from: ds.traffic, select: trafficSelect, count: 100 }));
  const cQ = useAll(useRecords({ from: ds.cas, select: casSelect, count: 100 }));
  const rcQ = useAll(useRecords({ from: ds.rc, select: rcSelect, count: 100 }));
  const raQ = useAll(useRecords({ from: ds.rating, select: ratingSelect, count: 100 }));
  const rjQ = useAll(useRecords({ from: ds.rj, select: rjSelect, count: 100 }));
  const rpQ = useAll(useRecords({ from: ds.rp, select: rpSelect, count: 100 }));
  const rxQ = useAll(useRecords({ from: ds.rcx, select: rcxSelect, count: 100 }));
  const aQ = useAll(useRecords({ from: ds.air, select: airSelect, count: 100 }));
  const dQ = useAll(useRecords({ from: ds.daily, select: dailySelect, count: 100 }));
  const sQ = useAll(useRecords({ from: ds.spend, select: spendSelect, count: 100 }));
  const stQ = useAll(useRecords({ from: ds.spendT, select: spendTSelect, count: 100 }));
  const vQ = useAll(useRecords({ from: ds.veh, select: vehSelect, count: 100 }));
  const uQ = useAll(useRecords({ from: ds.ulev, select: ulevSelect, count: 100 }));
  const bQ = useAll(useRecords({ from: ds.bus, select: busSelect, count: 100 }));
  const bsQ = useAll(useRecords({ from: ds.busS, select: busSSelect, count: 100 }));
  const spQ = useAll(useRecords({ from: ds.speed, select: speedSelect, count: 100 }));

  const loading = ![kQ, tQ, cQ, rcQ, raQ, rjQ, rpQ, rxQ, aQ, dQ, sQ, stQ, vQ, uQ, bQ, bsQ, spQ].every((x) => x.ready || x.failed);
  const failed = kQ.failed;

  const kpis = useMemo(() => kQ.rows.map(mapK).filter((k) => k.id && k.value !== null), [kQ.rows]);
  const kp = (id: string) => kpis.find((k) => k.id === id);

  /* ----- road traffic ----- */
  const traffic = useMemo(
    () => tQ.rows.map((f) => ({ x: xMonth(str(f.ye)), label: str(f.ye), cars: toNum(f.cars), lcv: toNum(f.lcv), hgv: toNum(f.hgv), all: toNum(f.all) })).filter((r) => r.x !== null).sort((a, b) => (a.x as number) - (b.x as number)),
    [tQ.rows]
  );
  const tPts = (key: "cars" | "lcv" | "hgv" | "all"): TP[] => traffic.filter((r) => (r.x as number) >= 2000 && r[key] !== null).map((r) => ({ x: r.x as number, label: r.label, v: r[key] as number }));

  const daily = useMemo(
    () => dQ.rows.map((f) => ({ t: new Date(str(f.week)).getTime(), road: toNum(f.road), rail: toNum(f.rail), bus: toNum(f.bus), tube: toNum(f.tube) })).filter((r) => !isNaN(r.t)).sort((a, b) => a.t - b.t),
    [dQ.rows]
  );
  const dPts = (key: "road" | "rail" | "bus" | "tube"): TP[] =>
    daily.filter((r) => r[key] !== null).map((r) => ({ x: r.t / (365.25 * 86400000) + 1970, label: new Date(r.t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), v: r[key] as number }));

  /* ----- casualties ----- */
  const cas = useMemo(() => {
    const m: Record<string, Record<string, Record<number, number>>> = {};
    cQ.rows.forEach((f) => {
      const u = str(f.user), s = str(f.sev), y = toNum(f.year), v = toNum(f.value);
      if (!u || !s || y === null || v === null) return;
      m[u] = m[u] || {};
      m[u][s] = m[u][s] || {};
      m[u][s][y] = v;
    });
    return m;
  }, [cQ.rows]);
  const casAll = cas["All road users"] ?? {};
  const casYears = Object.keys(casAll["Killed"] ?? {}).map(Number).sort((a, b) => a - b);
  const casLast = casYears.length ? casYears[casYears.length - 1] : 0;
  const casProv = cQ.rows.some((f) => toNum(f.year) === casLast && str(f.status) === "Provisional");
  const casSeries = (sev: string): TP[] => casYears.filter((y) => casAll[sev] && casAll[sev][y] !== undefined).map((y) => ({ x: y, label: String(y), v: casAll[sev][y] }));
  const casUsers = Object.keys(cas).filter((u) => u !== "All road users").map((u) => ({ u, v: cas[u]["Killed"] ? cas[u]["Killed"][casLast] : undefined })).filter((r) => r.v !== undefined).map((r) => ({ u: r.u, v: r.v as number })).sort((a, b) => b.v - a.v);

  /* ----- road condition ----- */
  const rcm = useMemo(() => {
    const m: Record<string, Record<string, Record<number, number>>> = {};
    rcQ.rows.forEach((f) => {
      const c = str(f.cls), a = str(f.area), y = toNum(f.year), v = toNum(f.pct);
      if (!c || !a || y === null || v === null) return;
      m[c] = m[c] || {};
      m[c][a] = m[c][a] || {};
      m[c][a][y] = v;
    });
    return m;
  }, [rcQ.rows]);
  const CLASSES = ["A roads and motorways", "B and C roads", "Unclassified roads"];
  const engKey = (c: string) => Object.keys(rcm[c] ?? {}).find((a) => /^England/i.test(a)) ?? "";
  const rcSeries = (c: string): TP[] => { const e = rcm[c] ? rcm[c][engKey(c)] : undefined; return e ? Object.keys(e).map(Number).sort((a, b) => a - b).map((y) => ({ x: y, label: "Year to March " + y, v: e[y] })) : []; };
  const rcRegions = (c: string) => {
    const areas = rcm[c] ?? {};
    let ly = 0;
    Object.keys(areas).forEach((a) => Object.keys(areas[a]).forEach((y) => { if (+y > ly) ly = +y; }));
    return { ly, rows: Object.keys(areas).filter((a) => !/^England/i.test(a) && areas[a][ly] !== undefined).map((a) => ({ a, v: areas[a][ly] })).sort((x, y) => y.v - x.v) };
  };
  const ratings = useMemo(() => {
    const m: Record<string, number> = {};
    raQ.rows.forEach((f) => { const r = str(f.rating), n = toNum(f.n); if (r && n !== null) m[r] = n; });
    return m;
  }, [raQ.rows]);
  const ratingTotal = (ratings["Green"] ?? 0) + (ratings["Amber"] ?? 0) + (ratings["Red"] ?? 0);
  const speedRows = useMemo(() => spQ.rows.map((f) => ({ metric: str(f.metric), value: toNum(f.value), unit: str(f.unit), period: str(f.period), url: str(f.url) })), [spQ.rows]);

  /* ----- rail ----- */
  const rjPts: TP[] = useMemo(
    () => rjQ.rows.map((f) => { const m = /^Apr \d{4} to Mar (\d{4})/.exec(str(f.period)); return { end: m ? parseInt(m[1], 10) : 0, v: toNum(f.v) }; }).filter((r) => r.end >= 1995 && r.v !== null).sort((a, b) => a.end - b.end).map((r) => ({ x: r.end, label: fyLabel(r.end), v: r.v as number })),
    [rjQ.rows]
  );
  const perf = useMemo(
    () => rpQ.rows.map((f) => { const m = /to [A-Za-z]+ (\d{4}) \(Period (\d+)\)/.exec(str(f.period)); return m ? { end: parseInt(m[1], 10), p: parseInt(m[2], 10), f } : null; }).filter((r) => r !== null).map((r) => r as { end: number; p: number; f: any }).sort((a, b) => a.end * 100 + a.p - (b.end * 100 + b.p)),
    [rpQ.rows]
  );
  const pX = (r: { end: number; p: number }) => r.end + (r.p - 1) / 13;
  const pL = (r: { end: number; p: number }) => "Period " + r.p + ", " + fyLabel(r.end);
  const ppmPts: TP[] = perf.filter((r) => toNum(r.f.gb) !== null).map((r) => ({ x: pX(r), label: pL(r), v: toNum(r.f.gb) as number }));
  const lastPerf = perf.length ? perf[perf.length - 1] : null;
  const opRows = lastPerf ? OPS.map((c, i) => ({ name: c.replace(/^(Franchised|Open Access) /, ""), open: /^Open/.test(c), v: toNum(lastPerf.f["o" + i]) })).filter((r) => r.v !== null).map((r) => ({ name: r.name, open: r.open, v: r.v as number })).sort((a, b) => a.v - b.v) : [];
  const canc = useMemo(
    () => rxQ.rows.filter((f) => str(f.op) === "Great Britain").map((f) => { const m = /to [A-Za-z]+ (\d{4}) \(Period (\d+)\)/.exec(str(f.period)); return m ? { end: parseInt(m[1], 10), p: parseInt(m[2], 10), pct: toNum(f.pct), ann: toNum(f.ann) } : null; }).filter((r) => r !== null).map((r) => r as { end: number; p: number; pct: number | null; ann: number | null }).sort((a, b) => a.end * 100 + a.p - (b.end * 100 + b.p)),
    [rxQ.rows]
  );
  const cancPts = (key: "pct" | "ann"): TP[] => canc.filter((r) => r[key] !== null).map((r) => ({ x: pX(r), label: pL(r), v: r[key] as number }));

  /* ----- aviation ----- */
  const airports = useMemo(() => aQ.rows.map((f) => ({ name: str(f.airport), pax: toNum(f.pax), chg: toNum(f.chg) })).filter((r) => r.name && r.pax !== null).map((r) => ({ name: r.name, pax: r.pax as number, chg: r.chg })).sort((a, b) => b.pax - a.pax).slice(0, 12), [aQ.rows]);
  const title1 = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

  /* ----- buses ----- */
  const busPts = (key: "eng" | "lon" | "out"): TP[] => bQ.rows.map((f) => ({ ye: toNum(f.ye), v: toNum(f[key]) })).filter((r) => r.ye !== null && r.v !== null).sort((a, b) => (a.ye as number) - (b.ye as number)).map((r) => ({ x: r.ye as number, label: fyLabel(r.ye as number), v: (r.v as number) / 1000 }));
  const busSup = useMemo(() => bsQ.rows.filter((f) => str(f.area) === "England").map((f) => ({ ye: toNum(f.ye), fares: toNum(f.fares), support: toNum(f.support) })).filter((r) => r.ye !== null).sort((a, b) => (a.ye as number) - (b.ye as number)), [bsQ.rows]);
  const bsPts = (key: "fares" | "support"): TP[] => busSup.filter((r) => r[key] !== null).map((r) => ({ x: r.ye as number, label: fyLabel(r.ye as number), v: (r[key] as number) / 1000 }));

  /* ----- vehicles ----- */
  const vehUK = useMemo(() => vQ.rows.filter((f) => str(f.geo) === "United Kingdom").map((f) => ({ key: qKey(str(f.date)), x: xQuarter(str(f.date)), total: toNum(f.total), cars: toNum(f.cars) })).filter((r) => r.x !== null && r.total !== null).sort((a, b) => (a.x as number) - (b.x as number)), [vQ.rows]);
  const fleetPts = (key: "total" | "cars"): TP[] => vehUK.filter((r) => r[key] !== null).map((r) => ({ x: r.x as number, label: r.key, v: (r[key] as number) / 1000 }));
  const ulev = useMemo(() => {
    const m: Record<string, any> = {};
    uQ.rows.forEach((f) => { if (/^Total$/i.test(str(f.keep))) m[str(f.fuel)] = f; });
    return m;
  }, [uQ.rows]);
  const bevPts: TP[] = QTRS.map((t) => ({ x: xQuarter(t) as number, label: t, v: ulev["Battery electric"] ? toNum(ulev["Battery electric"]["q" + t.replace(" ", "")]) : null })).filter((r) => r.v !== null).map((r) => ({ x: r.x, label: r.label, v: (r.v as number) / 1e6 }));
  const sharePts: TP[] = QTRS.map((t) => {
    const b = ulev["Battery electric"] ? toNum(ulev["Battery electric"]["q" + t.replace(" ", "")]) : null;
    const tot = vehUK.find((r) => r.key === t);
    return b !== null && tot && tot.total ? { x: xQuarter(t) as number, label: t, v: (b / (tot.total * 1000)) * 100 } : null;
  }).filter((r) => r !== null).map((r) => r as TP);
  const lastQ = QTRS[QTRS.length - 1], lastQk = "q" + lastQ.replace(" ", "");
  const fuelMix = ["Battery electric", "Plug-in hybrid electric (petrol)", "Plug-in hybrid electric (diesel)", "Other fuel types"].map((fu) => ({ fu, v: ulev[fu] ? toNum(ulev[fu][lastQk]) : null })).filter((r) => r.v !== null).map((r) => ({ fu: r.fu, v: r.v as number }));

  /* ----- spending ----- */
  const sp = useMemo(() => {
    const m: Record<string, Record<string, Record<number, number>>> = {};
    sQ.rows.forEach((f) => {
      const fn = str(f.fn), ty = str(f.type);
      if (!fn || !ty) return;
      m[fn] = m[fn] || {};
      m[fn][ty] = m[fn][ty] || {};
      SPEND_YEARS.forEach((y) => { const v = toNum(f["y" + y]); if (v !== null) m[fn][ty][y] = v; });
    });
    return m;
  }, [sQ.rows]);
  const spYears = SPEND_YEARS.filter((y) => sp["UK total"] && sp["UK total"]["Total"] && sp["UK total"]["Total"][y] !== undefined);
  const spLast = spYears.length ? spYears[spYears.length - 1] : 0;
  const spPts = (fn: string): TP[] => spYears.filter((y) => sp[fn] && sp[fn]["Total"] && sp[fn]["Total"][y] !== undefined).map((y) => ({ x: y, label: fyLabel(y), v: sp[fn]["Total"][y] / 1000 }));
  const FUNCS = ["National roads", "Local roads", "Local public transport", "Railways", "Other transport"];
  const spBreak = FUNCS.map((fn) => ({ fn, v: sp[fn] && sp[fn]["Total"] ? sp[fn]["Total"][spLast] : undefined })).filter((r) => r.v !== undefined).map((r) => ({ fn: r.fn, v: r.v as number }));
  const stRows = useMemo(() => stQ.rows.map((f) => ({ y: toNum(f.year), cash: toNum(f.cash), real: toNum(f.real) })).filter((r) => r.y !== null).sort((a, b) => (a.y as number) - (b.y as number)), [stQ.rows]);
  const stPts = (key: "cash" | "real"): TP[] => stRows.filter((r) => r[key] !== null && (r.y as number) >= 2000).map((r) => ({ x: r.y as number, label: fyLabel(r.y as number), v: r[key] as number }));

  const src = (k: K | undefined, d: string) => (k ? k.source : d);
  const url = (k: K | undefined) => (k ? k.url : undefined);
  const kTraffic = kp("traffic_all"), kDeaths = kp("road_deaths"), kKsi = kp("road_ksi"), kRail = kp("rail_journeys"), kPpm = kp("rail_ppm"), kCancel = kp("rail_cancel"), kAir = kp("air_pax"), kSpend = kp("tr_spend"), kEv = kp("ev_share"), kBev = kp("ev_bev"), kSpeed = kp("speeding"), kUse = kp("use_motor"), kVeh = kp("veh_total");
  const kA = kp("road_red_a"), kBC = kp("road_red_bc"), kU = kp("road_red_u"), kGreen = kp("road_rating_green");

  // headline: "" for none, a function of the largest row, or a fixed sentence; default names the largest row
  type BRow = { label: string; v: number; text: string };
  const barSpec = (id: string, t: string, sub: string | undefined, rows: BRow[], foot: string, more?: string, headline?: string | ((top: BRow) => string), date?: string) => (): ShareSpec => {
    const top = rows.length ? rows.reduce((a, r) => (r.v > a.v ? r : a)) : null;
    const hd = headline === "" || !top || rows.length < 2 ? undefined : typeof headline === "function" ? headline(top) : headline || top.label + " is the largest, at " + top.text;
    return shareFitBars({
      id,
      title: t,
      headline: hd,
      topic: "Transport",
      date,
      subtitle: sub || undefined,
      bars: rows.map((r) => ({ label: r.label, value: r.v, text: r.text })),
      foot: "Source: " + foot + (date ? " · " + date : ""),
    });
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
      <div className="content space-y-12">
        <div>
          <style>{C10_CSS}</style>
          <Eyebrow>Transport</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}</div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        )}
        {!loading && failed && <p className="rounded-[22px] border p-6 text-sm text-muted-foreground">The transport figures could not be loaded just now. Please try again shortly.</p>}

        {!loading && !failed && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {kTraffic && <StatCard lead sid="road-traffic" k={kTraffic} label="Road traffic" note="Billion vehicle kilometres driven on Great Britain's roads in a year." />}
              {kDeaths && <StatCard sid="road-deaths" k={kDeaths} label="Killed on the roads" note={"Reported road deaths in Great Britain." + (casProv ? " The latest year is provisional." : "")} />}
              {kRail && <StatCard sid="rail-journeys" k={kRail} label="Rail journeys" note="Passenger journeys on Great Britain's railways in the financial year." />}
              {kPpm && <StatCard sid="trains-on-time" k={kPpm} label="Trains on time" note="Share of trains reaching their destination on time in the latest rail period." />}
              {kEv && <StatCard sid="electric-vehicles" k={kEv} label="Electric vehicles" note={kBev && kBev.value !== null ? fmt(kBev.value) + " battery electric vehicles are licensed in the UK." : undefined} />}
              {kAir && <StatCard sid="airport-passengers" k={kAir} label="Airport passengers" note="Passengers at UK airports over the last 12 months." />}
              {kSpend && <StatCard sid="transport-spending" k={kSpend} label="Public spending on transport" note="Spending by central and local government on transport, UK." />}
              {kSpeed && <StatCard sid="motoring-offences" k={kSpeed} label="Motoring offences" note="Recorded in England and Wales excluding the Metropolitan Police; most are speeding." />}
            </div>

            <Section title="Roads and traffic" intro="How much traffic uses Great Britain's roads, and how busy roads and railways are compared with before the pandemic.">
              <div className="grid gap-4 md:grid-cols-2">
                <ChartCard sid="traffic-by-vehicle" hl="Car and taxi traffic" title="GB road traffic by vehicle type" big={kTraffic && kTraffic.value !== null ? nf(1, 1).format(kTraffic.value) + "bn km" : undefined} sub={kTraffic ? "all vehicles, " + kTraffic.period : undefined} series={[{ name: "Cars and taxis", pts: tPts("cars") }, { name: "Light commercial vehicles", pts: tPts("lcv"), tone: "dark" }, { name: "Heavy goods vehicles", pts: tPts("hgv"), tone: "muted" }]} fmtTick={(v) => nf(0, 0).format(v)} fmtTip={(v) => nf(1, 1).format(v) + "bn km"} source={src(kTraffic, "DfT road traffic estimates")} url={url(kTraffic)} note="Billion vehicle kilometres, rolling 12 months, Great Britain." zero />
                <ChartCard sid="travel-vs-pandemic" hl="Road traffic" title="Travel compared with before the pandemic" big={kUse && kUse.value !== null ? fmt(kUse.value * 100) + "%" : undefined} sub={kUse ? "road traffic, " + kUse.period : undefined} series={[{ name: "Road traffic", pts: dPts("road") }, { name: "National rail", pts: dPts("rail"), tone: "dark" }, { name: "Buses outside London", pts: dPts("bus"), tone: "muted" }]} fmtTick={(v) => nf(0, 1).format(v * 100) + "%"} fmtTip={(v) => fmt(v * 100) + "% of baseline"} source={src(kUse, "DfT daily domestic transport use by mode")} url={url(kUse)} note="Weekly average of DfT's daily series, as a share of its pre-pandemic baseline (100% = the baseline level)." zero />
              </div>
            </Section>

            <Section title="Road safety" intro="People killed and seriously injured on Great Britain's roads.">
              <div className="grid gap-4 md:grid-cols-3">
                <ChartCard sid="road-deaths-trend" title="People killed on GB roads" big={casAll["Killed"] ? fmt(casAll["Killed"][casLast]) : undefined} sub={casLast + (casProv ? " (provisional)" : "")} series={[{ name: "Killed", pts: casSeries("Killed") }]} fmtTick={(v) => fmt(v)} fmtTip={(v) => fmt(v) + " killed"} source={src(kDeaths, "DfT reported road casualties")} url={url(kDeaths)} zero />
                <ChartCard sid="ksi-trend" title="Killed or seriously injured on GB roads" big={casAll["KSI (adjusted)"] ? fmt(casAll["KSI (adjusted)"][casLast]) : undefined} sub={casLast + (casProv ? " (provisional)" : "")} series={[{ name: "Killed or seriously injured", pts: casSeries("KSI (adjusted)"), tone: "dark" }]} fmtTick={(v) => fmt(v)} fmtTip={(v) => fmt(v)} source={src(kKsi, "DfT reported road casualties")} url={url(kKsi)} note="Adjusted by DfT for changes in how police record injury severity." zero />
                <Panel title={"Deaths by road user, " + casLast} sid="deaths-by-road-user" share={barSpec("deaths-by-road-user", "People killed on GB roads by road user, " + casLast, casProv ? "Provisional" : undefined, casUsers.map((r) => ({ label: r.u, v: r.v, text: fmt(r.v) })), src(kDeaths, "DfT reported road casualties"), undefined, (m) => m.label + ": " + m.text + " killed, the most of any road user group", String(casLast) + (casProv ? " (provisional)" : ""))} foot={<span>{src(kDeaths, "DfT reported road casualties")}{casProv ? ", provisional" : ""}</span>}>
                  {casUsers.map((r) => <HBar key={r.u} label={r.u} value={r.v} max={casUsers[0] ? casUsers[0].v : 1} text={fmt(r.v)} />)}
                </Panel>
              </div>
            </Section>

            <Section title="Potholes and the state of local roads" intro="There is no official national count of potholes. The nearest official measures are the DfT's road condition survey and its ratings of how well councils maintain their roads.">
              <div className="grid gap-4 md:grid-cols-2">
                <ChartCard sid="road-condition" hl="A roads to consider for maintenance" title="Local roads that should be considered for maintenance" series={[{ name: "A roads", pts: rcSeries(CLASSES[0]) }, { name: "B and C roads", pts: rcSeries(CLASSES[1]), tone: "dark" }, { name: "Unclassified roads", pts: rcSeries(CLASSES[2]), tone: "muted" }]} fmtTick={(v) => nf(0, 0).format(v) + "%"} fmtTip={(v) => nf(0, 0).format(v) + "%"} source={src(kA, "DfT road conditions in England")} url={url(kA)} note={"Share of road length in England where the machine survey says maintenance should be considered. " + (kA ? "Latest: A roads " + (kA.value ?? "") + "%, B and C roads " + (kBC ? kBC.value ?? "" : "") + "%, unclassified roads " + (kU ? kU.value ?? "" : "") + "% (" + kA.period + ")." : "")} zero />
                <Panel title="How councils rate on road maintenance, 2025 to 2026" sid="council-road-ratings" share={barSpec("council-road-ratings", "How councils rate on road maintenance, 2025 to 2026", "Councils in England. Red is the weakest rating, green the strongest", ["Green", "Amber", "Red"].filter((r) => ratings[r] !== undefined).map((r) => ({ label: r + " rated", v: ratings[r], text: fmt(ratings[r]) + " of " + fmt(ratingTotal) })), "DfT local road maintenance ratings", undefined, ratings["Green"] !== undefined ? fmt(ratings["Green"]) + " of " + fmt(ratingTotal) + " councils in England are rated green on road maintenance" : "", "2025 to 2026")} foot={<span>DfT local road maintenance ratings. <Cite href={kGreen ? kGreen.url : "https://www.gov.uk/government/publications/local-road-maintenance-ratings"}>View the ratings</Cite></span>}>
                  {["Green", "Amber", "Red"].map((r) => ratings[r] !== undefined ? <HBar key={r} label={r + " rated"} value={ratings[r]} max={ratingTotal || 1} text={fmt(ratings[r])} sub={"of " + fmt(ratingTotal) + " councils"} /> : null)}
                  <Note>Ratings combine road condition, use of best practice and investment. Red is the weakest rating, green the strongest.</Note>
                </Panel>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {[CLASSES[0], CLASSES[1]].map((c) => {
                  const r = rcRegions(c);
                  return (
                    <Panel key={c} title={(c === CLASSES[0] ? "A roads" : "B and C roads") + " needing a look, by region, to March " + r.ly} sid={c === CLASSES[0] ? "a-roads-by-region" : "bc-roads-by-region"} share={barSpec(c === CLASSES[0] ? "a-roads-by-region" : "bc-roads-by-region", (c === CLASSES[0] ? "A roads" : "B and C roads") + " needing a look, by region, to March " + r.ly, "Share of road length in England that should be considered for maintenance", r.rows.map((x) => ({ label: x.a, v: x.v, text: fmt(x.v) + "%" })), "DfT road conditions in England", undefined, (m) => m.label + " has the highest share, at " + m.text, "To March " + r.ly)} foot="Share of road length that should be considered for maintenance. DfT road conditions in England.">
                      {r.rows.map((x) => <HBar key={x.a} label={x.a} value={x.v} max={r.rows[0] ? r.rows[0].v : 1} text={fmt(x.v) + "%"} />)}
                    </Panel>
                  );
                })}
              </div>
            </Section>

            <Section title="Speeding, 20mph zones, e-scooters and e-bikes" intro="What the official figures show, and where there are no official figures.">
              <div className="grid gap-4 md:grid-cols-3">
                {kSpeed && <StatCard sid="motoring-offences-recorded" k={kSpeed} label="Motoring offences recorded" note={(speedRows.find((r) => /speed limit offences/i.test(r.metric)) ? "Around " + speedRows.find((r) => /speed limit offences/i.test(r.metric))?.value + "% of these were speeding. " : "") + "Excludes the Metropolitan Police. 'Official Statistics in Development'."} />}
                <Panel title="What is not published" foot="Checked against DfT, Home Office and ONS publications.">
                  <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                    <li><span className="font-semibold text-foreground">20mph coverage.</span> We found no official national figure for how much of the road network is limited to 20mph.</li>
                    <li><span className="font-semibold text-foreground">Potholes.</span> No national count of potholes is published; see the road condition measures above.</li>
                    <li><span className="font-semibold text-foreground">E-bikes and private e-scooters.</span> We found no official count of either in use.</li>
                  </ul>
                </Panel>
                <Panel title="E-scooters" foot={<span>DfT publishes casualty factsheets: <Cite href="https://www.gov.uk/government/statistics/reported-road-casualties-great-britain-e-scooter-factsheet-2024">e-scooter factsheet, 2024</Cite></span>}>
                  <Note>Rental e-scooters in government trials are the only e-scooters that can legally be used on public roads. Privately owned e-scooters can only be used on private land. Check GOV.UK for the current rules.</Note>
                </Panel>
              </div>
            </Section>

            <Section title="London's ULEZ and the congestion charge" intro="The Ultra Low Emission Zone covers all of Greater London (1,500 sq km) and has done since 29 August 2023. These figures are Transport for London's own.">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="min-w-0 md:col-span-2">
                  <Panel title="ULEZ key figures, April to June 2026" foot={<span>Source: <Cite href={TFL_URL}>Transport for London, ULEZ Key Fact Sheet, 1 April to 30 June 2026</Cite>. Copied by hand and updated when TfL publishes a new fact sheet.</span>}>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                            <th className="py-1 pr-3 font-semibold" />
                            {TFL_MONTHS.map((m) => <th key={m} className="px-2 py-1 text-right font-semibold">{m}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {TFL_ROWS.map((r) => (
                            <tr key={r.label} className="border-t">
                              <td className="py-2 pr-3">{r.label}</td>
                              {r.v.map((x, i) => <td key={i} className="px-2 py-2 text-right font-semibold tabular-nums">{x}</td>)}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Panel>
                </div>
                <Panel title="Compliance by vehicle type, June 2026" sid="ulez-compliance" share={barSpec("ulez-compliance", "London ULEZ compliance by vehicle type, June 2026", "Share of vehicles seen that meet the ULEZ standard", TFL_TYPES.map((t) => ({ label: t[0], v: parseFloat(t[1]), text: t[1] })), "TfL ULEZ Key Fact Sheet", undefined, "", "April to June 2026")} foot="TfL ULEZ Key Fact Sheet, April to June 2026.">
                  {TFL_TYPES.map((t) => <HBar key={t[0]} label={t[0]} value={parseFloat(t[1])} max={100} text={t[1]} />)}
                  <Note>The daily charge for a vehicle that does not meet the standard is £12.50. The penalty charge is £180, reduced to £90 if paid within 14 days.</Note>
                </Panel>
              </div>
              <Note>Compliance was 97.3% in September 2025, per the earlier TfL fact sheet (July to September 2025). The central London congestion charge rate is being changed by TfL; for the current rate and hours see <Cite href={CC_URL}>TfL's congestion charge page</Cite>. We do not quote a figure here because we cannot confirm the current one from a source.</Note>
            </Section>

            <Section title="Rail" intro="Passengers, punctuality and cancellations on Great Britain's railways.">
              <div className="grid gap-4 md:grid-cols-3">
                <ChartCard sid="rail-journeys-trend" title="GB rail passenger journeys" big={kRail && kRail.value !== null ? nf(2, 2).format(kRail.value / 1000) + "bn" : undefined} sub={kRail ? kRail.period : undefined} series={[{ name: "Journeys", pts: rjPts }]} fmtTick={(v) => nf(1, 1).format(v / 1000) + "bn"} fmtTip={(v) => nf(2, 2).format(v / 1000) + "bn journeys"} source={src(kRail, "ORR passenger rail usage")} url={url(kRail)} note="Financial years. Recent years are marked provisional by ORR." zero />
                <ChartCard sid="ppm-trend" title="GB trains on time (PPM)" big={kPpm && kPpm.value !== null ? nf(1, 1).format(kPpm.value) + "%" : undefined} sub={lastPerf ? pL(lastPerf) : undefined} series={[{ name: "Great Britain", pts: ppmPts }]} fmtTick={(v) => nf(0, 0).format(v) + "%"} fmtTip={(v) => nf(1, 1).format(v) + "%"} source={src(kPpm, "ORR public performance measure")} url={url(kPpm)} note="Share of trains reaching their final destination on time, by four-week period." />
                <ChartCard sid="cancellations" hl="Trains cancelled" title="GB trains cancelled" big={kCancel && kCancel.value !== null ? nf(1, 1).format(kCancel.value) + "%" : undefined} sub={lastPerf ? pL(lastPerf) : undefined} series={[{ name: "Each period", pts: cancPts("pct") }, { name: "Moving annual average", pts: cancPts("ann"), tone: "dark" }]} fmtTick={(v) => nf(0, 0).format(v) + "%"} fmtTip={(v) => nf(1, 1).format(v) + "%"} source={src(kCancel, "ORR trains planned and cancellations")} url={url(kCancel)} note="Share of planned trains cancelled, in whole or part." zero />
              </div>
              <div data-share-id="ppm-by-operator" className="flex flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm md:p-6" style={topBar("var(--c-ink)")}>
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">GB trains on time by operator{lastPerf ? ", " + pL(lastPerf).toLowerCase() : ""}</p>
                  <div className={SHARE_WRAP}><ShareMenu spec={barSpec("ppm-by-operator", "GB trains on time by operator", (lastPerf ? pL(lastPerf) + ". " : "") + "Lowest first", opRows.map((r) => ({ label: r.name + (r.open ? " (open access)" : ""), v: r.v, text: nf(1, 1).format(r.v) + "%" })), src(kPpm, "ORR public performance measure"), undefined, opRows.length > 1 ? opRows[0].name + " has the lowest share of trains on time, at " + nf(1, 1).format(opRows[0].v) + "%" : "", lastPerf ? pL(lastPerf) : undefined)} /></div>
                </div>
                <div className="mt-4 grid gap-x-10 gap-y-3 md:grid-cols-2 lg:grid-cols-3">
                  {opRows.map((r) => <HBar key={r.name} label={r.name + (r.open ? " (open access)" : "")} value={r.v} max={100} text={nf(1, 1).format(r.v) + "%"} />)}
                </div>
                <BrandStrip pad="p5" compact><div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0"><p className="max-w-full">{src(kPpm, "ORR public performance measure")}. Lowest first.</p></div></BrandStrip>
              </div>
            </Section>

            <Section title="Buses" intro="Local bus use and what it costs to run, in England.">
              <div className="grid gap-4 md:grid-cols-2">
                <ChartCard sid="bus-journeys" hl="Local bus journeys in England" title="Local bus journeys, England" series={[{ name: "England", pts: busPts("eng") }, { name: "London", pts: busPts("lon"), tone: "dark" }, { name: "England outside London", pts: busPts("out"), tone: "muted" }]} fmtTick={(v) => nf(1, 1).format(v) + "bn"} fmtTip={(v) => nf(2, 2).format(v) + "bn journeys"} source="DfT bus statistics (BUS01)" note="Passenger journeys on local buses, financial years ending March." zero />
                <ChartCard sid="bus-funding" hl="Bus fare receipts in England" title="Bus fare income and public support, England" series={[{ name: "Passenger fare receipts", pts: bsPts("fares") }, { name: "Gross public transport support", pts: bsPts("support"), tone: "dark" }]} fmtTick={(v) => "£" + nf(0, 1).format(v) + "bn"} fmtTip={(v) => "£" + nf(2, 2).format(v) + "bn"} source="DfT bus statistics (BUS05)" note="Operator income from fares and from public support, as published by DfT." zero />
              </div>
            </Section>

            <Section title="Flying" intro="Passengers using UK airports.">
              <div data-share-id="airports" className="flex flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm md:p-6" style={topBar("var(--c-ink)")}>
                <div className="-mt-2 -mr-2 mb-1 flex justify-end"><ShareMenu spec={barSpec("airports", "Passengers at UK airports", "12 months to " + (kAir ? kAir.period.replace("12 months to ", "") : "the latest month") + ", with the change on the previous 12 months", airports.map((a) => ({ label: title1(a.name), v: a.pax, text: mV(a.pax / 1e6) + (a.chg !== null ? " (" + (a.chg > 0 ? "+" : "") + nf(1, 1).format(a.chg) + "%)" : "") })), src(kAir, "CAA UK airport data"), undefined, (m) => m.label + " is the busiest UK airport, with " + m.text.replace(/ \(.*$/, "") + " passengers", kAir ? kAir.period : undefined)} /></div>
                <div className="grid gap-x-10 gap-y-3 md:grid-cols-2">
                  {airports.map((a) => <HBar key={a.name} label={title1(a.name)} value={a.pax} max={airports[0] ? airports[0].pax : 1} text={mV(a.pax / 1e6)} sub={a.chg !== null ? (a.chg > 0 ? "+" : "") + nf(1, 1).format(a.chg) + "%" : undefined} />)}
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">Passengers in the 12 months to {kAir ? kAir.period.replace("12 months to ", "") : "the latest month"}, with the change on the previous 12 months. <Cite href={kAir ? kAir.url : "https://www.caa.co.uk/data-and-analysis/uk-aviation-market/airports/uk-airport-data/"}>{src(kAir, "CAA UK airport data")}</Cite>.</p>
                <BrandStrip pad="p5" />
              </div>
            </Section>

            <Section title="Vehicles and the shift to electric" intro="How many vehicles are licensed in the UK, and how many are battery electric.">
              <div className="grid gap-4 md:grid-cols-3">
                <ChartCard sid="licensed-vehicles" hl="Licensed vehicles in the UK" title="Licensed vehicles, UK" big={kVeh && kVeh.value !== null ? nf(1, 1).format(kVeh.value / 1e6) + "m" : undefined} sub={kVeh ? kVeh.period : undefined} series={[{ name: "All vehicles", pts: fleetPts("total") }, { name: "Cars", pts: fleetPts("cars"), tone: "dark" }]} fmtTick={(v) => nf(0, 0).format(v) + "m"} fmtTip={(v) => nf(1, 1).format(v) + "m"} source={src(kVeh, "DfT vehicle licensing statistics")} url={url(kVeh)} note="Vehicles licensed at the end of each quarter." zero />
                <ChartCard sid="bev-trend" title="UK battery electric vehicles" big={kBev && kBev.value !== null ? nf(2, 2).format(kBev.value / 1e6) + "m" : undefined} sub={kBev ? kBev.period : undefined} series={[{ name: "Battery electric vehicles", pts: bevPts }]} fmtTick={(v) => nf(1, 1).format(v) + "m"} fmtTip={(v) => nf(2, 2).format(v) + "m"} source={src(kBev, "DfT vehicle licensing statistics")} url={url(kBev)} note="Licensed in the UK, all keepers." zero />
                <ChartCard sid="bev-share" title="Battery electric share of all UK vehicles" big={kEv && kEv.value !== null ? nf(1, 1).format(kEv.value) + "%" : undefined} sub={kEv ? kEv.period : undefined} series={[{ name: "Share of licensed vehicles", pts: sharePts }]} fmtTick={(v) => nf(0, 0).format(v) + "%"} fmtTip={(v) => nf(1, 1).format(v) + "%"} source={src(kEv, "DfT vehicle licensing statistics")} url={url(kEv)} note="Battery electric vehicles as a share of all licensed vehicles, UK." zero />
              </div>
              <Panel fit title="Plug-in and electric vehicles licensed, UK" sid="plug-in-vehicles" share={barSpec("plug-in-vehicles", "Plug-in and electric vehicles licensed, UK", kBev ? kBev.period : undefined, fuelMix.map((r) => ({ label: r.fu === "Other fuel types" ? "Other ultra low emission" : r.fu, v: r.v, text: fmt(r.v) })), src(kBev, "DfT vehicle licensing statistics (VEH0132)"), undefined, (m) => m.label + " is the largest group, at " + m.text, kBev ? kBev.period : undefined)} foot={<span>{src(kBev, "DfT vehicle licensing statistics (VEH0132)")}, {kBev ? kBev.period : ""}</span>}>
                {fuelMix.map((r) => <HBar key={r.fu} label={r.fu === "Other fuel types" ? "Other ultra low emission (including hydrogen and range-extended)" : r.fu} value={r.v} max={fuelMix[0] ? fuelMix[0].v : 1} text={fmt(r.v)} />)}
              </Panel>
            </Section>

            <Section title="What the government spends" intro="Public spending on transport by all levels of government, UK.">
              <div className="grid gap-4 md:grid-cols-3">
                <ChartCard sid="spending-trend" hl="UK public spending on transport, real terms" title="UK public spending on transport" big={kSpend && kSpend.value !== null ? bnV(kSpend.value) : undefined} sub={kSpend ? kSpend.period.replace("Financial year ", "") : undefined} series={[{ name: "Cash terms", pts: stPts("cash"), tone: "muted" }, { name: "Real terms", pts: stPts("real") }]} fmtTick={(v) => "£" + nf(0, 0).format(v) + "bn"} fmtTip={bnV} source={src(kSpend, "DfT Transport Statistics GB")} url={url(kSpend)} note="Real terms removes the effect of price rises, using the price basis DfT publishes." zero />
                <ChartCard sid="rail-spending" hl="UK public spending on railways" title="UK public spending on railways" big={spPts("Railways").length ? bnV(spPts("Railways")[spPts("Railways").length - 1].v) : undefined} sub={spLast ? fyLabel(spLast) : undefined} series={[{ name: "Railways", pts: spPts("Railways") }, { name: "All transport", pts: spPts("UK total"), tone: "muted" }]} fmtTick={(v) => "£" + nf(0, 0).format(v) + "bn"} fmtTip={bnV} source={src(kSpend, "DfT Transport Statistics GB")} url={url(kSpend)} note="Cash terms." zero />
                <Panel title={"Where it went, " + (spLast ? fyLabel(spLast) : "")} sid="spending-by-function" share={barSpec("spending-by-function", "UK public spending on transport: where it went, " + (spLast ? fyLabel(spLast) : ""), "Cash terms", spBreak.map((r) => ({ label: r.fn, v: r.v, text: bnV(r.v / 1000) })), src(kSpend, "DfT Transport Statistics GB (TSGB1303)"), undefined, (m) => m.label + " is the largest area of spending, at " + m.text, spLast ? fyLabel(spLast) : undefined)} foot={src(kSpend, "DfT Transport Statistics GB (TSGB1303)") + ", cash terms"}>
                  {spBreak.map((r) => <HBar key={r.fn} label={r.fn} value={r.v} max={spBreak[0] ? Math.max(...spBreak.map((x) => x.v)) : 1} text={bnV(r.v / 1000)} />)}
                </Panel>
              </div>
              <div className="flex flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm md:p-6">
                <p className="text-sm">HS2 and other big transport projects are tracked on our <a href="/major-capital-projects" className="font-semibold underline underline-offset-2">Major Government Projects</a> page.</p>
                <BrandStrip pad="p5" />
              </div>
            </Section>

            <div className="flex flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm md:p-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">What these terms mean</p>
                <Brand />
              </div>
              <ExpandInfo q="Why do some charts say GB and others UK or England?">
                Each figure covers the area its publisher counts. Road safety, traffic and rail figures cover Great Britain (England, Scotland and Wales), because Northern Ireland collects its own. Vehicle licensing and spending cover the whole UK. Bus figures shown here are for England only.
              </ExpandInfo>
              <ExpandInfo q="What is the public performance measure (PPM)?">
                The share of trains that reach their final destination within 5 minutes of the timetable (10 minutes for long-distance services). A train that is cancelled or later than that counts as a failure.
              </ExpandInfo>
              <ExpandInfo q="What does 'killed or seriously injured (adjusted)' mean?">
                Police forces have moved to a new system for recording injuries, which classes more injuries as serious. The Department for Transport adjusts the older figures so that years can be compared fairly.
              </ExpandInfo>
              <ExpandInfo q="What does 'should be considered for maintenance' mean?">
                Councils survey their roads with specialist vehicles. Stretches in the worst condition band are flagged as roads where repairs should be considered. It is the nearest official measure of road condition; there is no national pothole count.
              </ExpandInfo>
              <ExpandInfo q="What is the difference between cash terms and real terms?">
                Cash terms are the pounds actually spent each year. Real terms adjust for inflation, so spending in different years can be compared in today's prices.
              </ExpandInfo>
              <p className="pt-3 text-sm text-muted-foreground">
                See transport alongside other spending on the <a href="/spending-page" className={LINK}>Spending page</a>, what your council spends on roads in the <a href="/councils" className={LINK}>Council Directory</a>, and HS2 in <a href="/major-capital-projects" className={LINK}>Major Government Projects</a>.
              </p>
              <BrandStrip pad="p5" />
            </div>

            <p className="max-w-4xl text-xs leading-relaxed text-muted-foreground">{footnote}</p>
          </>
        )}
      </div>
    </div>
  );
}
