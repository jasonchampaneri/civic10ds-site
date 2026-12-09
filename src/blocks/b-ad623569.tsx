import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";

const NHS_URL = "https://www.england.nhs.uk/statistics/statistical-work-areas/";
const LINK = "font-medium text-foreground underline underline-offset-2";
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
function ExpandInfo({ q: question, children, plain }: { q: string; children: React.ReactNode; plain?: boolean }) {
  if (plain) return <NoteItem q={question}>{children}</NoteItem>;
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
function Src() {
  return (
    <p className="mt-3 text-xs text-muted-foreground">
      Source: <a href={NHS_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">NHS England statistics</a>. England only.
    </p>
  );
}

const ds = datasource.define({
  kpis: "kpis",
  trend: "trend",
  amb: "amb",
  beds: "beds",
  discharge: "discharge",
  reasons: "reasons",
});

const kpiSelect = q.select({
  metric: "Metric",
  group: "Group",
  value: "Value",
  unit: "Unit",
  prev: "Previous",
  change: "Change",
  changeUnit: "Change Unit",
  period: "Period",
  prevPeriod: "Previous Period",
  standard: "Standard",
  standardText: "Standard Text",
  source: "Source",
  note: "Note",
  sort: "Sort",
});
const trendSelect = q.select({
  label: "Month Label",
  key: "Sort Key",
  list: "Waiting List",
  pct18: "Within 18 Weeks (%)",
  over52: "Over 52 Weeks",
  ae4: "A&E 4 Hour (%)",
  ae12: "A&E 12 Hour (%)",
  fds: "Cancer 28-Day Diagnosis (%)",
  d31: "Cancer 31-Day Treatment (%)",
  d62: "Cancer 62-Day (%)",
  diag: "Diagnostics Over 6 Weeks (%)",
});
const ambSelect = q.select({
  service: "Service",
  month: "Month",
  c1: "Category 1 Mean (min)",
  c1p: "Category 1 90th (min)",
  c2: "Category 2 Mean (min)",
  c2p: "Category 2 90th (min)",
  c3: "Category 3 Mean (min)",
  c3p: "Category 3 90th (min)",
  c4: "Category 4 Mean (min)",
  c4p: "Category 4 90th (min)",
  incidents: "Incidents",
  type: "Type",
});
const bedSelect = q.select({
  quarter: "Quarter",
  key: "Sort Key",
  area: "Area",
  ga: "General and Acute Occupancy (%)",
  gaAvail: "General and Acute Available",
  gaOcc: "General and Acute Occupied",
});
const disSelect = q.select({
  label: "Month Label",
  key: "Sort Key",
  still: "Still in Hospital (avg per day)",
});
const reasonSelect = q.select({
  reason: "Reason",
  patients: "Patients",
  share: "Share (%)",
  week: "Week Commencing",
  sort: "Sort",
});

const nf = (min: number, max: number) =>
  new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}

// Load every page of a query (the data source returns at most 100 rows a page)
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

type Fmt = (v: number) => string;
const fmtCount: Fmt = (v) => nf(0, 0).format(v);
const fmtPct: Fmt = (v) => nf(1, 1).format(v) + "%";
const fmtMin: Fmt = (v) => nf(1, 1).format(v) + " min";

// For each headline measure: is a higher figure better? (null = no judgement made)
function polarity(name: string): "up" | "down" | null {
  const n = name.toLowerCase();
  if (/bed occupancy/.test(n)) return null;
  if (/waiting list|waiting over|waits over|over 6 weeks|ambulance|still in hospital/.test(n)) return "down";
  if (/within|seen within|started within|diagnosed/.test(n)) return "up";
  return null;
}

function showValue(unit: string, v: number): string {
  if (unit === "%") return fmtPct(v);
  if (unit === "minutes") return nf(1, 1).format(v) + " min";
  return fmtCount(v);
}
function unitSuffix(unit: string): string {
  if (unit === "patients") return "patients";
  if (unit === "patients per day") return "patients per day";
  return "";
}
function showChange(unit: string, c: number): string {
  const sign = c > 0 ? "+" : c < 0 ? "−" : "";
  const a = Math.abs(c);
  if (unit === "%") return `${sign}${nf(1, 1).format(a)} pts`;
  if (unit === "minutes") return `${sign}${nf(1, 1).format(a)} min`;
  return `${sign}${fmtCount(a)}`;
}

type SeriesDef = { id: string; label: string; field: string; fmt: Fmt; kpi: string; group: string; zero?: boolean; blurb: string };
const SERIES: SeriesDef[] = [
  { id: "list", label: "Waiting list", field: "list", fmt: fmtCount, kpi: "Waiting list", group: "Hospital waiting", zero: true, blurb: "People waiting to start consultant-led treatment in England." },
  { id: "pct18", label: "Treated within 18 weeks", field: "pct18", fmt: fmtPct, kpi: "Treated within 18 weeks", group: "Hospital waiting", blurb: "Share of those waiting who have waited 18 weeks or less." },
  { id: "over52", label: "Waiting over 52 weeks", field: "over52", fmt: fmtCount, kpi: "Waiting over 52 weeks", group: "Hospital waiting", zero: true, blurb: "People who have waited more than a year." },
  { id: "diag", label: "Diagnostic tests waiting over 6 weeks", field: "diag", fmt: fmtPct, kpi: "Diagnostic tests waiting over 6 weeks", group: "Hospital waiting", zero: true, blurb: "Share of patients waiting for key diagnostic tests for more than six weeks." },
  { id: "ae4", label: "A&E seen within 4 hours", field: "ae4", fmt: fmtPct, kpi: "A&E seen within 4 hours", group: "Emergency care", blurb: "Share of A&E attendances dealt with inside four hours." },
  { id: "ae12", label: "A&E waits over 12 hours", field: "ae12", fmt: fmtPct, kpi: "A&E waits over 12 hours", group: "Emergency care", zero: true, blurb: "Share of A&E patients who spent over 12 hours there from arrival." },
  { id: "fds", label: "Cancer diagnosed or ruled out in 28 days", field: "fds", fmt: fmtPct, kpi: "Cancer diagnosed or ruled out within 28 days", group: "Cancer", blurb: "Share of urgent referrals told within 28 days whether they have cancer." },
  { id: "d31", label: "Cancer treatment within 31 days", field: "d31", fmt: fmtPct, kpi: "Cancer treatment started within 31 days", group: "Cancer", blurb: "Share starting treatment within a month of the decision to treat." },
  { id: "d62", label: "Cancer treatment within 62 days", field: "d62", fmt: fmtPct, kpi: "Cancer treatment started within 62 days", group: "Cancer", blurb: "Share starting first treatment within 62 days of an urgent referral." },
];
const GROUPS = ["Hospital waiting", "Emergency care", "Cancer", "Capacity"];
const GCOL: Record<string, string> = { "Hospital waiting": "var(--c-ink)", "Emergency care": "var(--c-ink)", Cancer: "var(--c-ink)", Capacity: "var(--c-ink)" };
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
function NoteItem({ q: question, children }: { q: string; children: React.ReactNode }) {
  return (
    <li>
      <b>{question}</b> {children}
    </li>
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
const SHARE_TOPIC = "NHS";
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

function LineChart({ points, fmt, standard, zero, compact, color = "var(--c-ink)" }: { points: { label: string; v: number }[]; fmt: Fmt; standard: number | null; zero?: boolean; compact?: boolean; color?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = compact ? 480 : 800, H = compact ? 300 : 280, L = 56, R = 14, T = 16, B = 30;
  const vals = points.map((p) => p.v);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (standard !== null && standard > 0) { lo = Math.min(lo, standard); hi = Math.max(hi, standard); }
  if (zero) lo = 0;
  const pad = (hi - lo) * 0.08 || 1;
  if (!zero) lo = Math.max(0, lo - pad);
  hi = hi + pad;
  const x = (i: number) => L + (points.length === 1 ? 0 : (i / (points.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const ticks = [0, 1, 2, 3, 4].map((i) => lo + ((hi - lo) * i) / 4);
  const xTicks: number[] = [];
  const step = Math.max(1, Math.round(points.length / 6));
  for (let i = points.length - 1; i >= 0; i -= step) xTicks.unshift(i);
  const onMove = (e: React.MouseEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - L) / (W - L - R)) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  };
  const h = hover !== null ? points[hover] : null;
  return (
    <div className="relative">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="stroke-border" strokeWidth={1} />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" className="fill-muted-foreground" fontSize={11}>
              {fmt(t)}
            </text>
          </g>
        ))}
        {xTicks.map((i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} className="fill-muted-foreground" fontSize={11}>
            {points[i].label}
          </text>
        ))}
        {standard !== null && standard > 0 && (
          <g>
            <line x1={L} x2={W - R} y1={y(standard)} y2={y(standard)} className="stroke-foreground/50" strokeWidth={1.5} strokeDasharray="5 4" />
            <text x={W - R} y={y(standard) - 5} textAnchor="end" className="fill-foreground/70" fontSize={11} fontWeight={600}>
              Standard {fmt(standard)}
            </text>
          </g>
        )}
        <path d={path} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(points.length - 1)} cy={y(points[points.length - 1].v)} r={4} fill={color} />
        {hover !== null && h && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="stroke-foreground/30" />
            <circle cx={x(hover)} cy={y(h.v)} r={5} fill={color} className="stroke-background" strokeWidth={2} />
          </g>
        )}
      </svg>
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-1 rounded-lg border bg-popover px-3 py-1.5 text-xs shadow-md"
          style={{ left: `${Math.min(78, Math.max(2, (x(hover) / W) * 100 - 6))}%` }}
        >
          <span className="text-muted-foreground">{h.label}</span> <span className="ml-1 font-semibold tabular-nums">{fmt(h.v)}</span>
        </div>
      )}
    </div>
  );
}

