import { useEffect, useMemo, useRef, useState } from "react";
import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, MapPin, Info, X, ChevronDown, Share2, Link2, Image as ImageIcon } from "lucide-react";

// Council pages have their own address (/councils/<name>); the page sets window.__c10q.council before this runs.
const c10Preset = (k: string): string => {
  try { const w: any = window; return (w.__c10q && w.__c10q[k]) || new URLSearchParams(window.location.search).get(k) || ""; } catch (e) { return ""; }
};
const c10Slug = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const ds = datasource.define({ councils: "councils", crime: "crime", jobs: "jobs", schools: "schools", budget: "budget" });
const budgetSelect = q.select({
  code: "ONS Code", status: "Status",
  eduB: "Education Budget", eduA: "Education Actual", roadsB: "Highways Budget", roadsA: "Highways Actual",
  cscB: "Childrens Budget", cscA: "Childrens Actual", ascB: "Adults Budget", ascA: "Adults Actual",
  phB: "PublicHealth Budget", phA: "PublicHealth Actual", housingB: "Housing Budget", housingA: "Housing Actual",
  cultureB: "Culture Budget", cultureA: "Culture Actual", envB: "Environment Budget", envA: "Environment Actual",
  planB: "Planning Budget", planA: "Planning Actual", centralB: "Central Budget", centralA: "Central Actual",
  otherB: "Other Budget", otherA: "Other Actual", totB: "Total Budget", totA: "Total Actual",
  resB: "Reserves Budget", resA: "Reserves Actual",
});

const select = q.select({
  code: "ONS Code",
  name: "Council",
  type: "Type",
  region: "Region",
  county: "County",
  countyCode: "County Code",
  party: "Party Control",
  largest: "Largest Party",
  seatsTotal: "Seats Total",
  compYear: "Composition Year",
  sCon: "Seats Con",
  sLab: "Seats Lab",
  sLD: "Seats LD",
  sGreen: "Seats Green",
  sRef: "Seats Reform",
  sPC: "Seats PC",
  sSNP: "Seats SNP",
  sUKIP: "Seats UKIP",
  sOther: "Seats Other",
  mps: "MPs",
  pop: "Population",
  popYear: "Population Year",
  taxYear: "Tax Year",
  bandTotal: "Band D Bill Total",
  bandChange: "Band D Own Change %",
  bandOwn: "Band D Council Own",
  bandOwnLast: "Band D Council Own Last Year",
  bandCounty: "Band D County Share",
  bandAsc: "Band D Social Care Part",
  taxRaised: "Council Tax Raised",
  finYear: "Finance Year",
  total: "Total Service Spend",
  edu: "Education",
  roads: "Highways And Transport",
  csc: "Children Social Care",
  asc: "Adult Social Care",
  ph: "Public Health",
  housing: "Housing",
  culture: "Culture",
  env: "Environment And Regulatory",
  plan: "Planning",
  police: "Police",
  fire: "Fire",
  central: "Central Services",
  other: "Other Services",
  nre: "Net Revenue Expenditure",
  fCt: "Funded By Council Tax",
  fRates: "Funded By Business Rates",
  fRsg: "Funded By Revenue Support Grant",
  grants: "Specific Grants",
  resEnd: "Reserves End",
  resStart: "Reserves Start",
  interest: "Interest Paid",
});

const crimeSelect = q.select({
  code: "ONS Code",
  period: "Crime Period",
  prior: "Prior Period",
  basis: "Area Basis",
  areaName: "Area Name",
  force: "Police Force",
  pop: "Population Base",
  total: "Total Crime",
  totalPrior: "Total Crime Prior",
  change: "Total Change %",
  rate: "Total Rate Per 1000",
  eng: "England Rate Per 1000",
  forceRate: "Force Rate Per 1000",
  offences: "Offences JSON",
  note: "Data Note",
});

const schoolsSelect = q.select({
  code: "LA Code",
  name: "LA Name",
  ks4Period: "KS4 Period",
  att8: "Attainment 8",
  att8Prior: "Attainment 8 Prior",
  p8Period: "Progress 8 Period",
  p8: "Progress 8",
  p8Lo: "Progress 8 Lower",
  p8Hi: "Progress 8 Upper",
  em5: "Eng Maths 5 Plus",
  em4: "Eng Maths 4 Plus",
  ks4Pupils: "KS4 Pupils",
  ks4Schools: "KS4 Schools",
  att8Dis: "Attainment 8 Disadvantaged",
  att8Oth: "Attainment 8 Others",
  ks2Period: "KS2 Period",
  ks2: "KS2 RWM",
  ks2Prior: "KS2 RWM Prior",
  absPeriod: "Absence Period",
  absence: "Overall Absence",
  persistent: "Persistent Absence",
  pupPeriod: "Pupils Period",
  pupils: "Pupils",
  fsm: "FSM Share",
});
const SCH_ALT: Record<string, string> = { E08000016: "E08000038", E08000038: "E08000016", E08000019: "E08000039", E08000039: "E08000019" };

const jobsSelect = q.select({
  code: "ONS Code",
  claimants: "Claimants",
  claimantsPrior: "Claimants Year Earlier",
  claimRate: "Claimant Rate",
  engClaimRate: "England Claimant Rate",
  claimMonth: "Claimant Month",
  claimPrior: "Claimant Prior Month",
  emp: "Employment Rate",
  engEmp: "England Employment Rate",
  unemp: "Unemployment Rate",
  engUnemp: "England Unemployment Rate",
  inact: "Inactivity Rate",
  engInact: "England Inactivity Rate",
  survey: "Survey Period",
  wkAll: "Median Weekly Pay All",
  engWkAll: "England Weekly Pay All",
  wkFt: "Median Weekly Pay Full Time",
  engWkFt: "England Weekly Pay Full Time",
  hr: "Median Hourly Pay",
  engHr: "England Hourly Pay",
  payYear: "Pay Year",
});

const PARTIES: { key: string; label: string; color: string }[] = [
  { key: "sLab", label: "Labour", color: "#e4003b" },
  { key: "sCon", label: "Conservative", color: "#0087dc" },
  { key: "sRef", label: "Reform UK", color: "#12b6cf" },
  { key: "sLD", label: "Liberal Democrat", color: "#faa61a" },
  { key: "sGreen", label: "Green", color: "#02a95b" },
  { key: "sSNP", label: "SNP", color: "#e7c63e" },
  { key: "sPC", label: "Plaid Cymru", color: "#005b54" },
  { key: "sUKIP", label: "UKIP", color: "#70147a" },
  { key: "sOther", label: "Independent and other", color: "#9ca3af" },
];

const SERVICES: { key: string; label: string; color: string }[] = [
  { key: "edu", label: "Education", color: "var(--c-ink)" },
  { key: "asc", label: "Adult social care", color: "var(--c-ink)" },
  { key: "csc", label: "Children's social care", color: "var(--c-ink)" },
  { key: "roads", label: "Roads and transport", color: "var(--c-ink)" },
  { key: "ph", label: "Public health", color: "var(--c-ink)" },
  { key: "housing", label: "Housing", color: "var(--c-ink)" },
  { key: "env", label: "Bins, environment and regulation", color: "var(--c-ink)" },
  { key: "plan", label: "Planning and development", color: "var(--c-ink)" },
  { key: "culture", label: "Culture, parks and leisure", color: "var(--c-ink)" },
  { key: "police", label: "Police", color: "var(--c-ink)" },
  { key: "fire", label: "Fire and rescue", color: "var(--c-ink)" },
  { key: "central", label: "Central and support services", color: "var(--c-ink)" },
  { key: "other", label: "Other services", color: "var(--c-ink)" },
];

const SERVICE_INFO: Record<string, string> = {
  edu: "Mainly the budget for council-maintained schools, plus support for children with special educational needs, school transport and early years. Academies are funded directly by the government, so they are mostly not included.",
  asc: "Care and support for older and disabled adults: care homes, help at home, and support for people with learning disabilities or mental health needs.",
  csc: "Child protection, children in care and fostering, and support for families.",
  roads: "Road and pavement maintenance, street lighting, parking, free bus passes for older and disabled people, and support for local buses.",
  ph: "Public health services such as stop-smoking help, sexual health clinics, drug and alcohol services and health visitors.",
  housing: "Homelessness and temporary accommodation, housing advice and grants. Council housing rents and repairs are kept in a separate account and are not included here.",
  env: "Bin collections, recycling and waste disposal, street cleaning, environmental health, trading standards and licensing.",
  plan: "Planning applications, building control, economic development and regeneration.",
  culture: "Libraries, museums, parks and open spaces, sports and leisure centres, and tourism.",
  police: "Policing, where this authority is responsible for it.",
  fire: "Fire and rescue services, where this authority runs them.",
  central: "Running the council itself: elections, collecting council tax, councillors and corporate support services.",
  other: "Other services not counted in the headings above.",
};
const SRC_FIN = "https://www.gov.uk/government/collections/local-authority-revenue-expenditure-and-financing";
const SRC_CTAX = "https://www.gov.uk/government/collections/council-tax-statistics";
const SRC_CRIME = "https://www.ons.gov.uk/peoplepopulationandcommunity/crimeandjustice";
const SRC_JOBS = "https://www.nomisweb.co.uk/";
const SRC_SCHOOLS = "https://explore-education-statistics.service.gov.uk/";
const SITE_PATH = "civic10ds.co.uk/councils";
const nf = (min: number, max: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: min, maximumFractionDigits: max });
const GREEN = "var(--c-ink)";
const BRASS = "var(--c-s3)"; // mint, the second colour (was mustard)

// ---------- The Civic 10DS card look (as on the Immigration page) ----------
const MINT = "var(--c-s3)";
const CREAM = "var(--c-card)";
const C10_CSS = ".c10-lead .c10-strip{background:var(--c-ink) !important}.c10-lead .c10-strip span[style]{color:var(--c-ink) !important}.c10-lead .c10-strip a{color:var(--c-comp) !important}.c10-strip .text-muted-foreground{color:var(--c-comp) !important}.c10-strip .text-foreground{color:var(--c-card) !important}.c10-strip svg{color:var(--c-comp)}.c10-lead{background:var(--c-ink) !important;border-color:var(--c-ink) !important;color:var(--c-card)}.c10-strip a{color:var(--c-comp);text-decoration:underline;text-underline-offset:2px}.c10-strip a:hover{color:var(--c-card)}.c10-strip p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";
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
const SHARE_TOPIC = "Councils";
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
  // Keep the chosen council in the link so it opens on the same council
  const linkFor = (id: string) => {
    let cp = "";
    try {
      cp = c10Preset("council") || "";
    } catch (e) {}
    return window.location.origin + window.location.pathname + "?" + (cp ? "council=" + encodeURIComponent(cp) + "&" : "") + "ref=share#" + id;
  };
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
// Same room check, but the rows that don't fit are added together into one last bar
function shareFoldBars(spec: ShareSpec, fold: (rest: ShareBar[]) => ShareBar): ShareSpec {
  const bars = spec.bars || [];
  const fit = shareFitBars(spec);
  const room = (fit.bars || []).length;
  if (room >= bars.length || room < 2) return fit;
  return { ...spec, bars: bars.slice(0, room - 1).concat([fold(bars.slice(room - 1))]) };
}
function SrcLink({ href, label }: { href: string; label: string }) {
  return (
    <p className="text-xs text-muted-foreground">
      Source: <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">{label}</a>
    </p>
  );
}

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, ""));
  return isNaN(n) ? null : n;
}