function BarRows({ rows, fmt, marker, markerLabel, highlight, max, color = "var(--c-ink)" }: { rows: { name: string; v: number }[]; fmt: Fmt; marker?: number | null; markerLabel?: string; highlight?: string; max?: number; color?: string }) {
  const m = max ?? Math.max(...rows.map((r) => r.v), marker ?? 0, 1);
  return (
    <div>
      <ol className="space-y-2">
        {rows.map((r) => (
          <li key={r.name} className="grid grid-cols-[9rem_1fr_5rem] items-center gap-3 text-sm sm:grid-cols-[12rem_1fr_5.5rem]">
            <span className={"truncate " + (r.name === highlight ? "font-bold" : "font-medium")} title={r.name}>
              {r.name}
            </span>
            <div className="relative h-3 rounded-full bg-muted/60">
              <div className="h-full rounded-full" style={{ width: Math.max(1.5, (r.v / m) * 100) + "%", backgroundColor: color, opacity: r.name === highlight ? 1 : 0.45 }} />
              {marker ? <div className="absolute inset-y-[-3px] w-0.5 bg-foreground/60" style={{ left: Math.min(100, (marker / m) * 100) + "%" }} /> : null}
            </div>
            <span className="text-right font-semibold tabular-nums">{fmt(r.v)}</span>
          </li>
        ))}
      </ol>
      {marker ? <p className="mt-3 text-xs text-muted-foreground">The vertical line marks {markerLabel}.</p> : null}
    </div>
  );
}

// Accessibility: every dropdown has a name for screen readers (19 Nov 2026)
function LabelledSelect(props: any) {
  const label = props["aria-label"] || "Choose what the chart shows";
  return <select {...props} aria-label={label} />;
}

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
        className="flex w-full items-center justify-between gap-4 rounded-[22px] border bg-card px-5 py-4 text-left shadow-sm transition-colors hover:bg-muted/40 md:px-6">
        <span>
          <span className="block text-base font-bold">{title}</span>
          {sub ? <span className="block text-sm text-muted-foreground">{sub}</span> : null}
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

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Section title", initialValue: "NHS performance" });
  const subtitle = useTextSetting({
    name: "subtitle",
    label: "Section subtitle",
    initialValue: "How the NHS in England is performing against its own published standards, straight from NHS England's monthly statistics.",
  });
  const footnote = useTextSetting({
    name: "footnote",
    label: "Footnote",
    initialValue:
      "Sources: NHS England statistical work areas: Referral to Treatment waiting times, A&E and diagnostics (acute provider time series), Cancer Waiting Times, Ambulance Quality Indicators, Bed Availability and Occupancy (KH03) and the acute discharge situation report. All figures are for England. The waiting list includes NHS England's estimates for trusts that did not submit data. A&E and ambulance figures for the latest month, and cancer figures, are provisional and can be revised. Standards are those published by NHS England; where none is shown, no standard has been set for that measure. This page is updated automatically when NHS England publishes (usually the second Thursday of each month).",
  });

  const kQ = useAll(useRecords({ from: ds.kpis, select: kpiSelect, count: 100 }));
  const tQ = useAll(useRecords({ from: ds.trend, select: trendSelect, count: 100 }));
  const aQ = useAll(useRecords({ from: ds.amb, select: ambSelect, count: 100 }));
  const bQ = useAll(useRecords({ from: ds.beds, select: bedSelect, count: 100 }));
  const dQ = useAll(useRecords({ from: ds.discharge, select: disSelect, count: 100 }));
  const rQ = useAll(useRecords({ from: ds.reasons, select: reasonSelect, count: 100 }));

  const [tab, setTab] = useState<string>("All");
  const [serId, setSerId] = useState<string>("pct18");
  const [range, setRange] = useState<string>("24");
  const [cat, setCat] = useState<string>("c2");

  const loading = ![kQ, tQ, aQ, bQ, dQ, rQ].every((x) => x.ready || x.failed);
  const failed = kQ.failed || tQ.failed;

  const kpis = useMemo(() => {
    return kQ.rows
      .map((f) => ({
        metric: String(f.metric ?? "").trim(),
        group: String(f.group ?? "").trim(),
        value: toNum(f.value),
        unit: String(f.unit ?? "").trim(),
        prev: toNum(f.prev),
        change: toNum(f.change),
        period: String(f.period ?? "").trim(),
        prevPeriod: String(f.prevPeriod ?? "").trim(),
        standard: toNum(f.standard),
        standardText: String(f.standardText ?? "").trim(),
        source: String(f.source ?? "").trim(),
        note: String(f.note ?? "").trim(),
        sort: toNum(f.sort) ?? 0,
      }))
      .filter((k) => k.metric && k.value !== null)
      .sort((a, b) => a.sort - b.sort);
  }, [kQ.rows]);
  const kpiBy = (name: string) => kpis.find((k) => k.metric === name);

  const trend = useMemo(
    () =>
      tQ.rows
        .map((f) => ({ label: String(f.label ?? "").trim(), key: toNum(f.key) ?? 0, f }))
        .filter((r) => r.key > 0)
        .sort((a, b) => a.key - b.key),
    [tQ.rows]
  );

  const ser = SERIES.find((s) => s.id === serId) ?? SERIES[0];
  const serKpi = kpiBy(ser.kpi);
  const points = useMemo(() => {
    let rows = trend
      .map((r) => ({ label: r.label, v: toNum(r.f[ser.field]), key: r.key }))
      .filter((r): r is { label: string; v: number; key: number } => r.v !== null);
    if (range !== "all") rows = rows.slice(-Number(range));
    return rows;
  }, [trend, ser.field, range]);

  const amb = useMemo(
    () =>
      aQ.rows
        .map((f) => ({
          service: String(f.service ?? "").trim(),
          month: String(f.month ?? "").trim(),
          type: String(f.type ?? "").trim(),
          c1: toNum(f.c1), c1p: toNum(f.c1p), c2: toNum(f.c2), c2p: toNum(f.c2p), c3: toNum(f.c3), c3p: toNum(f.c3p), c4: toNum(f.c4), c4p: toNum(f.c4p),
        }))
        .filter((r) => r.service),
    [aQ.rows]
  );
  const CATS: { id: string; label: string; what: string; std: number | null }[] = [
    { id: "c1", label: "Category 1", what: "life-threatening calls", std: kpiBy("Ambulance response, life-threatening calls (Category 1)")?.standard ?? null },
    { id: "c2", label: "Category 2", what: "emergencies such as heart attacks and strokes", std: kpiBy("Ambulance response, heart attacks and strokes (Category 2)")?.standard ?? null },
    { id: "c3", label: "Category 3", what: "urgent calls", std: null },
    { id: "c4", label: "Category 4", what: "less urgent calls", std: null },
  ];
  const catDef = CATS.find((c) => c.id === cat) ?? CATS[1];
  const catField = cat === "c3" || cat === "c4" ? cat + "p" : cat;
  const ambRows = amb
    .filter((r) => r.type === "Service" || r.service === "England")
    .map((r) => ({ name: r.service, v: (r as any)[catField] as number | null }))
    .filter((r): r is { name: string; v: number } => r.v !== null)
    .sort((a, b) => (a.name === "England" ? -1 : b.name === "England" ? 1 : a.v - b.v));
  const ambMonth = amb[0]?.month ?? "";

  const bedLatest = useMemo(() => {
    const rows = bQ.rows
      .map((f) => ({ key: toNum(f.key) ?? 0, quarter: String(f.quarter ?? "").trim(), area: String(f.area ?? "").trim(), ga: toNum(f.ga) }))
      .filter((r) => r.key > 0 && r.area && r.ga !== null);
    const maxKey = Math.max(...rows.map((r) => r.key), 0);
    return rows.filter((r) => r.key === maxKey);
  }, [bQ.rows]);
  const bedRows = bedLatest
    .map((r) => ({ name: r.area, v: r.ga as number }))
    .sort((a, b) => (a.name === "England" ? -1 : b.name === "England" ? 1 : b.v - a.v));
  const bedQuarter = bedLatest[0]?.quarter ?? "";

  const disPoints = useMemo(
    () =>
      dQ.rows
        .map((f) => ({ label: String(f.label ?? "").trim(), key: toNum(f.key) ?? 0, v: toNum(f.still) }))
        .filter((r): r is { label: string; key: number; v: number } => r.v !== null && r.key > 0)
        .sort((a, b) => a.key - b.key)
        .slice(-36),
    [dQ.rows]
  );
  const reasons = useMemo(
    () =>
      rQ.rows
        .map((f) => ({ reason: String(f.reason ?? "").trim(), patients: toNum(f.patients), share: toNum(f.share), week: String(f.week ?? "").trim(), sort: toNum(f.sort) ?? 99 }))
        .filter((r) => r.reason && r.patients !== null)
        .sort((a, b) => a.sort - b.sort),
    [rQ.rows]
  );
  const reasonWeek = reasons[0]?.week ?? "";

  const shownGroups = tab === "All" ? GROUPS : [tab];

  // ---------- what each card's share image shows ----------
  const NHS_SRC = "Source: NHS England statistics · England only";
  const fit = (h: string) => (h.length <= 90 ? h : undefined);
  const absChange = (unit: string, c: number) => showChange(unit, Math.abs(c)).replace(/^\+/, "");
  const specKpi = (k: (typeof kpis)[number], verdict: string) => (): ShareSpec => {
    const hasChange = k.change !== null && k.prev !== null && k.change !== 0;
    const suf = unitSuffix(k.unit);
    const val = showValue(k.unit, k.value as number);
    const note = [suf ? suf.charAt(0).toUpperCase() + suf.slice(1) + "." : "", verdict ? verdict + "." : "", k.standardText].filter(Boolean).join(" ");
    const c = (k.change as number) || 0;
    const withChange = `${k.metric}: ${val}${suf ? " " + suf : ""}, ${c > 0 ? "up" : "down"} ${absChange(k.unit, c)} since ${k.prevPeriod}`;
    const plain = `${k.metric}: ${val}${suf ? " " + suf : ""} in ${k.period}`;
    const sd = SERIES.find((s) => s.kpi === k.metric);
    const hist = sd
      ? trend
          .map((r) => ({ label: r.label, v: toNum(r.f[sd.field]) }))
          .filter((r): r is { label: string; v: number } => r.v !== null)
          .slice(-24)
      : [];
    return {
      id: kebab(k.metric),
      title: `NHS England: ${k.metric}`,
      headline: hasChange && k.prevPeriod ? fit(withChange) || fit(plain) : k.period ? fit(plain) : undefined,
      topic: "NHS performance",
      date: k.period || undefined,
      figure: val,
      figureNote: note || undefined,
      change: hasChange ? `${c > 0 ? "▲" : "▼"} ${absChange(k.unit, c)} since ${k.prevPeriod}` : undefined,
      spark: hist.length > 2 ? hist.map((p, i) => ({ x: i, y: p.v })) : undefined,
      sparkLabel: hist.length > 2 ? `${hist[0].label} to ${hist[hist.length - 1].label}` : undefined,
      sparkFmt: sd ? sd.fmt : undefined,
      foot: NHS_SRC,
    };
  };
  const specTrend = (): ShareSpec => {
    const std = serKpi && serKpi.standard !== null && serKpi.standard > 0 ? serKpi.standard : null;
    const first = points[0];
    const last = points[points.length - 1];
    const lines: ShareLine[] = [];
    if (std !== null) lines.push({ pts: [{ x: 0, y: std }, { x: points.length - 1, y: std }], color: "var(--c-comp)", dashed: true, label: `Standard ${ser.fmt(std)}` });
    lines.push({ pts: points.map((p, i) => ({ x: i, y: p.v })), color: GREEN, label: last ? `${last.label}: ${ser.fmt(last.v)}` : "" });
    return {
      id: "nhs-trends",
      title: `NHS England: ${ser.label}`,
      headline: first && last && first !== last ? fit(`${ser.label}: ${ser.fmt(last.v)} in ${last.label}, from ${ser.fmt(first.v)} in ${first.label}`) || fit(`${ser.label}: ${ser.fmt(last.v)} in ${last.label}`) : undefined,
      topic: "NHS performance",
      date: first && last ? `${first.label} to ${last.label}` : undefined,
      subtitle: ser.blurb,
      lines,
      xLabels: points.map((p) => p.label),
      yFmt: ser.fmt,
      yAuto: !(ser.zero && ser.fmt === fmtCount),
      foot: NHS_SRC,
    };
  };
  const ambEng = ambRows.find((r) => r.name === "England");
  const specAmb = (): ShareSpec => ({
    id: "ambulance-response",
    title: `NHS ambulance response times: ${catDef.label}`,
    headline: ambEng ? `${catDef.label} response, England: ${fmtMin(ambEng.v)}` : undefined,
    topic: "NHS ambulance services",
    date: ambMonth || undefined,
    subtitle: `${cat === "c1" || cat === "c2" ? "Average response" : "9 in 10 reached within"}${catDef.std ? `; standard ${catDef.std} min` : ""}. Shorter is better.`,
    bars: ambRows.map((r) => ({ label: r.name, value: r.v, text: fmtMin(r.v), hi: r.name === "England" })),
    foot: "Source: NHS England · Ambulance Quality Indicators",
  });
  const bedEng = bedRows.find((r) => r.name === "England");
  const specBeds = (): ShareSpec => ({
    id: "bed-occupancy",
    title: "NHS Hospital Bed Occupancy by Region",
    headline: bedEng ? fit(`${fmtPct(bedEng.v)} of general and acute beds in England were occupied`) : undefined,
    topic: "NHS hospital capacity",
    date: bedQuarter || undefined,
    subtitle: "Share of general and acute beds occupied overnight",
    bars: bedRows.map((r) => ({ label: r.name, value: r.v, text: fmtPct(r.v), hi: r.name === "England" })),
    foot: "Source: NHS England · Bed Availability and Occupancy (KH03)",
  });
  const specDischarge = (): ShareSpec => {
    const first = disPoints[0];
    const last = disPoints[disPoints.length - 1];
    return {
      id: "delayed-discharges",
      title: "NHS Patients Still in Hospital After Being Fit to Leave",
      headline: last ? fit(`An average of ${fmtCount(last.v)} patients a day were in hospital when fit to leave`) : undefined,
      topic: "NHS delayed discharges",
      date: first && last ? `${first.label} to ${last.label}` : undefined,
      subtitle: "Average number each day who no longer met the criteria to reside, by month",
      lines: [{ pts: disPoints.map((p, i) => ({ x: i, y: p.v })), color: GREEN, label: last ? `${last.label}: ${fmtCount(last.v)}` : "" }],
      xLabels: disPoints.map((p) => p.label),
      yFmt: fmtCount,
      foot: "Source: NHS England · acute discharge situation report",
    };
  };
  const topReason = reasons[0] ? reasons.slice(0, 10).reduce((a, r) => ((r.patients as number) > (a.patients as number) ? r : a), reasons[0]) : null;
  const specReasons = (): ShareSpec => ({
    id: "discharge-reasons",
    title: "Why NHS Patients Can't Leave Hospital",
    headline: topReason ? fit(`Most common reason: ${topReason.reason.charAt(0).toLowerCase() + topReason.reason.slice(1)} (${fmtCount(topReason.patients as number)} patients)`) : undefined,
    topic: "NHS delayed discharges",
    date: reasonWeek ? `Week of ${reasonWeek}` : undefined,
    subtitle: "Reasons recorded for patients who no longer needed hospital care",
    bars: reasons.slice(0, 10).map((r) => ({ label: r.reason, value: r.patients as number, text: fmtCount(r.patients as number) + (r.share !== null ? ` (${nf(0, 0).format(r.share)}%)` : "") })),
    labelW: 600,
    foot: "Source: NHS England · acute discharge situation report",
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
          <Eyebrow>NHS and social care</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
        </div>

        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-40 rounded-2xl" />
            ))}
          </div>
        )}
        {failed && <p className="rounded-xl border p-6 text-center text-muted-foreground">The latest figures couldn't be loaded. Please refresh the page.</p>}

        {!loading && !failed && kpis.length > 0 && (
          <>
            <div className="flex flex-wrap gap-2">
              {["All", ...GROUPS].map((g) => (
                <button
                  key={g}
                  onClick={() => setTab(g)}
                  className={"rounded-full border px-3.5 py-1.5 text-sm font-medium transition " + (tab === g ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card text-muted-foreground hover:text-foreground")}
                >
                  {g === "Capacity" ? "Hospital capacity" : g}
                </button>
              ))}
            </div>

            {shownGroups.map((g) => {
              const items = kpis.filter((k) => k.group === g);
              if (!items.length) return null;
              return (
                <div key={g}>
                  <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold tracking-tight"><span className="inline-block h-5 w-1.5 rounded-full" style={{ backgroundColor: GCOL[g] }} />{g === "Capacity" ? "Hospital capacity" : g}</h3>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {items.map((k) => {
                      const pol = polarity(k.metric);
                      const hasChange = k.change !== null && k.prev !== null && k.change !== 0;
                      const good = hasChange && pol ? (pol === "up" ? (k.change as number) > 0 : (k.change as number) < 0) : null;
                      const tone = good === null ? "text-muted-foreground" : good ? "text-muted-foreground" : "text-muted-foreground";
                      const std = k.standard;
                      const lowerBetter = pol === "down";
                      let verdict = "";
                      if (std !== null && std > 0 && pol) {
                        const diff = Math.abs((k.value as number) - std);
                        const met = lowerBetter ? (k.value as number) <= std : (k.value as number) >= std;
                        const d = k.unit === "%" ? `${nf(1, 1).format(diff)} pts` : k.unit === "minutes" ? `${nf(1, 1).format(diff)} min` : fmtCount(diff);
                        verdict = met ? `Meets the standard (${d} ${lowerBetter ? "inside" : "above"})` : `${d} ${lowerBetter ? "over" : "short of"} the standard`;
                      }
                      const metOk = verdict.startsWith("Meets");
                      const pctBar = k.unit === "%" && std !== null && std > 0 && pol === "up";
                      return (
                        <div key={k.metric} data-share-id={kebab(k.metric)} className={"flex flex-col rounded-[22px] border bg-card p-4 shadow-sm md:p-5" + (k.metric === "Waiting list" ? " c10-lead" : "")} style={topBar(GCOL[g])}>
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 text-sm font-semibold leading-snug">{k.metric}</p>
                            <div className="-mr-2 -mt-2">
                              <ShareMenu spec={specKpi(k, verdict)} />
                            </div>
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{k.period}</p>
                          <div className="mt-3 flex items-baseline gap-2">
                            <span className="text-3xl font-bold tabular-nums tracking-tight">{showValue(k.unit, k.value as number)}</span>
                            {unitSuffix(k.unit) ? <span className="text-sm text-muted-foreground">{unitSuffix(k.unit)}</span> : null}
                          </div>
                          {hasChange ? (
                            <p className={"mt-1 text-sm font-medium tabular-nums " + tone}>
                              {(k.change as number) > 0 ? "▲" : "▼"} {showChange(k.unit, k.change as number)}
                              <span className="ml-1.5 font-normal text-muted-foreground">since {k.prevPeriod}</span>
                            </p>
                          ) : (
                            <p className="mt-1 text-sm text-muted-foreground">{k.prev === null ? "Previous month not yet recorded" : "No change since " + k.prevPeriod}</p>
                          )}
                          {pctBar ? (
                            <div className="mt-3">
                              <div className="relative h-2 rounded-full bg-muted/60">
                                <div className={"h-full rounded-full " + (metOk ? "bg-primary" : "bg-[var(--c-warn)]")} style={{ width: Math.min(100, k.value as number) + "%" }} />
                                <div className="absolute inset-y-[-3px] w-0.5 bg-foreground/60" style={{ left: Math.min(100, std as number) + "%" }} />
                              </div>
                            </div>
                          ) : null}
                          {verdict ? <p className={"mt-2 text-xs font-medium " + (metOk ? "text-[var(--c-ink)]" : "text-[var(--c-warn)]")}>{verdict}</p> : null}
                          {k.standardText ? <p className="mt-0.5 text-xs text-muted-foreground">{k.standardText}</p> : null}
                          <p className="mt-auto pt-3 text-xs leading-snug text-muted-foreground">{k.note}</p>
                          <BrandStrip pad="p4" compact dark={k.metric === "Waiting list"}>
                            <a href={NHS_URL} target="_blank" rel="noopener noreferrer">NHS England{k.period ? " · " + k.period : ""}</a>
                          </BrandStrip>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {points.length > 1 && (
              <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar(GCOL[ser.group])}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardHead title="NHS England trends" id="nhs-trends" share={specTrend} />
                    <h3 className="text-lg font-semibold tracking-tight">NHS Performance Over Time</h3>
                    <p className="text-sm text-muted-foreground">
                      {ser.label}. {ser.blurb}
                    </p>
                  </div>
                  <div className="flex w-full min-w-0 flex-wrap gap-2 sm:w-auto">
                    <LabelledSelect value={serId} onChange={(e) => setSerId(e.target.value)} className="w-full min-w-0 max-w-full rounded-lg border bg-background px-3 py-2 text-sm font-medium sm:w-auto">
                      {["Hospital waiting", "Emergency care", "Cancer"].map((g) => (
                        <optgroup key={g} label={g}>
                          {SERIES.filter((s) => s.group === g).map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </LabelledSelect>
                    <LabelledSelect value={range} onChange={(e) => setRange(e.target.value)} className="rounded-lg border bg-background px-3 py-2 text-sm font-medium">
                      <option value="24">Last 2 years</option>
                      <option value="60">Last 5 years</option>
                      <option value="all">Since 2019</option>
                    </LabelledSelect>
                  </div>
                </div>
                <div className="mt-4">
                  <LineChart color={GCOL[ser.group]} points={points} fmt={ser.fmt} standard={serKpi && serKpi.standard !== null && serKpi.standard > 0 ? serKpi.standard : null} zero={ser.zero && ser.fmt === fmtCount} />
                </div>
                <Src />
                <BrandStrip pad="p5"><a href={NHS_URL} target="_blank" rel="noopener noreferrer">NHS England statistics</a></BrandStrip>
              </div>
            )}

            <Fold title="More detail" sub="Ambulance times by service, bed occupancy by region, and patients who can't leave hospital" ids={["ambulance-response", "bed-occupancy", "delayed-discharges", "discharge-reasons"]}>
            {ambRows.length > 0 && (
              <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar("var(--c-ink)")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardHead title="Ambulance services" id="ambulance-response" share={specAmb} />
                    <h3 className="text-lg font-semibold tracking-tight">NHS Ambulance Response Times by Service</h3>
                    <p className="text-sm text-muted-foreground">
                      {ambMonth}. {catDef.label}: {catDef.what}, {cat === "c1" || cat === "c2" ? "average response time" : "response time within which 9 in 10 are reached"}. Shorter is better.
                    </p>
                  </div>
                  <LabelledSelect value={cat} onChange={(e) => setCat(e.target.value)} className="rounded-lg border bg-background px-3 py-2 text-sm font-medium">
                    {CATS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </LabelledSelect>
                </div>
                <div className="mt-5">
                  <BarRows color="var(--c-ink)" rows={ambRows} fmt={fmtMin} highlight="England" marker={catDef.std} markerLabel={catDef.std ? `the NHS standard of ${catDef.std} minutes` : ""} />
                </div>
                <Src />
                <BrandStrip pad="p5"><a href={NHS_URL} target="_blank" rel="noopener noreferrer">NHS England statistics</a></BrandStrip>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-2">
              {bedRows.length > 0 && (
                <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar("var(--c-ink)")}>
                  <CardHead title="Hospital beds" id="bed-occupancy" share={specBeds} />
                  <h3 className="text-lg font-semibold tracking-tight">NHS Hospital Bed Occupancy by Region</h3>
                  <p className="mb-5 text-sm text-muted-foreground">Share of general and acute beds occupied overnight, {bedQuarter}.</p>
                  <BarRows color="var(--c-ink)" rows={bedRows} fmt={fmtPct} highlight="England" max={100} />
                  <Src />
                  <BrandStrip pad="p5"><a href={NHS_URL} target="_blank" rel="noopener noreferrer">NHS England statistics</a></BrandStrip>
                </div>
              )}
              {disPoints.length > 1 && (
                <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar("var(--c-ink)")}>
                  <CardHead title="Delayed discharges" id="delayed-discharges" share={specDischarge} />
                  <h3 className="text-lg font-semibold tracking-tight">NHS Patients Still in Hospital After Being Fit to Leave</h3>
                  <p className="mb-3 text-sm text-muted-foreground">Average number each day who no longer met the criteria to reside, by month.</p>
                  <LineChart color="var(--c-ink)" points={disPoints} fmt={fmtCount} standard={null} zero compact />
                  <Src />
                  <BrandStrip pad="p5"><a href={NHS_URL} target="_blank" rel="noopener noreferrer">NHS England statistics</a></BrandStrip>
                </div>
              )}
            </div>

            {reasons.length > 0 && (
              <div className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={topBar("var(--c-ink)")}>
                <CardHead title="Delayed discharges" id="discharge-reasons" share={specReasons} />
                <h3 className="text-lg font-semibold tracking-tight">Why NHS Patients Can't Leave Hospital</h3>
                <p className="mb-5 text-sm text-muted-foreground">
                  Reasons recorded for patients who no longer needed hospital care, week commencing {reasonWeek}. Many are waiting for social care.
                </p>
                <ol className="space-y-3">
                  {reasons.slice(0, 10).map((r) => (
                    <li key={r.reason} className="grid grid-cols-[1fr_4.5rem] items-center gap-3 text-sm sm:grid-cols-[22rem_1fr_4.5rem]">
                      <span className="leading-snug sm:line-clamp-2" title={r.reason}>
                        {r.reason}
                      </span>
                      <div className="hidden h-3 rounded-full bg-muted/60 sm:block">
                        <div className="h-full rounded-full" style={{ width: Math.max(1.5, ((r.share ?? 0) / (reasons[0].share || 1)) * 100) + "%", backgroundColor: "var(--c-ink)" }} />
                      </div>
                      <span className="text-right font-semibold tabular-nums">
                        {fmtCount(r.patients as number)}
                        <span className="ml-1 text-xs font-normal text-muted-foreground">{r.share !== null ? nf(0, 0).format(r.share) + "%" : ""}</span>
                      </span>
                    </li>
                  ))}
                </ol>
                <Src />
                <BrandStrip pad="p5"><a href={NHS_URL} target="_blank" rel="noopener noreferrer">NHS England statistics</a></BrandStrip>
              </div>
            )}
            </Fold>

            <section className="rounded-[22px] p-5 md:p-6" style={{ background: CREAM }}>
              <h2 className="text-lg font-bold">About These Figures</h2>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed">
              <ExpandInfo plain q="What do the NHS standards mean?">
                Each standard is a promise NHS England has set for how quickly patients should be seen. The main ones are: 92% of people on the waiting list should have waited less than 18 weeks from referral; 95% of A&E patients should be admitted, transferred or discharged within four hours; 85% of people urgently referred for suspected cancer should start treatment within 62 days; and ambulances should reach heart attack and stroke calls (Category 2) in 18 minutes on average. Each card shows the standard that applies to it.
              </ExpandInfo>
              <ExpandInfo plain q="Why are some targets lower than the standards?">
                Many standards have not been met for several years, so each year NHS England also sets nearer-term targets that are lower, as steps back towards the full standard. This page compares against the full published standard.
              </ExpandInfo>
              <ExpandInfo plain q="What is the waiting list?">
                It counts treatment pathways, not people: someone waiting for two different treatments is counted twice. It covers planned (non-urgent) hospital treatment led by a consultant, from referral, usually by a GP, to the start of treatment.
              </ExpandInfo>
              <ExpandInfo plain q="Why are people stuck in hospital when they are well enough to leave?">
                Most delays are waiting for the next step: a place in a care home, help at home, or a decision on funding. These are often arranged by councils' adult social care services, shown below.
              </ExpandInfo>
              <ExpandInfo plain q="Does this cover the whole UK?">
                No. Health is run separately in England, Scotland, Wales and Northern Ireland, and each publishes its own figures. This page covers England.
              </ExpandInfo>
              </ul>
              <p className="pt-3 text-sm text-muted-foreground">
                See how much the government spends on health on our <a href="/spending-page" className={LINK}>Spending page</a>, and what your council spends on adult social care in the <a href="/councils" className={LINK}>Council Directory</a>.
              </p>
              <p className="pt-2 text-sm text-muted-foreground">
                Words on this page, explained in the <a href="/glossary" className={LINK}>Glossary</a>: <a href="/glossary#waiting-list" className={LINK}>waiting list</a>{" · "}<a href="/glossary#18-weeks" className={LINK}>18-week standard</a>{" · "}<a href="/glossary#four-hours" className={LINK}>four-hour standard</a>{" · "}<a href="/glossary#provisional" className={LINK}>provisional</a>{" · "}<a href="/glossary#revision" className={LINK}>revisions</a>.
              </p>
            </section>

            <p className="text-xs text-muted-foreground">{footnote}</p>
          </>
        )}
      </div>
    </div>
  );
}