function money(n: number | null, dp = 1): string {
  if (n === null) return "n/a";
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (a >= 1e9) return sign + "£" + (a / 1e9).toFixed(2) + "bn";
  if (a >= 1e6) return sign + "£" + (a / 1e6).toFixed(dp) + "m";
  if (a >= 1e3) return sign + "£" + Math.round(a / 1e3).toLocaleString("en-GB") + "k";
  return sign + "£" + Math.round(a).toLocaleString("en-GB");
}
function pounds(n: number | null): string {
  if (n === null) return "n/a";
  return "£" + n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function whole(n: number | null): string {
  return n === null ? "n/a" : Math.round(n).toLocaleString("en-GB");
}
function pct(n: number | null, dp = 0): string {
  return n === null ? "" : n.toFixed(dp) + "%";
}
function median(a: number[]): number | null {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function norm(s: string): string {
  return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
}
function partyColor(name: string): string {
  const p = PARTIES.find((x) => x.label.toLowerCase() === name.toLowerCase());
  if (p) return p.color;
  const n = name.toLowerCase();
  if (n.includes("labour")) return "#e4003b";
  if (n.includes("conservative")) return "#0087dc";
  if (n.includes("reform")) return "#12b6cf";
  if (n.includes("liberal")) return "#faa61a";
  if (n.includes("green")) return "#02a95b";
  return "#9ca3af";
}
function marchYear(finYear: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(finYear);
  return m ? "31 March " + (parseInt(m[1], 10) + 1) : finYear;
}
function typeNote(c: any): string {
  switch (c.type) {
    case "District council":
      return "District councils run bins and recycling, planning, housing, leisure and local licensing. Social care, schools and roads are run by the county council.";
    case "County council":
      return "County councils run social care, schools support, roads and public transport, libraries and trading standards for the whole county. Bins, planning and housing are run by the district councils.";
    case "Unitary":
    case "Unitary authority":
      return "A unitary authority runs all local council services in its area.";
    case "Metropolitan borough":
      return "A metropolitan borough runs all main local council services in its area. Police and fire are run by combined authorities.";
    case "London borough":
      return "London boroughs run most local services. The Mayor of London runs police, fire and transport through the Greater London Authority.";
    default:
      return "";
  }
}

type C = any;

export default function Block() {
  const title = useTextSetting({ name: "page-title", label: "Title", initialValue: "Councils" });
  const subtitle = useTextSetting({
    name: "page-subtitle",
    label: "Subtitle",
    initialValue:
      "Search your council to see who runs it, who your MP is, what it spends and how it is paid for. Covers every council in England.",
  });

  const res = useRecords({ from: ds.councils, select, count: 400 }) as any;
  useEffect(() => {
    if (res.hasNextPage && !res.isFetchingNextPage && res.fetchNextPage) res.fetchNextPage();
  }, [res.hasNextPage, res.isFetchingNextPage, res.data]);

  const cres = useRecords({ from: ds.crime, select: crimeSelect, count: 400 }) as any;
  useEffect(() => {
    if (cres.hasNextPage && !cres.isFetchingNextPage && cres.fetchNextPage) cres.fetchNextPage();
  }, [cres.hasNextPage, cres.isFetchingNextPage, cres.data]);

  const crimeMap = useMemo(() => {
    const m: Record<string, any> = {};
    (cres.data?.pages ?? []).flatMap((p: any) => p.items).forEach((it: any) => {
      const f = it.fields as any;
      const code = String(f.code ?? "").trim();
      if (!code) return;
      let off: any[] = [];
      try {
        off = JSON.parse(String(f.offences ?? "[]"));
      } catch (e) {}
      m[code] = {
        period: String(f.period ?? "").trim(),
        prior: String(f.prior ?? "").trim(),
        basis: String(f.basis ?? "").trim(),
        areaName: String(f.areaName ?? "").trim(),
        force: String(f.force ?? "").trim(),
        pop: toNum(f.pop),
        total: toNum(f.total),
        totalPrior: toNum(f.totalPrior),
        change: toNum(f.change),
        rate: toNum(f.rate),
        eng: toNum(f.eng),
        forceRate: toNum(f.forceRate),
        offences: off,
        note: String(f.note ?? "").trim(),
      };
    });
    return m;
  }, [cres.data]);

  const jres = useRecords({ from: ds.jobs, select: jobsSelect, count: 400 }) as any;
  useEffect(() => {
    if (jres.hasNextPage && !jres.isFetchingNextPage && jres.fetchNextPage) jres.fetchNextPage();
  }, [jres.hasNextPage, jres.isFetchingNextPage, jres.data]);

  const jobsMap = useMemo(() => {
    const m: Record<string, any> = {};
    (jres.data?.pages ?? []).flatMap((p: any) => p.items).forEach((it: any) => {
      const f = it.fields as any;
      const code = String(f.code ?? "").trim();
      if (!code) return;
      m[code] = {
        claimants: toNum(f.claimants),
        claimantsPrior: toNum(f.claimantsPrior),
        claimRate: toNum(f.claimRate),
        engClaimRate: toNum(f.engClaimRate),
        claimMonth: String(f.claimMonth ?? "").trim(),
        claimPrior: String(f.claimPrior ?? "").trim(),
        emp: toNum(f.emp),
        engEmp: toNum(f.engEmp),
        unemp: toNum(f.unemp),
        engUnemp: toNum(f.engUnemp),
        inact: toNum(f.inact),
        engInact: toNum(f.engInact),
        survey: String(f.survey ?? "").trim(),
        wkAll: toNum(f.wkAll),
        engWkAll: toNum(f.engWkAll),
        wkFt: toNum(f.wkFt),
        engWkFt: toNum(f.engWkFt),
        hr: toNum(f.hr),
        engHr: toNum(f.engHr),
        payYear: String(f.payYear ?? "").trim(),
      };
    });
    return m;
  }, [jres.data]);

  const sres = useRecords({ from: ds.schools, select: schoolsSelect, count: 400 }) as any;
  useEffect(() => {
    if (sres.hasNextPage && !sres.isFetchingNextPage && sres.fetchNextPage) sres.fetchNextPage();
  }, [sres.hasNextPage, sres.isFetchingNextPage, sres.data]);

  const schoolsMap = useMemo(() => {
    const m: Record<string, any> = {};
    (sres.data?.pages ?? []).flatMap((p: any) => p.items).forEach((it: any) => {
      const f = it.fields as any;
      const code = String(f.code ?? "").trim();
      if (!code) return;
      const o: any = { name: String(f.name ?? "").trim() };
      ["ks4Period", "p8Period", "ks2Period", "absPeriod", "pupPeriod"].forEach((k) => {
        o[k] = String(f[k] ?? "").trim();
      });
      ["att8", "att8Prior", "p8", "p8Lo", "p8Hi", "em5", "em4", "ks4Pupils", "ks4Schools", "att8Dis", "att8Oth", "ks2", "ks2Prior", "absence", "persistent", "pupils", "fsm"].forEach((k) => {
        o[k] = toNum(f[k]);
      });
      m[code] = o;
    });
    return m;
  }, [sres.data]);

  const councils: C[] = useMemo(() => {
    const items = (res.data?.pages ?? []).flatMap((p: any) => p.items);
    return items
      .map((it: any) => {
        const f = it.fields as any;
        const o: any = {};
        Object.keys(f).forEach((k) => {
          o[k] = f[k];
        });
        o.name = String(f.name ?? "").trim();
        o.code = String(f.code ?? "").trim();
        o.type = String(f.type ?? "").trim();
        o.region = String(f.region ?? "").trim();
        o.county = String(f.county ?? "").trim();
        o.party = String(f.party ?? "").trim();
        o.largest = String(f.largest ?? "").trim();
        o.mps = String(f.mps ?? "").trim();
        o.finYear = String(f.finYear ?? "").trim();
        o.taxYear = String(f.taxYear ?? "").trim();
        o.compYear = String(f.compYear ?? "").trim();
        o.popYear = String(f.popYear ?? "").trim();
        [
          "seatsTotal","pop","bandTotal","bandChange","bandOwn","bandOwnLast","bandCounty","bandAsc","taxRaised","total","nre","fCt","fRates","fRsg","grants","resEnd","resStart","interest",
          "sCon","sLab","sLD","sGreen","sRef","sPC","sSNP","sUKIP","sOther",
          ...SERVICES.map((s) => s.key),
        ].forEach((k) => {
          o[k] = toNum(f[k]);
        });
        return o;
      })
      .filter((c: any) => c.name && c.code);
  }, [res.data]);

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [selCode, setSelCode] = useState<string>(() => {
    try {
      return c10Preset("council") || "";
    } catch (e) {
      return "";
    }
  });
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      const p = c10Preset("council");
      if (p) setSelCode(p);
    } catch (e) {}
  }, []);

  const exampleCouncil: C | undefined = useMemo(
    () => (!selCode && !dismissed ? councils.find((c) => norm(c.name) === "leeds") : undefined),
    [councils, selCode, dismissed]
  );
  const selected: C | undefined = useMemo(
    () => councils.find((c) => c.code === selCode) || exampleCouncil,
    [councils, selCode, exampleCouncil]
  );
  const isExample = !!selected && !selCode;

  function choose(c: C) {
    setSelCode(c.code);
    setQuery("");
    setOpen(false);
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete("council");
      u.pathname = "/councils/" + c10Slug(c.name);
      (window as any).__c10q = { council: c.code };
      window.history.replaceState({}, "", u.toString());
    } catch (e) {}
  }
  function clear() {
    setSelCode("");
    setDismissed(true);
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete("council");
      u.pathname = "/councils";
      (window as any).__c10q = {};
      window.history.replaceState({}, "", u.toString());
    } catch (e) {}
  }

  const matches = useMemo(() => {
    const n = norm(query);
    if (n.length < 2) return [];
    const starts: C[] = [];
    const contains: C[] = [];
    councils.forEach((c) => {
      const nm = norm(c.name);
      if (nm.startsWith(n)) starts.push(c);
      else if (nm.includes(n) || norm(c.county).includes(n) || norm(c.region).includes(n)) contains.push(c);
    });
    return [...starts, ...contains].slice(0, 8);
  }, [query, councils]);

  const popular = useMemo(
    () => [...councils].filter((c) => c.pop).sort((a, b) => b.pop - a.pop).slice(0, 8),
    [councils]
  );

  const peers = useMemo(() => {
    if (!selected) return null;
    const same = councils.filter((c) => c.type === selected.type);
    const perRes = same.filter((c) => c.total && c.pop).map((c) => c.total / c.pop);
    const per = (k: string) => median(same.filter((c) => c[k] > 0 && c.pop).map((c) => c[k] / c.pop));
    const svc: Record<string, number | null> = {};
    SERVICES.forEach((s) => (svc[s.key] = per(s.key)));
    const ctShareOf = (c: any) => {
      const t = (c.fCt > 0 ? c.fCt : 0) + (c.fRates > 0 ? c.fRates : 0) + (c.fRsg > 0 ? c.fRsg : 0);
      return c.fCt > 0 && t > 0 ? (c.fCt / t) * 100 : null;
    };
    const isDist = (x: any) => x.type === "District council";
    const riseOf = (x: any) => (x.bandOwn > 0 && x.bandOwnLast > 0 ? (x.bandOwn / x.bandOwnLast - 1) * 100 : null);
    const grp = councils.filter((x) => isDist(x) === isDist(selected)).map(riseOf).filter((v) => v !== null) as number[];
    return {
      n: same.length,
      riseOf,
      riseAvg: grp.length ? grp.reduce((a, b) => a + b, 0) / grp.length : null,
      riseN: grp.length,
      riseLabel: isDist(selected) ? "district councils" : "councils that run social care",
      bandTotal: median(same.map((c) => c.bandTotal).filter((x) => x !== null)),
      perResident: median(perRes),
      svc,
      resPer: median(same.filter((c) => c.resEnd !== null && c.pop).map((c) => c.resEnd / c.pop)),
      ctShare: median(same.map(ctShareOf).filter((x) => x !== null) as number[]),
      interestShare: median(same.filter((c) => c.interest !== null && c.total).map((c) => (c.interest / c.total) * 100)),
      ctShareOf,
    };
  }, [selected, councils]);

  // Open a shared link: scroll to the card and highlight it briefly
  const shareReady = res.status === "success" && cres.status !== "pending" && jres.status !== "pending" && sres.status !== "pending";
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!shareReady) return;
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
  }, [shareReady]);

  return (
    <div ref={rootRef} className="container py-8 md:py-10">
      <div className="content space-y-8">
        <div className="space-y-1">
          <style>{C10_CSS}</style>
          <Eyebrow>Your council</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-foreground">{title}</h1>
          {subtitle && <p className="text-muted-foreground max-w-3xl">{subtitle}</p>}
        </div>

        <div className="rounded-[22px] border-2 border-primary/40 bg-card p-4 shadow-sm md:p-5">
          <p className="mb-2 text-sm font-semibold text-foreground md:text-base">Find Your Council</p>
          <div className="relative">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches[0]) choose(matches[0]);
              }}
              placeholder={res.status === "pending" ? "Loading councils…" : "Type your council, e.g. Leeds or Kent"}
              className="h-14 w-full rounded-xl pl-11 text-base md:text-lg"
              aria-label="Search for a council"
            />
          </div>
          {open && matches.length > 0 && (
            <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border bg-card shadow-lg">
              {matches.map((c) => (
                <li key={c.code}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      choose(c);
                    }}
                    className="flex w-full items-baseline justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-muted"
                  >
                    <span className="font-medium text-foreground">{c.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {c.type}
                      {c.county ? " · " + c.county : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {open && query.trim().length >= 2 && matches.length === 0 && councils.length > 0 && (
            <div className="absolute z-20 mt-1 w-full rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground shadow-lg">
              No council found. Try the first word of its name.
            </div>
          )}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Start typing and pick from the list. Covers {res.hasNextPage || res.isFetchingNextPage || !councils.length ? "every council" : "all " + councils.length + " councils"} in England.</p>
        </div>

        {res.status === "pending" && (
          <div className="space-y-3">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        )}
        {res.status === "error" && (
          <p className="text-sm text-muted-foreground">Council data couldn't be loaded. Please refresh the page.</p>
        )}

        {res.status === "success" && !selected && (
          <section className="space-y-3">
            <p className="text-sm font-semibold text-foreground">Largest councils</p>
            <div className="flex flex-wrap gap-2">
              {popular.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => choose(c)}
                  className="rounded-full border bg-card px-4 py-1.5 text-sm text-foreground transition-colors hover:bg-muted"
                >
                  {c.name}
                </button>
              ))}
            </div>
            <p className="pt-4 text-sm text-muted-foreground max-w-2xl">
              {councils.length} councils in England, from the official accounts published by the Ministry of Housing, Communities and
              Local Government. Scotland, Wales and Northern Ireland publish their council figures separately and are not included yet.
            </p>
          </section>
        )}

        {selected && isExample && (
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="rounded-full bg-[var(--c-raised)] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-[var(--c-ink)]">Example</span>
            Below is {selected.name}, to show what you'll see. Use the search box above for your own council.
          </p>
        )}

        {selected && (
          <Profile
            c={selected}
            peers={peers}
            onClear={clear}
            crime={crimeMap[selected.code]}
            crimeLoading={cres.status === "pending"}
            jobs={jobsMap[selected.code]}
            jobsLoading={jres.status === "pending"}
            schools={(() => {
              const isDistrict = selected.type === "District council";
              const k = isDistrict ? String(selected.countyCode ?? "").trim() : selected.code;
              if (!k) return undefined;
              const a = schoolsMap[k];
              const b = SCH_ALT[k] ? schoolsMap[SCH_ALT[k]] : undefined;
              if (a && b) {
                const merged: any = { ...b };
                Object.keys(a).forEach((key) => {
                  if (a[key] !== null && a[key] !== "") merged[key] = a[key];
                });
                return merged;
              }
              return a || b;
            })()}
            schoolsEngland={schoolsMap["E92000001"]}
            schoolsLoading={sres.status === "pending"}
          />
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, sub, share, shareId }: { label: string; value: string; sub?: string; share?: () => ShareSpec; shareId?: string }) {
  return (
    <div data-share-id={shareId} className="rounded-xl border-t-4 border-t-primary bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
        {share ? (
          <div className="-mr-2 -mt-2">
            <ShareMenu spec={share} />
          </div>
        ) : null}
      </div>
      <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

function Section({ title, note, children, src, share, shareId }: { title: string; note?: string; children: any; src?: { href: string; label: string }; share?: () => ShareSpec; shareId?: string }) {
  return (
    <section data-share-id={shareId} className="flex flex-col space-y-4 rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
      <div>
        <div className="flex items-start justify-between gap-x-3 gap-y-1">
          <h3 className="min-w-0 text-lg font-semibold text-foreground">{title}</h3>
          {share ? (
            <div className="-mr-2 -mt-1">
              <ShareMenu spec={share} />
            </div>
          ) : null}
        </div>
        {note && <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
      {src ? <SrcLink href={src.href} label={src.label} /> : null}
      <BrandStrip pad="p5" />
    </section>
  );
}

const CRIME_MAIN = [
  "Violence against the person",
  "Sexual offences",
  "Robbery",
  "Theft offences",
  "Burglary",
  "Criminal damage and arson",
  "Drug offences",
  "Possession of weapons offences",
  "Public order offences",
];
const CRIME_DETAIL = [
  "Violence with injury",
  "Violence without injury",
  "Stalking and harassment",
  "Residential burglary",
  "Vehicle offences",
  "Shoplifting",
  "Theft from the person",
  "Bicycle theft",
];

function rate2(n: number | null): string {
  return n === null || n === undefined ? "n/a" : n.toFixed(1);
}

function CrimeSection({ c, crime, loading }: { c: C; crime: any; loading: boolean }) {
  if (loading) return <Skeleton className="h-40 w-full rounded-2xl" />;
  if (!crime || crime.total === null) {
    return (
      <Section title="Crime and safety">
        <p className="text-sm text-muted-foreground">
          Crime figures for {c.name} are not included in the latest official police recorded crime tables.
        </p>
      </Section>
    );
  }
  // ONS: Kent Police could not assign about 68,600 crimes to a council area (IT issue), so these areas' counts are incomplete
  const KENT_GAP = ["E10000016", "E07000110", "E07000115", "E07000116", "E06000035"];
  if (KENT_GAP.includes(c.code) || (crime.rate !== null && crime.rate !== undefined && crime.rate < 5)) {
    return (
      <Section title="Crime and safety" note={"Offences recorded by the police, " + String(crime.period || "").replace(/\bmarch\b/i, "March").replace(/^Year/, "year") + "."}>
        <div className="flex gap-2 rounded-xl bg-[var(--c-raised)] p-3 text-sm text-[var(--c-signal-text)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Crime figures for {c.name} are incomplete in this period. Kent Police could not assign about 68,600 recorded crimes to a council area because of an IT problem, so the official tables undercount crime in Maidstone, Medway, Tonbridge and Malling, Tunbridge Wells and Kent as a whole. Across the whole Kent Police area, 154,163 crimes were recorded. We will show figures for {c.name} again when the official tables can be compared.</p>
        </div>
        <SrcLink href={SRC_CRIME} label="ONS, police force area data tables" />
      </Section>
    );
  }
  const byName: Record<string, any> = {};
  (crime.offences || []).forEach((o: any[]) => {
    byName[o[0]] = { n: o[1], p: o[2], r: o[3], e: o[4], f: o[5] };
  });
  const main = CRIME_MAIN.map((k) => ({ label: k, ...(byName[k] || {}) })).filter((x: any) => x.r !== undefined && x.r !== null);
  const detail = CRIME_DETAIL.map((k) => ({ label: k, ...(byName[k] || {}) })).filter((x: any) => x.r !== undefined && x.r !== null);
  const maxR = Math.max(1, ...main.map((x: any) => Math.max(x.r || 0, x.e || 0)));
  const vsEng = crime.rate !== null && crime.eng ? (crime.rate / crime.eng - 1) * 100 : null;
  const shared = crime.basis && crime.basis !== "This council area";
  const hasNote = !!crime.note;
  const specCrime = (): ShareSpec => {
    const eTxt = (e: any) => (e !== null && e !== undefined ? ` (England ${rate2(e)})` : "");
    const sorted = main.slice().sort((a: any, b: any) => b.r - a.r);
    const eOf: Record<string, any> = {};
    sorted.forEach((x: any) => (eOf[x.label] = x.e));
    const base: ShareSpec = {
      id: "crime",
      title: `Crime in ${c.name}: offences per 1,000 residents`,
      headline:
        crime.rate !== null && crime.rate !== undefined
          ? `${c.name}: ${rate2(crime.rate)} crimes per 1,000 residents` + (vsEng !== null && Math.abs(vsEng) >= 0.5 ? `, ${Math.abs(vsEng).toFixed(0)}% ${vsEng > 0 ? "above" : "below"} England` : vsEng !== null ? ", in line with England" : "")
          : undefined,
      topic: "Councils · Crime",
      date: crime.period || undefined,
      subtitle: `All crime ${rate2(crime.rate)} per 1,000${crime.eng ? " (England " + rate2(crime.eng) + ")" : ""}`,
      ...(main.length
        ? { bars: sorted.map((x: any) => ({ label: x.label, value: x.r, text: rate2(x.r) + eTxt(x.e) })) }
        : { figure: whole(crime.total), figureNote: "Crimes recorded, excluding fraud." }),
      foot: "Source: Home Office police recorded crime, via the ONS · " + crime.period + (shared ? " · figures cover " + crime.areaName : ""),
    };
    return main.length
      ? shareFoldBars(base, (rest) => {
          const r = rest.reduce((a, b) => a + b.value, 0);
          const es = rest.map((b) => eOf[b.label]);
          const e = es.every((v) => v !== null && v !== undefined) ? es.reduce((a, b) => a + b, 0) : null;
          return { label: "Other offences (" + rest.length + " types)", value: r, text: rate2(r) + eTxt(e) };
        })
      : base;
  };

  return (
    <Section
      title="Crime and safety"
      shareId="crime"
      share={specCrime}
      note={"Offences recorded by the police, " + crime.period.toLowerCase() + ". Rates are per 1,000 residents."}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Crimes recorded" value={whole(crime.total)} sub={crime.areaName && shared ? "Covers " + crime.areaName : "Excluding fraud"} />
        <Stat
          label="Crime rate per 1,000"
          value={rate2(crime.rate)}
          sub={
            crime.eng
              ? "England: " + rate2(crime.eng) + (vsEng !== null ? " (" + (vsEng >= 0 ? "+" : "") + vsEng.toFixed(0) + "%)" : "") + (crime.forceRate ? " · " + crime.force + " force: " + rate2(crime.forceRate) : "")
              : undefined
          }
        />
        <Stat
          label={"Change on " + (crime.prior ? crime.prior.toLowerCase() : "a year earlier")}
          value={hasNote || crime.change === null ? "Not comparable" : (crime.change >= 0 ? "+" : "") + crime.change.toFixed(1) + "%"}
          sub={hasNote ? "See the note below" : crime.totalPrior ? whole(crime.totalPrior) + " crimes a year earlier" : undefined}
        />
      </div>

      {hasNote && (
        <div className="flex gap-2 rounded-xl bg-[var(--c-raised)] p-3 text-sm text-[var(--c-signal-text)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{crime.note}</p>
        </div>
      )}
      {shared && (
        <div className="flex gap-2 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {crime.basis === "All districts in the county combined"
              ? "These figures add together every district in the county."
              : "The police publish figures for this group of councils together, so the same numbers appear on each council's page: " + crime.areaName + "."}
          </p>
        </div>
      )}

      {main.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-foreground">Offences per 1,000 residents</p>
          <ul className="space-y-3">
            {main.map((x: any) => (
              <li key={x.label}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-foreground">{x.label}</span>
                  <span className="tabular-nums font-semibold text-foreground">
                    {rate2(x.r)}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {whole(x.n)} offences{x.e !== null && x.e !== undefined ? " · England " + rate2(x.e) : ""}
                    </span>
                  </span>
                </div>
                <div className="relative mt-1 h-2.5 w-full rounded-full bg-muted">
                  <div className="h-2.5 rounded-full bg-primary" style={{ width: Math.min(100, ((x.r || 0) / maxR) * 100) + "%" }} />
                  {x.e !== null && x.e !== undefined && (
                    <div
                      className="absolute top-[-3px] h-[16px] w-[2px] bg-foreground/70"
                      style={{ left: Math.min(100, (x.e / maxR) * 100) + "%" }}
                      title={"England average " + rate2(x.e)}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">The dark tick on each bar marks the England rate for that offence.</p>
        </div>
      )}

      {detail.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">More detail</p>
          <dl className="divide-y text-sm">
            {detail.map((x: any) => (
              <div key={x.label} className="flex items-baseline justify-between gap-3 py-2">
                <dt className="text-muted-foreground">{x.label}</dt>
                <dd className="tabular-nums text-foreground">
                  {whole(x.n)}
                  <span className="ml-2 text-xs text-muted-foreground">
                    {rate2(x.r)} per 1,000{x.e !== null && x.e !== undefined ? " · England " + rate2(x.e) : ""}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        These are crimes reported to and recorded by the police. They are affected by how willing people are to report and how forces record, so they do not measure every crime and are not a perfect comparison between areas. Fraud is not included.
      </p>
      <SrcLink href={SRC_CRIME} label="Home Office police recorded crime, published by the ONS" />
    </Section>
  );
}

function gbp(n: number | null, dp = 0): string {
  if (n === null || n === undefined) return "n/a";
  return "£" + n.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
}
function pc1(n: number | null | undefined): string {
  return n === null || n === undefined ? "n/a" : n.toFixed(1) + "%";
}
function vs(n: number | null, e: number | null): string {
  if (n === null || !e) return "";
  const d = (n / e - 1) * 100;
  return (d >= 0 ? "+" : "") + d.toFixed(0) + "%";
}

function JobsSection({ c, jobs, loading }: { c: C; jobs: any; loading: boolean }) {
  if (loading) return <Skeleton className="h-40 w-full rounded-2xl" />;
  const has = jobs && (jobs.emp !== null || jobs.claimants !== null || jobs.wkFt !== null || jobs.wkAll !== null);
  if (!has) {
    return (
      <Section title="Jobs and pay">
        <p className="text-sm text-muted-foreground">Employment and pay figures for {c.name} are not available.</p>
      </Section>
    );
  }
  const claimChange = jobs.claimants !== null && jobs.claimantsPrior ? (jobs.claimants / jobs.claimantsPrior - 1) * 100 : null;
  const rows: { label: string; value: string; eng: string }[] = [];
  if (jobs.unemp !== null) rows.push({ label: "Unemployment rate (aged 16 and over)", value: pc1(jobs.unemp), eng: pc1(jobs.engUnemp) });
  if (jobs.inact !== null) rows.push({ label: "Economically inactive (aged 16 to 64)", value: pc1(jobs.inact), eng: pc1(jobs.engInact) });
  if (jobs.wkAll !== null) rows.push({ label: "Median weekly pay, all employees", value: gbp(jobs.wkAll), eng: gbp(jobs.engWkAll) });
  const specJobs = (): ShareSpec => ({
    id: "jobs",
    title: `Jobs and pay in ${c.name}`,
    headline: jobs.emp !== null && jobs.emp !== undefined ? `Employment rate in ${c.name}: ${pc1(jobs.emp)}` + (jobs.engEmp !== null && jobs.engEmp !== undefined ? `, against ${pc1(jobs.engEmp)} for England` : "") : undefined,
    topic: "Councils · Jobs",
    date: jobs.survey || undefined,
    subtitle: `Employment rate, people aged 16 to 64${jobs.survey ? ", " + jobs.survey : ""}`,
    figure: pc1(jobs.emp),
    figureNote: [
      jobs.engEmp !== null ? "England: " + pc1(jobs.engEmp) + "." : "",
      jobs.claimRate !== null ? `Claimant rate${jobs.claimMonth ? " " + jobs.claimMonth : ""}: ${pc1(jobs.claimRate)}${jobs.engClaimRate !== null ? " (England " + pc1(jobs.engClaimRate) + ")" : ""}.` : "",
      jobs.wkFt !== null ? `Median full-time weekly pay: ${gbp(jobs.wkFt)}${jobs.engWkFt !== null ? " (England " + gbp(jobs.engWkFt) + ")" : ""}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    foot: "Source: ONS via Nomis" + (jobs.survey ? " · " + jobs.survey : ""),
  });
  if (jobs.hr !== null) rows.push({ label: "Median hourly pay", value: gbp(jobs.hr, 2), eng: gbp(jobs.engHr, 2) });

  return (
    <Section
      title="Jobs and pay"
      shareId="jobs"
      share={specJobs}
      note="Where people who live in the area stand on work, benefits and pay, compared with England as a whole."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          label="Employment rate"
          value={pc1(jobs.emp)}
          sub={jobs.engEmp !== null ? "England: " + pc1(jobs.engEmp) + " (people aged 16 to 64)" : "People aged 16 to 64"}
        />
        <Stat
          label={"Claimant rate " + (jobs.claimMonth ? jobs.claimMonth : "")}
          value={jobs.claimRate !== null ? pc1(jobs.claimRate) : "n/a"}
          sub={
            (jobs.claimants !== null ? whole(jobs.claimants) + " claimants" : "") +
            (claimChange !== null ? (", " + (claimChange >= 0 ? "+" : "") + claimChange.toFixed(0) + "% on a year earlier") : "") +
            (jobs.engClaimRate !== null ? ". England: " + pc1(jobs.engClaimRate) : "")
          }
        />
        <Stat
          label="Median weekly pay, full time"
          value={jobs.wkFt !== null ? gbp(jobs.wkFt) : "n/a"}
          sub={jobs.engWkFt !== null && jobs.wkFt !== null ? "England: " + gbp(jobs.engWkFt) + " (" + vs(jobs.wkFt, jobs.engWkFt) + ")" : undefined}
        />
      </div>

      {rows.length > 0 && (
        <dl className="divide-y text-sm">
          {rows.map((r) => (
            <div key={r.label} className="flex items-baseline justify-between gap-3 py-2">
              <dt className="text-muted-foreground">{r.label}</dt>
              <dd className="tabular-nums text-foreground">
                {r.value}
                <span className="ml-2 text-xs text-muted-foreground">England {r.eng}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}

      <p className="text-xs text-muted-foreground">
        The claimant rate is the share of residents aged 16 to 64 claiming Universal Credit (when required to look for work) or Jobseeker's Allowance. Employment, unemployment and inactivity come from the Annual Population Survey{jobs.survey ? " (" + jobs.survey + ")" : ""}, a sample survey, so figures for smaller areas are estimates. Pay is the median gross pay of people who live in the area, wherever they work{jobs.payYear ? ", " + jobs.payYear : ""}.
      </p>
      <SrcLink href={SRC_JOBS} label="ONS via Nomis (claimant count, Annual Population Survey, Annual Survey of Hours and Earnings)" />
    </Section>
  );
}

function SchoolsSection({ c, s, eng, loading }: { c: C; s: any; eng: any; loading: boolean }) {
  if (loading) return <Skeleton className="h-40 w-full rounded-2xl" />;
  const isDistrict = c.type === "District council";
  const has = s && (s.att8 !== null || s.ks2 !== null || s.absence !== null);
  if (!has) {
    return (
      <Section title="Schools">
        <p className="text-sm text-muted-foreground">
          {isDistrict
            ? "Schools are run by the county council, and no figures are available for the county that covers " + c.name + "."
            : "School results for " + c.name + " are not available."}
        </p>
      </Section>
    );
  }
  const e = eng || {};
  const dp = (n: number | null | undefined, d = 1) => (n === null || n === undefined ? "n/a" : n.toFixed(d));
  const diff = (n: number | null, m: number | null) => {
    if (n === null || m === null || m === undefined) return "";
    const d = n - m;
    return (d >= 0 ? "+" : "") + d.toFixed(1);
  };
  const gap = s.att8Dis !== null && s.att8Oth !== null ? s.att8Oth - s.att8Dis : null;
  const engGap = e.att8Dis !== null && e.att8Dis !== undefined && e.att8Oth !== null && e.att8Oth !== undefined ? e.att8Oth - e.att8Dis : null;
  const p8text = s.p8 !== null ? (s.p8 >= 0 ? "+" : "") + s.p8.toFixed(2) : "n/a";
  const rows: { label: string; value: string; eng: string }[] = [];
  if (s.p8 !== null)
    rows.push({
      label: "Progress 8 score" + (s.p8Period ? " (" + s.p8Period + ")" : ""),
      value: p8text + (s.p8Lo !== null && s.p8Hi !== null ? " (" + s.p8Lo.toFixed(2) + " to " + s.p8Hi.toFixed(2) + ")" : ""),
      eng: e.p8 !== null && e.p8 !== undefined ? (e.p8 >= 0 ? "+" : "") + e.p8.toFixed(2) : "n/a",
    });
  if (s.em4 !== null) rows.push({ label: "GCSE English and maths, grade 4 or above", value: pc1(s.em4), eng: pc1(e.em4) });
  if (s.att8Dis !== null)
    rows.push({ label: "Attainment 8, disadvantaged pupils", value: dp(s.att8Dis), eng: dp(e.att8Dis) });
  if (gap !== null)
    rows.push({ label: "Gap to other pupils (Attainment 8 points)", value: gap.toFixed(1), eng: engGap !== null ? engGap.toFixed(1) : "n/a" });
  if (s.persistent !== null) rows.push({ label: "Persistently absent pupils (missing 10% or more of sessions)", value: pc1(s.persistent), eng: pc1(e.persistent) });
  if (s.fsm !== null) rows.push({ label: "Pupils eligible for free school meals", value: pc1(s.fsm), eng: pc1(e.fsm) });
  if (s.pupils !== null) rows.push({ label: "Pupils in state-funded schools", value: whole(s.pupils), eng: "" });
  const specSchools = (): ShareSpec => ({
    id: "schools",
    title: `Schools in ${c.name}: average GCSE Attainment 8`,
    headline: s.att8 !== null && s.att8 !== undefined ? (isDistrict ? `${s.name || "County"} schools, serving ${c.name}` : `Schools in ${c.name}`) + `: average Attainment 8 of ${dp(s.att8)}` + (e.att8 !== null && e.att8 !== undefined ? `, England ${dp(e.att8)}` : "") : undefined,
    topic: "Councils · Schools",
    date: s.ks4Period ? "GCSE " + s.ks4Period : undefined,
    subtitle: `${isDistrict ? "Schools are run by the county council, so these are the figures for " + (s.name || "the county") + ". " : ""}${s.ks4Period ? "GCSE results " + s.ks4Period + "." : ""}`,
    figure: dp(s.att8),
    figureNote: [
      "England: " + dp(e.att8) + ".",
      s.em5 !== null ? `English and maths grade 5 or above: ${pc1(s.em5)} (England ${pc1(e.em5)}).` : "",
      s.ks2 !== null ? `Primary pupils meeting the expected standard: ${s.ks2.toFixed(0)}%${e.ks2 !== null && e.ks2 !== undefined ? " (England " + e.ks2.toFixed(0) + "%)" : ""}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    foot: "Source: Department for Education, Explore Education Statistics" + (s.ks4Period ? " · GCSE results " + s.ks4Period : "") + (isDistrict ? " · county figures" : ""),
  });
  if (s.ks4Schools !== null) rows.push({ label: "Secondary schools with GCSE results", value: whole(s.ks4Schools), eng: "" });

  return (
    <Section
      title="Schools"
      shareId="schools"
      share={specSchools}
      note={
        isDistrict
          ? "Schools are run by the county council, so these are the figures for " + (s.name || "the county") + ", compared with England."
          : "State-funded schools in " + (s.name || c.name) + ", compared with England."
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          label={"Average GCSE Attainment 8" + (s.ks4Period ? " " + s.ks4Period : "")}
          value={dp(s.att8)}
          sub={
            "England: " + dp(e.att8) + (diff(s.att8, e.att8) ? " (" + diff(s.att8, e.att8) + ")" : "") +
            (s.att8Prior !== null ? ". Year before: " + dp(s.att8Prior) : "")
          }
        />
        <Stat
          label="English and maths, grade 5 or above"
          value={pc1(s.em5)}
          sub={"England: " + pc1(e.em5) + (s.ks4Pupils !== null ? ". " + whole(s.ks4Pupils) + " pupils" : "")}
        />
        <Stat
          label={"Primary pupils meeting the expected standard" + (s.ks2Period ? " " + s.ks2Period : "")}
          value={s.ks2 !== null ? s.ks2.toFixed(0) + "%" : "n/a"}
          sub={"England: " + (e.ks2 !== null && e.ks2 !== undefined ? e.ks2.toFixed(0) + "%" : "n/a") + " (reading, writing and maths)"}
        />
      </div>

      {s.absence !== null && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Stat
            label={"Overall absence" + (s.absPeriod ? " " + s.absPeriod : "")}
            value={pc1(s.absence)}
            sub={"Share of school sessions missed. England: " + pc1(e.absence)}
          />
          <Stat
            label="Persistent absence"
            value={pc1(s.persistent)}
            sub={"Pupils missing 10% or more of sessions. England: " + pc1(e.persistent)}
          />
        </div>
      )}

      {rows.length > 0 && (
        <dl className="divide-y text-sm">
          {rows.map((r) => (
            <div key={r.label} className="flex items-baseline justify-between gap-3 py-2">
              <dt className="text-muted-foreground">{r.label}</dt>
              <dd className="tabular-nums text-foreground">
                {r.value}
                {r.eng ? <span className="ml-2 text-xs text-muted-foreground">England {r.eng}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <p className="text-xs text-muted-foreground">
        Attainment 8 is the average GCSE score across a pupil's best eight subjects. Progress 8 compares pupils with others who started secondary school with the same results, so 0 is average and a positive score means pupils make more progress than expected; the latest published Progress 8 figures are older than the other results{s.p8Period ? " (" + s.p8Period + ")" : ""}. Disadvantaged pupils are those who have been eligible for free school meals in the last six years or have been in care. Figures cover state-funded schools run by the education authority and exclude independent schools.
      </p>
      <SrcLink href={SRC_SCHOOLS} label="Department for Education, Explore Education Statistics" />
    </Section>
  );
}

// ---------- Budget Compared with What Was Spent (MHCLG RA budget vs RO outturn, 2025-26; sheet values in £ thousand) ----------
const SRC_BUDGET = "https://www.gov.uk/government/statistics/local-authority-revenue-expenditure-and-financing-england-2025-to-2026-individual-local-authority-data-outturn";
const SRC_BUDGET_RA = "https://www.gov.uk/government/statistics/local-authority-revenue-expenditure-and-financing-england-2025-to-2026-budget-individual-local-authority-data";
const BUDGET_KEYS = ["asc", "csc", "roads", "ph", "housing", "env", "plan", "culture", "central", "other"];
function budgetFigures(f: any) {
  const k = (x: string) => (toNum(f[x]) ?? 0) * 1000;
  const totB = k("totB"), totA = k("totA"), eduB = k("eduB"), eduA = k("eduA");
  const svc = BUDGET_KEYS.map((key) => ({ key, label: (SERVICES.find((s) => s.key === key) || { label: key }).label, b: k(key + "B"), a: k(key + "A") })).filter(
    (s) => s.b !== 0 || s.a !== 0,
  );
  return { status: String(f.status ?? "").trim(), totB, totA, eduB, eduA, exB: totB - eduB, exA: totA - eduA, resB: k("resB"), resA: k("resA"), svc };
}
function moreLess(d: number, base: number): string {
  const p = base > 0 ? " (" + ((Math.abs(d) / base) * 100).toFixed(1) + "%)" : "";
  if (Math.abs(d) < 500) return "the same as planned";
  return money(Math.abs(d)) + p + (d > 0 ? " more than planned" : " less than planned");
}
function reservesText(v: number): string {
  if (Math.abs(v) < 500) return "leave its reserves about the same";
  return v > 0 ? "add " + money(v) + " to its reserves" : "take " + money(-v) + " out of its reserves";
}
function BudgetSection({ c }: { c: C }) {
  const res = useRecords({ from: ds.budget, select: budgetSelect, count: 400 }) as any;
  useEffect(() => {
    if (res.hasNextPage && !res.isFetchingNextPage && res.fetchNextPage) res.fetchNextPage();
  }, [res.hasNextPage, res.isFetchingNextPage, res.data]);
  const all = useMemo(() => (res.data?.pages ?? []).flatMap((p: any) => p.items).map((it: any) => it.fields as any), [res.data]);
  const [open, setOpen] = useState<string | null>(null);
  const typical = useMemo(() => {
    const ps = all
      .map(budgetFigures)
      .filter((b: any) => (b.status === "Certified" || b.status === "Not yet certified") && b.exB > 0)
      .map((b: any) => ((b.exA - b.exB) / b.exB) * 100);
    return { med: median(ps), n: ps.length, over: ps.filter((p: number) => p > 0).length };
  }, [all]);
  const title = "Budget Compared with What Was Spent";
  const row = all.find((f: any) => String(f.code ?? "").trim() === c.code);
  if (!row) {
    if (!res.data) return (<Section title={title}><Skeleton className="h-24 w-full" /></Section>);
    return null;
  }
  const b = budgetFigures(row);
  if (b.status === "Outturn not received" || b.status === "Budget not available" || b.exB <= 0) {
    return (
      <Section title={title} note="What the council planned to spend in 2025-26, against what it actually spent.">
        <p className="text-sm text-muted-foreground">
          {b.status === "Budget not available" ? "This council's 2025-26 budget figures are not in the government's published data, so the two can't be compared." : "This council's 2025-26 spending figures had not reached the government in time for the first release, so the two can't be compared yet."}
        </p>
        <SrcLink href={SRC_BUDGET} label="MHCLG, local authority revenue expenditure and financing, 2025-26" />
      </Section>
    );
  }
  const d = b.exA - b.exB;
  const rows = b.svc;
  const resD = b.resA - b.resB;
  const spec = (): ShareSpec => ({
    id: "budget",
    title: `${c.name}: budget compared with what was spent, 2025-26`,
    headline: Math.abs(d) < 500 ? `${c.name} spent what it planned on services in 2025-26` : `${c.name} spent ${money(Math.abs(d))} ${d > 0 ? "more" : "less"} on services than it budgeted in 2025-26, not counting schools`,
    topic: "Councils · Budget",
    date: "2025-26",
    subtitle: `Budget ${money(b.exB)} · spent ${money(b.exA)}`,
    bars: rows
      .map((s) => ({ label: s.label, value: Math.abs(s.a - s.b), text: (s.a - s.b >= 0 ? "+" : "-") + money(Math.abs(s.a - s.b)) + (s.a - s.b >= 0 ? " over" : " under"), color: s.a - s.b >= 0 ? GREEN : SV.sageLight }))
      .sort((x, y) => y.value - x.value)
      .slice(0, 7),
    foot: "Source: MHCLG, revenue account budget and revenue outturn 2025-26 · first release",
  });
  return (
    <Section shareId="budget" share={spec} title={title} note="What the council planned to spend on services in 2025-26, set before the year began, against what it actually spent.">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Budget</p><p className="text-xl font-bold tabular-nums">{money(b.exB)}</p></div>
        <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Actually spent</p><p className="text-xl font-bold tabular-nums">{money(b.exA)}</p></div>
        <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Difference</p><p className="text-xl font-bold tabular-nums">{Math.abs(d) < 500 ? "None" : (d > 0 ? "+" : "-") + money(Math.abs(d))}</p><p className="text-xs text-muted-foreground">{b.exB > 0 ? ((d / b.exB) * 100).toFixed(1) + "% " + (d >= 0 ? "over" : "under") + " budget" : ""}</p></div>
      </div>
      <p className="text-sm text-muted-foreground">
        {c.name} spent {moreLess(d, b.exB)} on services, not counting schools.
        {typical.med !== null ? " Across " + typical.n + " councils in England, the typical council spent " + Math.abs(typical.med).toFixed(1) + "% " + (typical.med >= 0 ? "more" : "less") + " than planned, and " + typical.over + " spent more than planned." : ""}
      </p>
      <p className="-mt-2 text-xs text-muted-foreground">Tap a service to see the planned and actual figures.</p>
      <ul className="divide-y">
        {rows.map((s) => {
          const sd = s.a - s.b;
          const isOpen = open === s.key;
          return (
            <li key={s.key} className="py-2">
              <button type="button" onClick={() => setOpen((o) => (o === s.key ? null : s.key))} aria-expanded={isOpen} className="flex w-full items-baseline justify-between gap-3 text-left text-sm">
                <span className="flex items-center gap-1.5 text-foreground">{s.label}<ChevronDown className={"h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform " + (isOpen ? "rotate-180" : "")} /></span>
                <span className="tabular-nums font-semibold" style={{ color: Math.abs(sd) < 500 ? undefined : sd > 0 ? "var(--c-signal-text)" : GREEN }}>{Math.abs(sd) < 500 ? "As planned" : (sd > 0 ? "+" : "-") + money(Math.abs(sd))}</span>
              </button>
              {isOpen ? (
                <div className="mt-2 rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
                  <p><span className="font-semibold text-foreground">Planned {money(s.b)}, spent {money(s.a)}</span>{s.b > 0 && Math.abs(sd) >= 500 ? ", " + ((Math.abs(sd) / s.b) * 100).toFixed(1) + "% " + (sd > 0 ? "more" : "less") + " than planned." : "."}</p>
                  {SERVICE_INFO[s.key] ? <p className="mt-2">{SERVICE_INFO[s.key]}</p> : null}
                </div>
              ) : null}
            </li>
          );
        })}
        <li className="py-2">
          <button type="button" onClick={() => setOpen((o) => (o === "res" ? null : "res"))} aria-expanded={open === "res"} className="flex w-full items-baseline justify-between gap-3 text-left text-sm">
            <span className="flex items-center gap-1.5 text-foreground">Reserves<ChevronDown className={"h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform " + (open === "res" ? "rotate-180" : "")} /></span>
            <span className="tabular-nums font-semibold">{Math.abs(resD) < 500 ? "As planned" : (resD > 0 ? "+" : "-") + money(Math.abs(resD)) + " vs plan"}</span>
          </button>
          {open === "res" ? (
            <div className="mt-2 rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
              <p><span className="font-semibold text-foreground">The council planned to {reservesText(b.resB)}, and actually chose to {reservesText(b.resA)}.</span></p>
              <p className="mt-2">Reserves are money a council has set aside. Councils often use them to cover spending that comes in over budget. These figures are the council's general and earmarked reserves, not schools' or public health reserves.</p>
            </div>
          ) : null}
        </li>
      </ul>
      {b.eduB > 0 || b.eduA > 0 ? (
        <p className="text-xs text-muted-foreground">Schools are left out of the total because they are paid for mostly by a ring-fenced government grant. Education: planned {money(b.eduB)}, spent {money(b.eduA)}.</p>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Spending can differ from the budget because of extra government grants received during the year, as well as overspending or savings. Both figures are net spending after fees and charges. The 2025-26 spending figures are the government's first release and may be revised.
      </p>
      <p className="text-xs text-muted-foreground">The difference column for each service adds up to the total difference. Reserves are shown separately because they are not spending on services.</p>
      <SrcLink href={SRC_BUDGET_RA} label="MHCLG, revenue account budget 2025-26" />
      <SrcLink href={SRC_BUDGET} label="MHCLG, revenue outturn 2025-26 (first release)" />
    </Section>
  );
}

function Profile({ c, peers, onClear, crime, crimeLoading, jobs, jobsLoading, schools, schoolsEngland, schoolsLoading }: { c: C; peers: any; onClear: () => void; crime?: any; crimeLoading?: boolean; jobs?: any; jobsLoading?: boolean; schools?: any; schoolsEngland?: any; schoolsLoading?: boolean }) {
  const hasFin = !!c.total;
  const perRes = c.total && c.pop ? c.total / c.pop : null;
  const seats = PARTIES.map((p) => ({ ...p, n: c[p.key] || 0 })).filter((p) => p.n > 0).sort((a, b) => b.n - a.n);
  const seatSum = seats.reduce((s, p) => s + p.n, 0) || c.seatsTotal || 0;
  const mps = c.mps
    ? c.mps.split(";").map((s: string) => {
        const [name, con, party] = s.split("|").map((x) => x.trim());
        return { name, con, party };
      })
    : [];
  const partyShown = c.party === "Other" ? "Independents and others" : c.party;
  const noc = c.party === "No Overall Control";

  const services = SERVICES.map((s) => ({ ...s, v: c[s.key] as number | null })).filter((s) => s.v !== null && s.v !== 0);
  const positive = services.filter((s) => (s.v as number) > 0);
  const maxV = Math.max(1, ...positive.map((s) => s.v as number));
  const sumPos = positive.reduce((a, s) => a + (s.v as number), 0) || 1;

  const fund = [
    { label: "Council tax", v: c.fCt, color: "var(--c-ink)" },
    { label: "Business rates kept locally", v: c.fRates, color: "var(--c-ink)" },
    { label: "Revenue Support Grant", v: c.fRsg, color: "var(--c-s2)" },
  ].filter((f) => f.v !== null && f.v > 0);
  const fundTotal = fund.reduce((a, f) => a + f.v, 0) || 1;

  const resUp = c.resEnd !== null && c.resStart !== null ? c.resEnd - c.resStart : null;
  const [openSvc, setOpenSvc] = useState<string | null>(null);
  const [band, setBand] = useState("D");
  const BANDS: [string, number, string][] = [["A", 6 / 9, "up to £40,000"], ["B", 7 / 9, "£40,001 to £52,000"], ["C", 8 / 9, "£52,001 to £68,000"], ["D", 1, "£68,001 to £88,000"], ["E", 11 / 9, "£88,001 to £120,000"], ["F", 13 / 9, "£120,001 to £160,000"], ["G", 15 / 9, "£160,001 to £320,000"], ["H", 18 / 9, "over £320,000"]];
  const bandRow = BANDS.find((b) => b[0] === band) ?? BANDS[3];
  const typeLabel = (() => {
    const t = c.type || "council";
    const p = t.endsWith("y") ? t.slice(0, -1) + "ies" : t + "s";
    return /^London/.test(p) ? p : p.charAt(0).toLowerCase() + p.slice(1);
  })();
  const cmpRows: { label: string; here: number | null; typ: number | null; fmt: (n: number) => string; note: string; pts?: boolean }[] = [
    { label: "Band D council tax", here: c.bandTotal, typ: peers?.bandTotal ?? null, fmt: (n) => pounds(n), note: c.type === "County council" ? "The county council's share of an average Band D bill" : "Total bill for an average Band D home" },
    { label: "Net spend on services per resident", here: perRes, typ: peers?.perResident ?? null, fmt: (n) => "£" + whole(n), note: "Day-to-day spending after fees and charges" },
    { label: "Council tax share of funding", here: peers?.ctShareOf ? peers.ctShareOf(c) : null, typ: peers?.ctShare ?? null, fmt: (n) => n.toFixed(1) + "%", note: "Of council tax, business rates and Revenue Support Grant", pts: true },
    { label: "Reserves per resident", here: c.resEnd !== null && c.pop ? c.resEnd / c.pop : null, typ: peers?.resPer ?? null, fmt: (n) => "£" + whole(n), note: "Money set aside at the end of the year" },
    { label: "Interest paid, as a share of spending", here: c.interest !== null && c.total ? (c.interest / c.total) * 100 : null, typ: peers?.interestShare ?? null, fmt: (n) => n.toFixed(1) + "%", note: "Cost of past borrowing", pts: true },
  ].filter((r) => r.here !== null && r.typ !== null);
  const yr = marchYear(c.finYear);
  const oldYear = c.finYear && c.finYear !== "2025-26";

  // ---------- what each card's share image shows (always names this council) ----------
  const FIN_SRC = "Source: MHCLG, local authority revenue expenditure and financing";
  const runHead = partyShown ? (noc ? `${c.name} is under no overall control` + (c.largest ? `; the largest party is ${c.largest}` : "") : `${c.name} is run by ${partyShown}`) : undefined;
  const specRunBy = (): ShareSpec => ({
    id: "run-by",
    title: `Who runs ${c.name}`,
    headline: runHead,
    topic: "Councils · Who runs it",
    date: c.compYear ? "Elections to " + c.compYear : undefined,
    subtitle: c.compYear ? `Seats after the elections to ${c.compYear}` : undefined,
    figure: partyShown || "n/a",
    figureNote: noc && c.largest ? "Largest party: " + c.largest + "." : c.seatsTotal ? c.seatsTotal + " seats." : undefined,
    foot: "Source: Open Council Data UK" + (c.compYear ? " · seats after the elections to " + c.compYear : ""),
  });
  const specTaxRaised = (): ShareSpec => ({
    id: "council-tax-raised",
    title: `${c.name}: council tax raised`,
    headline: c.taxRaised !== null ? `${c.name} raised ${money(c.taxRaised)} in council tax` + (c.taxYear ? ` in ${c.taxYear}` : "") : undefined,
    topic: "Councils · Council tax",
    date: c.taxYear || undefined,
    subtitle: c.taxYear || undefined,
    figure: c.taxRaised !== null ? money(c.taxRaised) : "n/a",
    figureNote: c.taxRaised !== null && c.pop ? "£" + whole(c.taxRaised / c.pop) + " per resident." : undefined,
    foot: "Source: MHCLG, council tax statistics" + (c.taxYear ? " · " + c.taxYear : ""),
  });
  const specSpent = (): ShareSpec => ({
    id: "spent-on-services",
    title: `${c.name}: actually spent on services`,
    headline: hasFin ? `${c.name} spent ${money(c.total)} on services` + (c.finYear ? ` in ${c.finYear}` : "") : undefined,
    topic: "Councils · Spending",
    date: c.finYear || undefined,
    subtitle: c.finYear || undefined,
    figure: hasFin ? money(c.total) : "Not published",
    figureNote: perRes ? "£" + whole(perRes) + " per resident" + (peers && peers.perResident ? " (typical: £" + whole(peers.perResident) + ")" : "") + "." : undefined,
    foot: FIN_SRC,
  });
  const specResidents = (): ShareSpec => ({
    id: "residents",
    title: `${c.name}: residents`,
    subtitle: c.popYear ? "Mid-" + c.popYear + " estimate" : undefined,
    headline: c.pop ? `${c.name} has ${whole(c.pop)} residents` : undefined,
    topic: "Councils · People",
    date: c.popYear ? "Mid-" + c.popYear : undefined,
    figure: whole(c.pop),
    foot: "Source: ONS population estimates" + (c.popYear ? " · mid-" + c.popYear + " estimate" : ""),
  });
  const specCompare = (): ShareSpec => shareFitBars({
    id: "compare",
    title: `How ${c.name} compares`,
    headline: cmpRows.length ? `${c.name}: ${cmpRows[0].label.charAt(0).toLowerCase() + cmpRows[0].label.slice(1)} ${cmpRows[0].fmt(cmpRows[0].here as number)}, typical ${cmpRows[0].fmt(cmpRows[0].typ as number)}` : undefined,
    topic: "Councils · Compared",
    date: c.finYear || undefined,
    subtitle: `Against the typical figure for the ${peers ? peers.n : ""} ${typeLabel} in England`,
    bars: cmpRows.map((r) => ({ label: r.label, value: r.typ ? (r.here as number) / (r.typ as number) : 0, text: `${r.fmt(r.here as number)} (typical ${r.fmt(r.typ as number)})` })),
    foot: "Source: MHCLG, council spending and council tax statistics · bar length is each figure relative to the typical council",
  });
  const specSeats = (): ShareSpec =>
    seatSum > 0
      ? {
          id: "who-represents-you",
          title: `Who runs ${c.name}: ${partyShown || "n/a"}`,
          headline: runHead,
          topic: "Councils · Who runs it",
          date: c.compYear ? "Elections to " + c.compYear : undefined,
          subtitle: seatSum + " seats",
          bars: seats.map((p) => ({ label: p.label, value: p.n, text: String(p.n), color: p.color })),
          foot: "Source: Open Council Data UK" + (c.compYear ? " · seats after the elections to " + c.compYear : ""),
        }
      : { ...specRunBy(), id: "who-represents-you" };
  const specSpend = (): ShareSpec => {
    const rows = positive.slice().sort((a, b) => (b.v as number) - (a.v as number));
    const share = (v: number) => ((v / sumPos) * 100).toFixed(0) + "%";
    return shareFoldBars(
      {
        id: "spending",
        title: `What ${c.name} actually spent, ${c.finYear}`,
        headline: rows.length > 1 ? `${rows[0].label} is ${c.name}'s largest service spend, at ${share(rows[0].v as number)}` : undefined,
        topic: "Councils · Spending",
        date: c.finYear || undefined,
        subtitle: `Net spending on each service, from the final accounts. Total: ${money(sumPos)}`,
        bars: rows.map((s) => ({ label: s.label, value: s.v as number, text: `${money(s.v)} (${share(s.v as number)})` })),
        foot: FIN_SRC + " · " + c.finYear + " · actual net spending",
      },
      (rest) => {
        const v = rest.reduce((a, b) => a + b.value, 0);
        return { label: "Other services (" + rest.length + ")", value: v, text: `${money(v)} (${share(v)})` };
      },
    );
  };
  const specFund = (): ShareSpec => ({
    id: "funding",
    title: `Where ${c.name}'s money comes from, ${c.finYear}`,
    headline: fund.length > 1 ? ((t) => `${t.label} paid for ${((t.v / fundTotal) * 100).toFixed(0)}% of ${c.name}'s own budget`)(fund.reduce((a, f) => (f.v > a.v ? f : a))) : undefined,
    topic: "Councils · Funding",
    date: c.finYear || undefined,
    subtitle: `The council's own budget, ${money(c.nre)} net`,
    bars: fund.map((f) => ({ label: f.label, value: f.v, text: `${money(f.v)} (${((f.v / fundTotal) * 100).toFixed(0)}%)`, color: f.color })),
    foot: FIN_SRC + " · " + c.finYear + " · shares are of these three sources only",
  });
  const specTax = (): ShareSpec => ({
    id: "council-tax",
    title: `${c.name}: average Band ${band} council tax${c.taxYear ? ", " + c.taxYear : ""}`,
    headline: c.bandTotal !== null ? `Average Band ${band} council tax in ${c.name}: ${pounds(c.bandTotal * bandRow[1])} a year` : undefined,
    topic: "Councils · Council tax",
    date: c.taxYear || undefined,
    change: c.bandChange !== null ? (c.bandChange > 0 ? "▲ " : c.bandChange < 0 ? "▼ " : "• ") + Math.abs(c.bandChange).toFixed(1) + "% in the council's own share" : undefined,
    subtitle: `Average bill for a Band ${band} home (${bandRow[2]} in 1991 values)${c.type === "County council" ? ", county council share only" : ""}. Discounts are not included.`,
    figure: c.bandTotal !== null ? pounds(c.bandTotal * bandRow[1]) : "n/a",
    figureNote: `A year. Total Band D bill: ${pounds(c.bandTotal)}.${c.bandChange !== null ? ` Change in this council's own share: ${(c.bandChange > 0 ? "+" : "") + c.bandChange.toFixed(1)}%.` : ""}`,
    foot: "Source: MHCLG, council tax levels set by local authorities in England" + (c.taxYear ? " · " + c.taxYear : "") + " · discounts not included",
  });
  const specReserves = (): ShareSpec => ({
    id: "reserves",
    title: `${c.name}: reserves at ${yr}`,
    headline: c.resEnd !== null ? `${c.name} held ${money(c.resEnd)} in reserves at ${yr}` : undefined,
    topic: "Councils · Reserves",
    date: c.finYear || undefined,
    change: resUp !== null ? (resUp >= 0 ? "▲ " : "▼ ") + money(Math.abs(resUp)) + " over the year" : undefined,
    subtitle: "Money the council has set aside, and what it paid in interest on its borrowing.",
    figure: money(c.resEnd),
    figureNote: [
      c.resEnd !== null && c.pop ? "£" + whole(c.resEnd / c.pop) + " per resident." : "",
      c.interest !== null ? `Interest paid ${c.finYear}: ${money(c.interest)}${c.total && c.interest ? " (" + pct((c.interest / c.total) * 100, 1) + " of net service spend)" : ""}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    foot: FIN_SRC,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">{c.name}</h3>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {c.type}
              {c.region ? ", " + c.region : ""}
            </span>
            {c.county && <span>Part of {c.county} County Council area</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs text-muted-foreground hover:bg-muted"
          >
            <X className="h-3 w-3" /> Choose Another Council
          </button>
        </div>
      </div>

      {typeNote(c) && (
        <div className="flex gap-2 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{typeNote(c)}</p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          shareId="run-by"
          share={specRunBy}
          label="Run by"
          value={partyShown || "n/a"}
          sub={noc && c.largest ? "Largest party: " + c.largest : c.seatsTotal ? c.seatsTotal + " seats" : undefined}
        />
        <Stat
          shareId="council-tax-raised"
          share={specTaxRaised}
          label={"Council tax raised " + (c.taxYear || "")}
          value={c.taxRaised !== null ? money(c.taxRaised) : "n/a"}
          sub={c.taxRaised !== null && c.pop ? "£" + whole(c.taxRaised / c.pop) + " per resident. Find your own bill below" : "Find your own bill below"}
        />
        <Stat
          shareId="spent-on-services"
          share={specSpent}
          label={hasFin ? "Actually spent on services " + c.finYear : "Spent on services"}
          value={hasFin ? money(c.total) : "Not published"}
          sub={
            perRes
              ? "£" + whole(perRes) + " per resident" + (peers && peers.perResident ? " (typical: £" + whole(peers.perResident) + ")" : "")
              : hasFin
              ? undefined
              : "This council has not yet published its accounts"
          }
        />
        <Stat shareId="residents" share={specResidents} label="Residents" value={whole(c.pop)} sub={c.popYear ? "Mid-" + c.popYear + " estimate" : undefined} />
      </div>

      {cmpRows.length > 0 && peers ? (
        <Section
          shareId="compare"
          share={specCompare}
          title={"How " + c.name + " Compares"}
          note={"Against the typical (middle) figure for the " + peers.n + " " + typeLabel + " in England, so like is compared with like."}
          src={{ href: SRC_FIN, label: "MHCLG, local authority revenue expenditure and financing; council tax statistics" }}
        >
          <ul className="divide-y">
            {cmpRows.map((r) => {
              const d = r.pts ? (r.here as number) - (r.typ as number) : r.typ ? ((r.here as number) / (r.typ as number) - 1) * 100 : null;
              const unit = r.pts ? (Math.abs(d ?? 0) >= 1.5 ? " points " : " point ") : "% ";
              const max = Math.max(r.here as number, r.typ as number) || 1;
              return (
                <li key={r.label} className="py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
                    <span className="font-medium text-foreground">{r.label}</span>
                    <span className="tabular-nums">
                      <span className="font-semibold text-foreground">{r.fmt(r.here as number)}</span>
                      <span className="ml-2 text-xs text-muted-foreground">typical {r.fmt(r.typ as number)}{d !== null && Math.abs(d) >= 0.5 ? " · " + Math.abs(d).toFixed(r.pts && Math.abs(d) < 10 ? 1 : 0) + unit + (d > 0 ? "higher" : "lower") : " · about the same"}</span>
                    </span>
                  </div>
                  <div className="relative mt-1.5 h-2.5 w-full rounded-full bg-muted">
                    <div className="h-2.5 rounded-full bg-primary" style={{ width: Math.min(100, ((r.here as number) / max) * 100) + "%" }} />
                    <div className="absolute top-[-3px] h-[16px] w-[2px] bg-foreground/70" style={{ left: Math.min(100, ((r.typ as number) / max) * 100) + "%" }} title="Typical" />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{r.note}</p>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">The dark tick marks the typical council of this type. Higher or lower is not good or bad in itself: it depends on local needs, choices and how services are organised.</p>
        </Section>
      ) : null}

      <Section shareId="who-represents-you" share={specSeats} title="Who Represents You" note="The party running the council, and your MP in Parliament.">
        <div className="grid gap-6 md:grid-cols-2 md:divide-x">
        <div className="min-w-0 space-y-3 md:pr-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Who runs the council</p>
            <p className="mt-1 text-xl font-bold text-foreground">{partyShown || "n/a"}</p>
            <p className="text-xs text-muted-foreground">{noc && c.largest ? "Largest party: " + c.largest + ". " : ""}{c.compYear ? "Seats after the elections to " + c.compYear + ". A party needs more than half the seats to control a council." : ""}</p>
          </div>
          {seatSum > 0 ? (
            <div className="space-y-3">
              <div className="flex h-4 w-full overflow-hidden rounded-full bg-muted">
                {seats.map((p) => (
                  <div key={p.key} style={{ width: (p.n / seatSum) * 100 + "%", backgroundColor: p.color }} title={p.label + " " + p.n} />
                ))}
              </div>
              <ul className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                {seats.map((p) => (
                  <li key={p.key} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-foreground">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                      {p.label}
                    </span>
                    <span className="tabular-nums text-muted-foreground">{p.n}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                {noc
                  ? "No party has a majority, so the council is run by a coalition, a minority administration or by agreement between parties."
                  : (partyShown === "Independents and others" ? "Independents and smaller parties hold a majority of the seats between them." : partyShown + " holds a majority of the seats.")}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Seat numbers are not available for this council.</p>
          )}
        </div>
        <div className="min-w-0 space-y-3 md:pl-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{mps.length > 1 ? "Your MPs" : "Your MP"}</p>
            {mps.length > 1 ? <p className="text-xs text-muted-foreground">This council covers more than one parliamentary constituency.</p> : null}
          </div>
          {mps.length > 0 ? (
            <ul className="divide-y">
              {mps.map((m: any, i: number) => (
                <li key={i}>
                  <a href={"/your-mp?con=" + encodeURIComponent(m.con || "")} className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm no-underline hover:bg-muted/60">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.con} · <span className="underline underline-offset-2">votes, election result and interests</span></p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: partyColor(m.party || "") }} />
                      {m.party}
                      <span aria-hidden="true" className="ml-1 text-base leading-none">›</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">MPs for this council are not available.</p>
          )}
          <p className="text-xs text-muted-foreground">
            Constituencies are matched to councils by ward, using the Office for National Statistics lookup. Some constituencies cover only part of a council.
          </p>
          <a href="/mp-financial-interests-disclosures-page" className="text-xs font-medium underline underline-offset-2">See what MPs have declared</a>
        </div>
        </div>
      </Section>

      {hasFin ? (
        <>
          {oldYear && (
            <div className="flex gap-2 rounded-xl bg-[var(--c-raised)] p-3 text-sm text-[var(--c-signal-text)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                This council has not yet published its 2025-26 accounts, so spending figures are for {c.finYear}, the latest available.
              </p>
            </div>
          )}

          <Section
            shareId="spending"
            share={specSpend}
            title="What the Council Actually Spent"
            note={"Actual net spending on each service in " + c.finYear + ", from the council's final accounts, after fees, charges and other income. Services this council does not run are left out."}
          >
            <div className="flex gap-2 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                These are <span className="font-semibold text-foreground">actual spending</span> figures (what was spent), not the budget the council planned at the start of the year. The budget is compared with actual spending further down.
              </p>
            </div>
            <p className="-mt-2 text-xs text-muted-foreground">Tap a service to see what it covers and how it compares.</p>
            <ul className="space-y-3">
              {positive.map((s) => (
                <li key={s.key}>
                  <button type="button" onClick={() => setOpenSvc((o) => (o === s.key ? null : s.key))} aria-expanded={openSvc === s.key} className="block w-full text-left">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="flex items-center gap-1.5 text-foreground">{s.label}<ChevronDown className={"h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform " + (openSvc === s.key ? "rotate-180" : "")} /></span>
                    <span className="tabular-nums font-semibold text-foreground">
                      {money(s.v)}
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        {(((s.v as number) / sumPos) * 100).toFixed(0)}%{c.pop ? " · £" + whole((s.v as number) / c.pop) + " per resident" : ""}
                      </span>
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 w-full rounded-full bg-muted">
                    <div className="h-2.5 rounded-full" style={{ width: ((s.v as number) / maxV) * 100 + "%", backgroundColor: s.color }} />
                  </div>
                  </button>
                  {openSvc === s.key ? (
                    <div className="mt-2 rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
                      <p>{SERVICE_INFO[s.key]}</p>
                      {c.pop && peers?.svc?.[s.key] ? (
                        <p className="mt-2">
                          <span className="font-semibold text-foreground">£{whole((s.v as number) / c.pop)} per resident here</span>, against a typical £{whole(peers.svc[s.key] as number)} for {typeLabel} that spend on this service.
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
            <div className="flex items-baseline justify-between gap-3 border-t pt-3 text-sm font-semibold">
              <span>Total of these services</span>
              <span className="tabular-nums">{money(sumPos)}{c.pop ? <span className="ml-2 text-xs font-normal text-muted-foreground">£{whole(sumPos / c.pop)} per resident</span> : null}</span>
            </div>
            {Math.abs(sumPos - (c.total || 0)) > 50000 ? (
              <p className="text-xs text-muted-foreground">After the lines that earn more than they cost, net spend on services is {money(c.total)}.</p>
            ) : null}
            {services.some((s) => (s.v as number) < 0) && (
              <p className="text-xs text-muted-foreground">
                A few lines are left out because the income they earn is larger than their running costs.
              </p>
            )}
            {c.edu > 0 && (
              <p className="text-xs text-muted-foreground">
                Education spending is mostly the schools budget, which comes from a ring-fenced government grant rather than from council tax.
              </p>
            )}
            <SrcLink href={SRC_FIN} label={"MHCLG, local authority revenue expenditure and financing, " + c.finYear} />
          </Section>

          <BudgetSection c={c} />

          <div className="grid gap-6 lg:grid-cols-2">
            <Section
              shareId="funding"
              share={specFund}
              title="Where the Money Comes From"
              note={"How the council's own budget (" + money(c.nre) + " net) was paid for in " + c.finYear + "."}
            >
              {fund.length > 0 ? (
                <ul className="space-y-3">
                  {fund.map((f) => (
                    <li key={f.label}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="text-foreground">{f.label}</span>
                        <span className="tabular-nums font-semibold text-foreground">
                          {money(f.v)}
                          <span className="ml-2 text-xs font-normal text-muted-foreground">{((f.v / fundTotal) * 100).toFixed(0)}%</span>
                        </span>
                      </div>
                      <div className="mt-1 h-2.5 w-full rounded-full bg-muted">
                        <div className="h-2.5 rounded-full" style={{ width: (f.v / fundTotal) * 100 + "%", backgroundColor: f.color }} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Funding detail is not available for this council.</p>
              )}
              {c.grants > 0 && (
                <p className="text-xs text-muted-foreground">
                  In addition, the council received {money(c.grants)} of government grants earmarked for specific services such as schools and public health.
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                The shares are of these three sources only. Money moved into or out of reserves means they do not always add up exactly to the budget.
              </p>
              <SrcLink href={SRC_FIN} label="MHCLG, local authority revenue expenditure and financing" />
            </Section>

            <Section shareId="council-tax" share={specTax} title="Council tax" note={"What households pay in " + (c.taxYear || "the year") + ". Pick your band to see the average bill for your home."}>
              <div className="rounded-xl bg-muted/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Find your bill</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {BANDS.map((b) => (
                    <button key={b[0]} type="button" onClick={() => setBand(b[0])} aria-pressed={band === b[0]} className={"h-9 w-9 rounded-full border text-sm font-semibold transition-colors " + (band === b[0] ? "border-foreground bg-foreground text-background" : "bg-card text-muted-foreground hover:text-foreground")}>
                      {b[0]}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-3xl font-bold tabular-nums text-foreground">{c.bandTotal !== null ? pounds(c.bandTotal * bandRow[1]) : "n/a"}<span className="ml-2 text-sm font-normal text-muted-foreground">a year</span></p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Average bill for a Band {band} home ({bandRow[2]} in 1991 values){c.type === "County council" ? ", county council share only" : ""}. Discounts such as the 25% single-person discount are not included. Not sure of your band?{" "}
                  <a href="https://www.gov.uk/council-tax-bands" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Check it on GOV.UK</a>.
                </p>
              </div>
              <p className="text-sm font-semibold text-foreground">Band D breakdown <span className="font-normal text-muted-foreground">(the standard used to compare areas)</span></p>
              <dl className="divide-y text-sm">
                <div className="flex justify-between gap-3 py-2">
                  <dt className="text-muted-foreground">Total Band D bill{c.type === "County council" ? " (this council only)" : ""}</dt>
                  <dd className="font-semibold tabular-nums text-foreground">{pounds(c.bandTotal)}</dd>
                </div>
                {c.type !== "County council" && c.bandOwn !== null && (
                  <div className="flex justify-between gap-3 py-2">
                    <dt className="text-muted-foreground">of which this council{c.county ? " (the district)" : ""}</dt>
                    <dd className="tabular-nums text-foreground">{pounds(c.bandOwn)}</dd>
                  </div>
                )}
                {c.bandCounty !== null && (
                  <div className="flex justify-between gap-3 py-2">
                    <dt className="text-muted-foreground">of which {c.county} County Council</dt>
                    <dd className="tabular-nums text-foreground">{pounds(c.bandCounty)}</dd>
                  </div>
                )}
                {c.bandAsc !== null && (
                  <div className="flex justify-between gap-3 py-2">
                    <dt className="text-muted-foreground">of which the adult social care charge</dt>
                    <dd className="tabular-nums text-foreground">{pounds(c.bandAsc)}</dd>
                  </div>
                )}
                {(() => {
                  const r = peers && peers.riseOf ? peers.riseOf(c) : null;
                  const v = r !== null ? r : c.bandChange;
                  if (v === null || v === undefined) return null;
                  return (
                    <>
                      <div className="flex justify-between gap-3 py-2">
                        <dt className="text-muted-foreground">Rise in this council's own share{c.taxYear ? `, ${c.taxYear}` : ""}</dt>
                        <dd className="font-semibold tabular-nums text-foreground">{(v > 0 ? "+" : "") + v.toFixed(1)}%</dd>
                      </div>
                      {peers && peers.riseAvg !== null ? (
                        <div className="flex justify-between gap-3 py-2">
                          <dt className="text-muted-foreground">
                            Average for all {peers.riseN} {peers.riseLabel} in England{" "}
                            <a href="#council-tax-by-party" onClick={(e) => { const el = (() => { let f: any = null; const walk = (r: any) => { r.querySelectorAll("*").forEach((x: any) => { if (x.shadowRoot) walk(x.shadowRoot); if (!f && x.id === "council-tax-by-party") f = x; }); }; walk(document); return f; })(); if (el) { e.preventDefault(); el.scrollIntoView({ behavior: "smooth", block: "start" }); } }} className="whitespace-nowrap font-medium text-[var(--c-ink)] underline underline-offset-2">See rises by party</a>
                          </dt>
                          <dd className="tabular-nums text-foreground">{(peers.riseAvg > 0 ? "+" : "") + peers.riseAvg.toFixed(1)}%</dd>
                        </div>
                      ) : null}
                    </>
                  );
                })()}
                {c.taxRaised !== null && (
                  <div className="flex justify-between gap-3 py-2">
                    <dt className="text-muted-foreground">Raised this year by the council</dt>
                    <dd className="tabular-nums text-foreground">{money(c.taxRaised)}</dd>
                  </div>
                )}
              </dl>
              <p className="text-xs text-muted-foreground">
                The total is the average across the council's area and includes the county, police, fire and any combined authority share, plus parish councils where they exist. Your own bill depends on your property's band.
              </p>
              <SrcLink href={SRC_CTAX} label="MHCLG, council tax levels set by local authorities in England" />
            </Section>
          </div>

          <Section
            shareId="reserves"
            share={specReserves}
            title="Reserves and Debt"
            note="Money the council has set aside, and what it paid in interest on its borrowing."
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label={"Reserves at " + yr} value={money(c.resEnd)} sub={resUp !== null ? (resUp >= 0 ? "Up " : "Down ") + money(Math.abs(resUp)) + " over the year" : undefined} />
              <Stat label={"Interest paid " + c.finYear} value={money(c.interest)} sub={c.total && c.interest ? pct((c.interest / c.total) * 100, 1) + " of net service spend" : undefined} />
              <Stat label="Reserves per resident" value={c.resEnd !== null && c.pop ? "£" + whole(c.resEnd / c.pop) : "n/a"} sub="Earmarked and unallocated reserves" />
            </div>
            <SrcLink href={SRC_FIN} label="MHCLG, local authority revenue expenditure and financing" />
          </Section>
        </>
      ) : (
        <div className="flex gap-2 rounded-xl bg-[var(--c-raised)] p-3 text-sm text-[var(--c-signal-text)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            This council has not yet published accounts in the Government's dataset, so its spending and funding are not shown. The council tax, party and MP details above are complete.
          </p>
        </div>
      )}

      <CrimeSection c={c} crime={crime} loading={!!crimeLoading} />

      <JobsSection c={c} jobs={jobs} loading={!!jobsLoading} />

      <SchoolsSection c={c} s={schools} eng={schoolsEngland} loading={!!schoolsLoading} />

      <p className="text-xs text-muted-foreground max-w-3xl">
        Sources: Ministry of Housing, Communities and Local Government, Local authority revenue expenditure and financing (spending, funding and reserves) and Council Tax levels set by local authorities in England (council tax); Open Council Data UK (seats by party); Home Office police recorded crime, published by the Office for National Statistics (crime); Office for National Statistics via Nomis (claimant count, Annual Population Survey, Annual Survey of Hours and Earnings); Department for Education, Explore Education Statistics (school results, absence and pupil numbers); Office for National Statistics (population and the ward to constituency lookup); MP names from the House of Commons register. Contains public sector information licensed under the Open Government Licence v3.0.
      </p>
      <p className="text-xs text-muted-foreground max-w-3xl">
        Words on this page, explained in the <a href="/glossary" className="underline underline-offset-2 hover:text-foreground">Glossary</a>: <a href="/glossary#no-overall-control" className="underline underline-offset-2 hover:text-foreground">no overall control</a>{" · "}<a href="/glossary#council-tax-band" className="underline underline-offset-2 hover:text-foreground">council tax bands</a>{" · "}<a href="/glossary#financial-year" className="underline underline-offset-2 hover:text-foreground">financial year</a>{" · "}<a href="/glossary#recorded-crime" className="underline underline-offset-2 hover:text-foreground">police recorded crime</a>{" · "}<a href="/glossary#claimant-count" className="underline underline-offset-2 hover:text-foreground">Claimant Count</a>{" · "}<a href="/glossary#median" className="underline underline-offset-2 hover:text-foreground">median</a>.
      </p>
    </div>
  );
}
