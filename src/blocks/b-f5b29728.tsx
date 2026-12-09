import { datasource, useRecords, q } from "@/lib/datasource";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ChevronDown, ExternalLink, Mail, Link2, Loader2, Share2, Image as ImageIcon } from "lucide-react";

const ds = datasource.define({ mps: "mps", ipsa: "ipsa", meta: "meta", councils: "councils" });
const mpSelect = q.select({
  name: "MP Name",
  con: "Constituency",
  party: "Party",
  earn: "Employment & Earnings (£)",
  don: "Donations & Support (£)",
  gifts: "Gifts & Hospitality (£)",
  total: "Total Declared Value (£)",
  years: "Years Served",
  charity: "Donated to Charity",
});
const ipsaSelect = q.select({ mid: "Member ID", name: "MP", con: "Constituency", staff: "Staffing", office: "Office", acc: "Accommodation", travel: "Travel", other: "Other", total: "Total", isNew: "New 2024" });
const metaSelect = q.select({ key: "Key", value: "Value", note: "Note" });
const councilSelect = q.select({
  code: "ONS Code",
  name: "Council",
  type: "Type",
  region: "Region",
  control: "Party Control",
  largest: "Largest Party",
  seats: "Seats Total",
  compYear: "Composition Year",
  mps: "MPs",
  pop: "Population",
  taxYear: "Tax Year",
  bandD: "Band D Bill Total",
  own: "Band D Council Own",
  countyShare: "Band D County Share",
  chg: "Band D Own Change %",
  reserves: "Reserves End",
  nre: "Net Revenue Expenditure",
  finYear: "Finance Year",
});

const GREEN = "var(--c-ink)";

// ---------- The Civic 10DS card look (as on the Immigration page) ----------
const MINT = "var(--c-s3)";
const C10_CSS = ".c10-strip .text-muted-foreground{color:var(--c-comp) !important}.c10-strip a{color:var(--c-comp);text-decoration:underline;text-underline-offset:2px}.c10-strip a:hover{color:var(--c-card)}.c10-strip p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";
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
const MEMBERS = "https://members-api.parliament.uk/api";
const VOTES = "https://commonsvotes-api.parliament.uk/data";
const PC_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

const nf = (d = 0) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
const gbp = (v: number) => "£" + nf(0).format(Math.round(v));
const gbpShort = (v: number) => (Math.abs(v) >= 1e9 ? "£" + nf(2).format(v / 1e9) + "bn" : Math.abs(v) >= 1e6 ? "£" + nf(1).format(v / 1e6) + "m" : gbp(v));
const norm = (s: unknown) => String(s ?? "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "").replace(/^the/, "");
function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}
const fmtDate = (s: string) => {
  const d = new Date(s);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};
const cleanPc = (s: string) => {
  const t = s.toUpperCase().replace(/\s+/g, "");
  return t.length > 3 ? t.slice(0, -3) + " " + t.slice(-3) : t;
};

function useAll(query: any) {
  const { data, status, hasNextPage, fetchNextPage, isFetchingNextPage } = query;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, data]);
  const rows = useMemo(() => (data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any), [data]);
  return { rows, ready: status === "success" && !hasNextPage };
}

async function getJson(url: string): Promise<any> {
  const r = await fetch(url);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

type Place = { postcode: string; ward: string; district: string; county: string; districtCode: string; countyCode: string; country: string };
type Mp = { id: number; name: string; party: string; colour: string; since: string };
type Election = { title: string; date: string; result: string; electorate: number; turnout: number; majority: number; candidates: { name: string; party: string; colour: string; votes: number; share: number; change: string }[] };
type Vote = { id: number; title: string; date: string; aye: boolean; ayes: number; noes: number };
type Result = { conId: number; conName: string; place: Place | null; mp: Mp | null; email: string; election: Election | null; votes: Vote[] | null };
type Choice = { conId: number; conName: string; mpName: string };

// ---------- Share a card: a branded image (design v2) drawn from the same figures, or a link to the card ----------
type ShareBar = { label: string; value: number; text: string; hi?: boolean; color?: string };
type ShareSpec = {
  id: string;
  title: string;
  headline?: string;
  topic?: string;
  date?: string;
  subtitle?: string;
  bars?: ShareBar[];
  table?: { head: string[]; rows: string[][]; hi?: number; align?: ("left" | "right")[] };
  foot: string;
  url?: string;
};
const SV = { green: "#0B5D3B", sage: "#5E9479", tint: "#E3EEE8", ink: "#1F2421", muted: "#5F635E", grid: "#E6E4DD", bg: "#FBFAF7", foot: "#EFEDE6" };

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
  ctx.fillText(sFit(ctx, (spec.topic || "Find Your MP").toUpperCase(), R - L - m - 18 - dateW), L + m + 18, eyeY + 1);
  if ("letterSpacing" in anyCtx) anyCtx.letterSpacing = "0px";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 ${hSize}px ${F}`;
  // first number in the headline is picked out in yellow; everything else stays white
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
  const f = String(spec.foot || "");
  const fi = f.indexOf(" · ");
  const src = fi > 0 ? f.slice(0, fi) : f;
  const st = fi > 0 ? f.slice(fi + 3) : "";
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
  if (spec.table && spec.table.rows.length) {
    // ---- table ----
    const t = spec.table;
    const cols = t.head.length;
    const hasHead = t.head.some((h) => h);
    const rows = t.rows.slice(0, Math.max(1, Math.floor((bottom - top) / 44) - (hasHead ? 1 : 0)));
    const rh = Math.min(56, (bottom - top) / (rows.length + (hasHead ? 1 : 0)));
    ctx.font = `500 22px ${F}`;
    const cw = new Array(cols).fill(0).map((_, ci) => Math.max(ctx.measureText(t.head[ci] || "").width, ...rows.map((r) => ctx.measureText(r[ci] || "").width)) + 36);
    const tot = cw.reduce((a, b) => a + b, 0);
    if (tot > R - L) cw[0] = Math.max(200, cw[0] - (tot - (R - L)));
    else cw[0] += R - L - tot;
    const al = (ci: number) => (t.align && t.align[ci]) || (ci === 0 ? "left" : "right");
    const colX = (ci: number) => {
      const x = L + cw.slice(0, ci).reduce((a, b) => a + b, 0);
      return al(ci) === "left" ? x : x + cw[ci] - 12;
    };
    ctx.textBaseline = "middle";
    if (hasHead) {
      ctx.font = `700 19px ${F}`;
      ctx.fillStyle = SV.muted;
      t.head.forEach((h, ci) => {
        ctx.textAlign = al(ci) as CanvasTextAlign;
        ctx.fillText(sFit(ctx, h.toUpperCase(), cw[ci] - 16), colX(ci), top + rh / 2);
      });
    }
    rows.forEach((r, ri) => {
      const y = top + (ri + (hasHead ? 1 : 0)) * rh;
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
    const n = Math.max(1, Math.min(spec.bars.length, Math.floor((bottom - top) / 24)));
    const bars = spec.bars.slice(0, n);
    const fs = n > 8 ? 20 : 22;
    const max = Math.max(1e-9, ...bars.map((b) => Math.abs(b.value)));
    const anyHi = bars.some((b) => b.hi);
    const rowH = (bottom - top) / bars.length;
    ctx.font = `700 ${fs}px ${F}`;
    const valW = Math.max(...bars.map((b) => ctx.measureText(b.text).width)) + 18;
    const longest = Math.max(...bars.map((b) => ctx.measureText(b.label).width));
    const lw = Math.min(460, longest + 24);
    const bx = L + lw;
    const bwMax = R - bx - valW;
    const bh = Math.max(12, Math.min(30, rowH * 0.6));
    bars.forEach((b, i) => {
      const cy = top + i * rowH + rowH / 2;
      ctx.textBaseline = "middle";
      ctx.textAlign = "right";
      ctx.fillStyle = SV.ink;
      ctx.font = `${b.hi ? 700 : 500} ${fs}px ${F}`;
      ctx.fillText(sFit(ctx, b.label, lw - 16), bx - 16, cy + 1);
      const w = Math.max(b.value ? 6 : 0, (Math.abs(b.value) / max) * bwMax);
      if (w > 0) {
        ctx.fillStyle = b.color || (!anyHi || b.hi ? SV.green : SV.sage);
        sRound(ctx, bx, cy - bh / 2, w, bh, 5);
        ctx.fill();
      }
      ctx.textAlign = "left";
      ctx.fillStyle = SV.ink;
      ctx.font = `700 ${fs}px ${F}`;
      ctx.fillText(b.text, bx + w + 12, cy + 1);
    });
    ctx.textBaseline = "alphabetic";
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
  const linkFor = (sp: ShareSpec) => sp.url || window.location.origin + window.location.pathname + "?ref=share#" + sp.id;
  async function shareImage() {
    setOpen(false);
    const sp = spec();
    try {
      const blob = await renderShare(sp);
      const file = new File([blob], `civic10ds-${sp.id}.png`, { type: "image/png" });
      const nav: any = navigator;
      if (nav.canShare && nav.canShare({ files: [file] })) {
        try {
          await nav.share({ files: [file], title: sp.headline || sp.title, text: (sp.headline || sp.title) + "\n" + linkFor(sp) });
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
    const u = linkFor(spec());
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

function Expand({ head, children, open, onToggle }: { head: React.ReactNode; children: React.ReactNode; open: boolean; onToggle: () => void }) {
  return (
    <div className="border-b last:border-0">
      <button type="button" onClick={onToggle} aria-expanded={open} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-muted/60">
        <div className="min-w-0 flex-1">{head}</div>
        <ChevronDown className={"h-4 w-4 shrink-0 text-muted-foreground transition-transform " + (open ? "rotate-180" : "")} />
      </button>
      {open ? <div className="mb-3 rounded-lg border-l-4 bg-muted/40 px-3 py-2.5 text-[13px] leading-relaxed" style={{ borderLeftColor: GREEN }}>{children}</div> : null}
    </div>
  );
}

function Card({ title, children, foot, share, sid }: { title: string; children: React.ReactNode; foot?: React.ReactNode; share?: () => ShareSpec; sid?: string }) {
  return (
    <div id={sid} data-share-id={sid} className="flex min-w-0 flex-col rounded-[22px] border bg-card p-5 text-card-foreground shadow-sm" style={{ borderTop: "4px solid " + GREEN, scrollMarginTop: 80 }}>
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        {share ? <div className="-my-2 -mr-2"><ShareMenu spec={share} /></div> : null}
      </div>
      <div className="mt-2 flex-1">{children}</div>
      {foot ? <div className="mt-3 text-[11px] leading-relaxed text-muted-foreground">{foot}</div> : null}
      <BrandStrip pad="p5s" />
    </div>
  );
}

const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
    {children}
  </a>
);

// Newsletter sign-up, the same MailerLite form as the other pages' newsletter block
const NL_ACTION = "https://assets.mailerlite.com/jsonp/2739248/forms/202235841859290675/subscribe";
const NL_TOPICS = [
  { id: "202235725602620663", label: "Small boats" },
  { id: "202235734956967803", label: "Economy & Budget" },
  { id: "202235757442631333", label: "NHS" },
  { id: "202235767333848656", label: "Tax & Spending" },
];
function NewsletterBox() {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const submitted = useRef(false);
  return (
    <div className="rounded-[22px] border bg-card p-5 shadow-sm md:p-7">
      <div className="grid gap-6 md:grid-cols-5 md:gap-10">
        <div className="md:col-span-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Newsletter</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Know What Happened in the UK This Week</h2>
          <p className="mt-2 text-muted-foreground">
            Get one email a week with the official figures that changed, in plain English, each with its source. Independent, with no political spin. Unsubscribe any time.
          </p>
        </div>
        <div className="md:col-span-3">
          {state === "done" ? (
            <div className="rounded-xl border bg-muted/40 p-4">
              <p className="font-semibold">Thank you!</p>
              <p className="mt-1 text-sm text-muted-foreground">Check your inbox and click the link to confirm your sign-up. If it doesn't arrive in a few minutes, look in your spam folder.</p>
            </div>
          ) : (
            <form
              action={NL_ACTION}
              method="post"
              target="ml_hidden_frame_mp"
              className="space-y-4"
              onSubmit={() => {
                submitted.current = true;
                setState("sending");
              }}
            >
              <div className="flex flex-col gap-3 sm:flex-row">
                <label htmlFor="nl-email-mp" className="sr-only">Email address</label>
                <input id="nl-email-mp" type="email" name="fields[email]" required autoComplete="email" placeholder="Your email address" className="h-11 w-full flex-1 rounded-lg border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary" />
                <button type="submit" disabled={state === "sending"} className="h-11 shrink-0 rounded-lg bg-[var(--c-ink)] px-6 text-base font-semibold text-white hover:opacity-90 disabled:opacity-60">
                  {state === "sending" ? "Sending..." : "Subscribe"}
                </button>
              </div>
              <fieldset>
                <legend className="text-sm font-medium">Topics you most want (optional)</legend>
                <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 lg:grid-cols-3 xl:grid-cols-4">
                  {NL_TOPICS.map((t) => (
                    <label key={t.id} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input type="checkbox" name="groups[]" value={t.id} className="h-4 w-4 accent-[var(--c-ink)]" />
                      {t.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <input type="hidden" name="ml-submit" value="1" />
              <input type="hidden" name="anticsrf" value="true" />
              <p className="text-xs text-muted-foreground">
                We use MailerLite to send the email. You'll get a confirmation email first, and your email address and chosen topics are kept until you unsubscribe. See our{" "}
                <a href="/privacy-policy" className="underline">Privacy Policy</a>.
              </p>
            </form>
          )}
        </div>
      </div>
      <iframe
        name="ml_hidden_frame_mp"
        title="Sign-up submission"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onLoad={() => {
          if (submitted.current) setState("done");
        }}
      />
    </div>
  );
}

export default function Block() {
  const mpQ = useAll(useRecords({ from: ds.mps, select: mpSelect, count: 100 }));
  const ipsaQ = useAll(useRecords({ from: ds.ipsa, select: ipsaSelect, count: 100 }));
  const metaQ = useAll(useRecords({ from: ds.meta, select: metaSelect, count: 50 }));
  const cQ = useAll(useRecords({ from: ds.councils, select: councilSelect, count: 100 }));

  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [example, setExample] = useState(false);
  const tog = (k: string) => setOpen((o) => (o === k ? null : k));

  const meta = useMemo(() => {
    const m: Record<string, string> = {};
    metaQ.rows.forEach((r: any) => (m[String(r.key ?? "").trim()] = String(r.value ?? "")));
    return m;
  }, [metaQ.rows]);

  async function load(conId: number, place: Place | null, isExample = false) {
    setExample(isExample);
    setBusy(true);
    setError("");
    setChoices(null);
    try {
      const con = await getJson(MEMBERS + "/Location/Constituency/" + conId);
      const cv = con?.value;
      if (!cv) throw new Error("not found");
      const mv = cv.currentRepresentation?.member?.value;
      const mp: Mp | null = mv
        ? {
            id: mv.id,
            name: mv.nameDisplayAs,
            party: mv.latestParty?.name ?? "",
            colour: mv.latestParty?.backgroundColour ? "#" + mv.latestParty.backgroundColour : "var(--c-muted)",
            since: mv.latestHouseMembership?.membershipStartDate ?? "",
          }
        : null;
      const [contact, el, votes] = await Promise.all([
        mp ? getJson(MEMBERS + "/Members/" + mp.id + "/Contact").catch(() => null) : Promise.resolve(null),
        getJson(MEMBERS + "/Location/Constituency/" + conId + "/ElectionResult/Latest").catch(() => null),
        mp ? getJson(VOTES + "/divisions.json/membervoting?queryParameters.memberId=" + mp.id + "&queryParameters.take=8").catch(() => null) : Promise.resolve(null),
      ]);
      const email = (contact?.value ?? []).map((c: any) => c.email).find((e: any) => e) ?? "";
      const ev = el?.value;
      const election: Election | null = ev
        ? {
            title: /^\d{4}-\d{2}-\d{2}\s+/.test(String(ev.electionTitle ?? "")) ? String(ev.electionTitle).replace(/^\d{4}-\d{2}-\d{2}\s+/, "").replace(/By-election/i, "by-election") + ", " + fmtDate(ev.electionDate) : ev.electionTitle,
            date: ev.electionDate,
            result: ev.result,
            electorate: ev.electorate,
            turnout: ev.turnout,
            majority: ev.majority,
            candidates: (ev.candidates ?? [])
              .slice()
              .sort((a: any, b: any) => a.rankOrder - b.rankOrder)
              .map((c: any) => ({ name: String(c.name ?? "").replace(/^([^,]+),\s*(.+)$/, "$2 $1"), party: c.party?.name ?? "", colour: c.party?.backgroundColour ? "#" + c.party.backgroundColour : "var(--c-muted)", votes: c.votes, share: c.voteShare * 100, change: c.resultChange ?? "" })),
          }
        : null;
      const vl: Vote[] | null = Array.isArray(votes)
        ? votes.map((v: any) => ({ id: v.PublishedDivision?.DivisionId, title: v.PublishedDivision?.Title ?? "", date: v.PublishedDivision?.Date ?? "", aye: !!v.MemberVotedAye, ayes: v.PublishedDivision?.AyeCount ?? 0, noes: v.PublishedDivision?.NoCount ?? 0 }))
        : null;
      setRes({ conId, conName: cv.name, place, mp, email, election, votes: vl });
      setOpen(null);
      if (!isExample) try {
        const u = new URL(window.location.href);
        u.searchParams.delete("pc");
        u.searchParams.delete("c");
        u.searchParams.delete("con");
        // Never put the postcode in the address bar (it could reach analytics); the constituency is enough to share
        u.searchParams.set("c", String(conId));
        window.history.replaceState(null, "", u.toString());
      } catch {}
    } catch (e) {
      setError("Sorry, UK Parliament's data service didn't respond. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  async function findCon(name: string): Promise<number | null> {
    const s = await getJson(MEMBERS + "/Location/Constituency/Search?searchText=" + encodeURIComponent(name) + "&take=20");
    const items = (s?.items ?? []).map((i: any) => i.value).filter((v: any) => !v.endDate);
    const exact = items.find((v: any) => norm(v.name) === norm(name));
    return exact ? exact.id : items.length ? items[0].id : null;
  }

  async function run(raw: string) {
    const text = raw.trim();
    if (!text) return;
    setBusy(true);
    setError("");
    setChoices(null);
    try {
      if (PC_RE.test(text)) {
        const pc = cleanPc(text);
        const p = await getJson("https://api.postcodes.io/postcodes/" + encodeURIComponent(pc));
        const r = p?.result;
        if (!r) {
          setError("We couldn't find the postcode " + pc + ". Please check it and try again.");
          setRes(null);
          return;
        }
        const conName = r.parliamentary_constituency_2024 || r.parliamentary_constituency;
        const place: Place = {
          postcode: r.postcode,
          ward: r.admin_ward ?? "",
          district: r.admin_district ?? "",
          county: r.admin_county ?? "",
          districtCode: r.codes?.admin_district ?? "",
          countyCode: r.codes?.admin_county ?? "",
          country: r.country ?? "",
        };
        const id = conName ? await findCon(conName) : null;
        if (!id) {
          setError("We found " + pc + " but couldn't match it to a constituency.");
          return;
        }
        await load(id, place);
        return;
      }
      if (text.length < 3) {
        setError("Please type a full postcode, or at least three letters of a constituency or MP's name.");
        return;
      }
      const [cs, ms] = await Promise.all([
        getJson(MEMBERS + "/Location/Constituency/Search?searchText=" + encodeURIComponent(text) + "&take=10").catch(() => null),
        getJson(MEMBERS + "/Members/Search?Name=" + encodeURIComponent(text) + "&House=1&IsCurrentMember=true&take=10").catch(() => null),
      ]);
      const list: Choice[] = [];
      const seen = new Set<number>();
      (ms?.items ?? []).forEach((i: any) => {
        const v = i.value;
        const id = v.latestHouseMembership?.membershipFromId;
        if (id && !seen.has(id)) {
          seen.add(id);
          list.push({ conId: id, conName: v.latestHouseMembership.membershipFrom, mpName: v.nameDisplayAs });
        }
      });
      (cs?.items ?? []).forEach((i: any) => {
        const v = i.value;
        if (v.endDate || seen.has(v.id)) return;
        seen.add(v.id);
        list.push({ conId: v.id, conName: v.name, mpName: v.currentRepresentation?.member?.value?.nameDisplayAs ?? "" });
      });
      if (!list.length) {
        setError("No current constituency or MP matches \"" + text + "\". Try a postcode instead.");
        setRes(null);
        return;
      }
      if (list.length === 1) {
        await load(list[0].conId, null);
        return;
      }
      setChoices(list);
      setRes(null);
    } catch (e) {
      setError("Sorry, the lookup didn't respond. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  // Open a shared link: ?pc=SW1A0AA or ?c=<constituency id>
  useEffect(() => {
    try {
      if (!(window as any).__c10q) document.title = "Find Your MP | Civic 10DS";
    } catch {}
    try {
      const sp = new URLSearchParams(window.location.search);
      const pc = sp.get("pc");
      const c = sp.get("c");
      const con = sp.get("con") || ((window as any).__c10q || {}).con;
      if (con) {
        findCon(con)
          .then((id) => (id ? load(id, null) : load(4165, null, true)))
          .catch(() => load(4165, null, true));
      } else if (pc) {
        run(pc);
      } else if (c && /^\d+$/.test(c)) load(Number(c), null);
      // No search yet: show the Prime Minister's constituency (Makerfield, Andy Burnham) as a worked example
      else load(4165, null, true);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dossier = useMemo(() => (res ? mpQ.rows.find((r: any) => norm(r.con) === norm(res.conName)) : null), [res, mpQ.rows]);
  const ipsa = useMemo(() => (res && res.mp ? ipsaQ.rows.find((r: any) => toNum(r.mid) === Number(res.mp!.id)) ?? null : null), [res, ipsaQ.rows]);
  const ipsaIsNew = !!ipsa && String(ipsa.isNew || "").trim() === "Yes";
  // Middle total among comparable MPs: those first elected in July 2024 (about 9 months of costs) or those returning
  const ipsaMedian = useMemo(() => {
    if (!ipsa || !ipsaQ.ready) return null;
    const grp = ipsaQ.rows
      .filter((r: any) => (String(r.isNew || "").trim() === "Yes") === ipsaIsNew)
      .map((r: any) => toNum(r.total))
      .filter((n: any) => n !== null) as number[];
    if (!grp.length) return null;
    grp.sort((a, b) => a - b);
    const m = Math.floor(grp.length / 2);
    return grp.length % 2 ? grp[m] : Math.round((grp[m - 1] + grp[m]) / 2);
  }, [ipsa, ipsaIsNew, ipsaQ.rows, ipsaQ.ready]);
  const ipsaGroup = ipsaIsNew ? "MPs who started in July 2024" : "MPs who were sitting MPs before the July 2024 election";
  const IPSA_URL = "https://www.theipsa.org.uk/mp-staffing-business-costs/annual-publications";
  const councils = useMemo(() => {
    if (!res) return [] as any[];
    const rows = cQ.rows;
    if (res.place) {
      const out: any[] = [];
      const d = rows.find((r: any) => String(r.code ?? "").trim() === res.place!.districtCode);
      const c = rows.find((r: any) => String(r.code ?? "").trim() === res.place!.countyCode);
      if (d) out.push(d);
      if (c && c !== d) out.push(c);
      return out;
    }
    const key = norm(res.conName);
    return rows.filter((r: any) => String(r.mps ?? "").split(";").some((m: string) => norm((m.split("|")[1] ?? "").trim()) === key)).slice(0, 4);
  }, [res, cQ.rows]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(res ? window.location.origin + "/your-mp?c=" + res.conId : window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", window.location.href);
    }
  };

  const el = res?.election;
  const interestRows = dossier
    ? [
        { k: "earn", label: "Outside earnings", v: toNum(dossier.earn) ?? 0, what: "Money the MP has declared for work outside Parliament, such as a second job, speeches, writing or media work. It does not include their MP's salary." },
        { k: "don", label: "Donations and support", v: toNum(dossier.don) ?? 0, what: "Money or help given to support the MP's political activities, such as staff, office costs or an all-party group's secretariat. It is not personal income." },
        { k: "gifts", label: "Gifts and hospitality", v: toNum(dossier.gifts) ?? 0, what: "Gifts, tickets, meals, events and paid-for travel the MP has declared, including visits abroad paid for by others." },
      ]
    : [];
  const charity = dossier ? toNum(dossier.charity) ?? 0 : 0;
  const ipsaYear = meta["IPSA Year"] || "2024-25";

  // ---------- what each card's share image shows (factual only; the same figures as the card) ----------
  const cardUrl = (id: string) => (res ? window.location.origin + "/your-mp?c=" + res.conId + "&ref=share#" + id : undefined);
  const mpName = res?.mp ? res.mp.name : "";
  const turnoutTxt = el && el.electorate ? nf(1).format((el.turnout / el.electorate) * 100) + "%" : "—";
  const specMp = (): ShareSpec => ({
    id: "mp",
    url: cardUrl("mp"),
    title: res ? res.conName + ": who represents it" : "Find Your MP",
    headline: res && res.mp ? res.mp.name + " is the MP for " + res.conName : res ? res.conName + " has no MP at the moment" : undefined,
    date: res?.mp?.since ? "MP since " + fmtDate(res.mp.since) : undefined,
    table: res
      ? {
          head: ["", ""],
          rows: [
            ["Party", res.mp ? res.mp.party : "—"],
            ...(el ? [["Elected at", el.title], ["Majority", nf(0).format(el.majority) + " votes"], ["Turnout", turnoutTxt]] : []),
            ...(dossier ? [["Declared on the register", gbp(toNum(dossier.total) ?? 0)]] : []),
          ],
          align: ["left", "right"],
        }
      : undefined,
    foot: "Source: UK Parliament · Members API, election results and Register of Members' Financial Interests",
  });
  const specElection = (): ShareSpec => ({
    id: "election",
    url: cardUrl("election"),
    title: "How the seat was won",
    headline: el && el.candidates[0] && res ? el.candidates[0].name + " won " + res.conName + " with " + nf(1).format(el.candidates[0].share) + "% of the vote, a majority of " + nf(0).format(el.majority) : undefined,
    date: el ? el.title : undefined,
    subtitle: "Share of the vote · turnout " + turnoutTxt,
    bars: el ? el.candidates.slice(0, 8).map((c, i) => ({ label: c.name + " (" + c.party + ")", value: c.share, text: nf(1).format(c.share) + "%", hi: i === 0, color: c.colour })) : [],
    foot: "Source: UK Parliament · Election results",
  });
  const specVotes = (): ShareSpec => ({
    id: "votes",
    url: cardUrl("votes"),
    title: "Latest Commons votes",
    headline: "How " + mpName + " voted in the latest Commons votes",
    date: res && res.votes && res.votes[0] ? fmtDate(res.votes[0].date) : undefined,
    table: {
      head: ["Vote", "Date", "Voted"],
      rows: (res?.votes ?? []).slice(0, 6).map((v) => [v.title, fmtDate(v.date), v.aye ? "Aye" : "No"]),
      align: ["left", "right", "right"],
    },
    foot: "Source: UK Parliament · Commons Votes · only recorded votes are listed",
  });
  const specDeclared = (): ShareSpec => ({
    id: "declared",
    url: cardUrl("declared"),
    title: "What " + mpName + " has declared",
    headline: mpName + " has declared " + gbp(dossier ? toNum(dossier.total) ?? 0 : 0) + " on the register of MPs' financial interests",
    subtitle: "Amounts on the MP's current register entries",
    bars: interestRows.map((r) => ({ label: r.label, value: r.v, text: gbp(r.v) })),
    foot: "Source: UK Parliament · Register of Members' Financial Interests, as declared, not audited",
  });
  const specCosts = (): ShareSpec => ({
    id: "costs",
    url: cardUrl("costs"),
    title: "Office, staff and travel costs, " + ipsaYear,
    headline: mpName + "'s office, staff and travel costs were " + gbp(ipsa ? toNum(ipsa.total) ?? 0 : 0) + " in " + ipsaYear + (ipsaIsNew ? " (from July 2024)" : ""),
    date: ipsaYear,
    bars: ipsa
      ? [
          { label: "Staff pay", value: toNum(ipsa.staff) ?? 0, text: gbp(toNum(ipsa.staff) ?? 0) },
          { label: "Office costs", value: toNum(ipsa.office) ?? 0, text: gbp(toNum(ipsa.office) ?? 0) },
          { label: "Accommodation", value: toNum(ipsa.acc) ?? 0, text: gbp(toNum(ipsa.acc) ?? 0) },
          { label: "Travel", value: toNum(ipsa.travel) ?? 0, text: gbp(toNum(ipsa.travel) ?? 0) },
          ...((toNum(ipsa.other) ?? 0) > 0 ? [{ label: "Other costs", value: toNum(ipsa.other) ?? 0, text: gbp(toNum(ipsa.other) ?? 0) }] : []),
        ]
      : [],
    foot: "Source: IPSA · MPs' business costs " + ipsaYear + ", not the MP's pay",
  });
  const specCouncil = (): ShareSpec => ({
    id: "council",
    url: cardUrl("council"),
    title: (res ? res.conName : "") + ": the council",
    headline: councils.map((c: any) => c.name + " is " + (c.control === "No overall control" ? "under no overall control" : "run by " + c.control)).join("; "),
    table: {
      head: ["", ...councils.map((c: any) => String(c.name))],
      rows: [
        ["Who runs it", ...councils.map((c: any) => String(c.control || "—"))],
        ["Band D council tax", ...councils.map((c: any) => (toNum(c.bandD) !== null ? gbp(toNum(c.bandD) as number) + (/county council/i.test(String(c.type ?? "")) ? " (its share)" : "") : "—"))],
        ["Day-to-day spending", ...councils.map((c: any) => (toNum(c.nre) !== null ? gbpShort(toNum(c.nre) as number) : "—"))],
      ],
      align: ["left", ...councils.map(() => "right" as const)],
    },
    foot: "Source: MHCLG · council tax and revenue outturn statistics",
  });

  // A shared link (#election etc.) scrolls to that card once it has loaded
  const rootRef = useRef<HTMLDivElement>(null);
  const [jumped, setJumped] = useState(false);
  useEffect(() => {
    if (jumped || !res) return;
    const id = decodeURIComponent((window.location.hash || "").slice(1));
    if (!id || !/^[a-z-]+$/.test(id)) return;
    const t = setTimeout(() => {
      const elx = rootRef.current?.querySelector("#" + id) as HTMLElement | null;
      if (elx) {
        elx.scrollIntoView({ behavior: "smooth", block: "start" });
        elx.style.outline = "3px solid " + GREEN;
        elx.style.outlineOffset = "4px";
        setTimeout(() => {
          elx.style.outline = "";
        }, 3000);
      }
      setJumped(true);
    }, 900);
    return () => clearTimeout(t);
  }, [res, jumped, dossier, councils.length]);

  return (
    <div ref={rootRef} className="container py-8 md:py-10">
      <div className="content space-y-8">
        <div className="space-y-1">
          <style>{C10_CSS}</style>
          <Eyebrow>Your MP</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">Find Your MP</h1>
          <p className="max-w-3xl text-muted-foreground">Search your postcode to see who represents you in Parliament, how the seat was won, how they have voted lately, what they have declared and the figures for your council. Covers every constituency in the UK.</p>
        </div>
        <div className="rounded-[22px] border-2 border-primary/40 bg-card p-4 shadow-sm md:p-5">
          <p className="mb-2 text-sm font-semibold text-foreground md:text-base">Find Your MP</p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(input);
            }}
          >
            <label htmlFor="mp-search" className="sr-only">Postcode, constituency or MP name</label>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input
                id="mp-search"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your postcode, e.g. SW1A 0AA"
                autoComplete="postal-code"
                className="h-14 w-full rounded-xl border bg-background pl-11 pr-3 text-base outline-none focus:border-[var(--c-ink)] focus:ring-2 focus:ring-[var(--c-ink)]/20 md:text-lg"
              />
            </div>
            <button type="submit" disabled={busy} className="inline-flex h-14 shrink-0 items-center gap-2 rounded-xl px-5 text-base font-semibold text-white disabled:opacity-70" style={{ backgroundColor: GREEN }}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
              <span>Find</span>
            </button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">Type a postcode and press Find. You can also type a constituency or an MP's name. Your postcode is looked up with postcodes.io (ONS data) and is not stored by Civic 10DS.</p>
          {error ? <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm">{error}</p> : null}
        </div>

        {choices ? (
          <div className="max-w-3xl rounded-[22px] border bg-card p-5 shadow-sm">
            <p className="text-sm font-medium">Which one did you mean?</p>
            <div className="mt-2 divide-y">
              {choices.map((c) => (
                <button key={c.conId} type="button" onClick={() => load(c.conId, null)} className="-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left text-sm hover:bg-muted/60">
                  <span className="min-w-0">
                    <span className="font-medium">{c.conName}</span>
                    {c.mpName ? <span className="text-muted-foreground"> · {c.mpName}</span> : null}
                  </span>
                  <ChevronDown className="h-4 w-4 -rotate-90 text-muted-foreground" />
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {res ? (
          <div className="space-y-6">
            {example ? (
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider" style={{ backgroundColor: "var(--c-raised)", color: "var(--c-ink)" }}>Example</span>
                Below is Makerfield, the Prime Minister's constituency, to show what you'll see. Use the search box above for your own MP.
              </p>
            ) : null}
            <div id="mp" data-share-id="mp" className="flex flex-col rounded-[22px] border bg-card p-5 shadow-sm md:p-6" style={{ borderTop: "4px solid " + GREEN, scrollMarginTop: 80 }}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {res.place ? res.place.postcode + " · " : ""}{example ? "Constituency" : "Your constituency"}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight">{res.conName}</h2>
                  {res.place ? (
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {[res.place.ward, res.place.district, res.place.county].filter(Boolean).join(", ")}
                      {res.place.country ? " · " + res.place.country : ""}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={copyLink} className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-muted">
                    <Link2 className="h-3.5 w-3.5" /> {copied ? "Link copied" : "Copy link"}
                  </button>
                  <ShareMenu spec={specMp} />
                </div>
              </div>
              {res.mp ? (
                <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t pt-5">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{example ? "MP" : "Your MP"}</p>
                    <p className="text-3xl font-bold leading-tight tracking-tight">{res.mp.name}</p>
                    <p className="mt-1 flex items-center gap-2 text-sm">
                      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: res.mp.colour }} />
                      <span className="font-medium">{res.mp.party}</span>
                      {res.mp.since ? <span className="text-muted-foreground">· MP since {fmtDate(res.mp.since)}</span> : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {res.email ? (
                      <a href={"mailto:" + res.email} className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white" style={{ backgroundColor: GREEN }}>
                        <Mail className="h-4 w-4" /> {example ? "Email This MP" : "Email your MP"}
                      </a>
                    ) : null}
                    <a href={"https://members.parliament.uk/member/" + res.mp.id + "/contact"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-muted">
                      Parliament profile <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">This seat has no MP at the moment (for example, during a by-election).</p>
              )}
              <BrandStrip pad="p5" />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {el ? (
                <Card
                  sid="election"
                  share={specElection}
                  title={"How the seat was won · " + el.title}
                  foot={
                    <span>
                      Source: <A href={"https://members.parliament.uk/constituency/" + res.conId + "/overview"}>UK Parliament election results</A>. Tap a candidate for their votes.
                    </span>
                  }
                >
                  <div className="flex flex-wrap gap-x-6 gap-y-2">
                    <div>
                      <p className="text-2xl font-bold tabular-nums">{nf(0).format(el.majority)}</p>
                      <p className="text-xs text-muted-foreground">majority (votes ahead of second place)</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold tabular-nums">{el.electorate ? nf(1).format((el.turnout / el.electorate) * 100) + "%" : "—"}</p>
                      <p className="text-xs text-muted-foreground">turnout, {nf(0).format(el.turnout)} of {nf(0).format(el.electorate)} voters</p>
                    </div>
                  </div>
                  <div className="mt-4">
                    {el.candidates.map((c, i) => (
                      <Expand
                        key={c.name + i}
                        open={open === "cand" + i}
                        onToggle={() => tog("cand" + i)}
                        head={
                          <div>
                            <div className="flex items-baseline justify-between gap-3 text-sm">
                              <span className="min-w-0 truncate">
                                <span className="font-medium">{c.name}</span> <span className="text-muted-foreground">· {c.party}</span>
                              </span>
                              <span className="shrink-0 font-semibold tabular-nums">{nf(1).format(c.share)}%</span>
                            </div>
                            <div className="mt-1.5 h-2 rounded-full bg-muted">
                              <div className="h-2 rounded-full" style={{ width: Math.max(1, c.share) + "%", backgroundColor: c.colour }} />
                            </div>
                          </div>
                        }
                      >
                        {nf(0).format(c.votes)} votes, {nf(1).format(c.share)}% of the votes cast{i === 0 ? ", elected" : ""}.
                        {c.change && !isNaN(Number(c.change)) && Number(c.change) !== 0 ? " Vote share " + (Number(c.change) > 0 ? "up " : "down ") + nf(1).format(Math.abs(Number(c.change))) + " percentage points since the previous general election." : ""}
                      </Expand>
                    ))}
                  </div>
                </Card>
              ) : null}

              {res.votes ? (
                <Card
                  sid="votes"
                  share={res.votes.length ? specVotes : undefined}
                  title="Latest votes cast in the Commons"
                  foot={
                    <span>
                      Source: <A href="https://votes.parliament.uk/votes/commons">UK Parliament Commons Votes</A>. Only recorded votes are listed. MPs miss votes for many reasons, such as being a minister abroad or being paired with an MP from another party.
                    </span>
                  }
                >
                  {res.votes.length ? (
                    res.votes.map((v, i) => (
                      <Expand
                        key={v.id ?? i}
                        open={open === "vote" + i}
                        onToggle={() => tog("vote" + i)}
                        head={
                          <div className="flex items-start justify-between gap-3 text-sm">
                            <span className="min-w-0">
                              <span className="line-clamp-2 font-medium">{v.title}</span>
                              <span className="text-xs text-muted-foreground">{fmtDate(v.date)}</span>
                            </span>
                            <span className={"shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold " + (v.aye ? "bg-emerald-50 text-emerald-800" : "bg-stone-100 text-stone-700")}>{v.aye ? "Aye" : "No"}</span>
                          </div>
                        }
                      >
                        {res.mp ? res.mp.name : "The MP"} voted {v.aye ? "Aye (for)" : "No (against)"}. The House voted {nf(0).format(v.ayes)} Ayes to {nf(0).format(v.noes)} Noes, so the motion was {v.ayes > v.noes ? "agreed" : "not agreed"}.{" "}
                        {v.id ? <A href={"https://votes.parliament.uk/Votes/Commons/Division/" + v.id}>See the full division</A> : null}
                      </Expand>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">No recorded votes found yet.</p>
                  )}
                </Card>
              ) : null}

              <Card
                sid="declared"
                share={dossier ? specDeclared : undefined}
                title={example ? "What this MP has declared" : "What your MP has declared"}
                foot={
                  <span>
                    Source: <A href={res.mp ? "https://members.parliament.uk/member/" + res.mp.id + "/registeredinterests" : "https://www.parliament.uk/mps-lords-and-offices/standards-and-financial-interests/parliamentary-commissioner-for-standards/registers-of-interests/"}>UK Parliament Register of Members' Financial Interests</A>. Sums of the amounts on the MP's current register entries, which can span several years; as declared, not audited. <a href="/mp-financial-interests-disclosures-page" className="underline underline-offset-2 hover:text-foreground">Compare every MP</a>.
                  </span>
                }
              >
                {dossier ? (
                  <>
                    <p className="text-3xl font-bold tabular-nums">{gbp(toNum(dossier.total) ?? 0)}</p>
                    <p className="text-xs text-muted-foreground">
                      total declared{toNum(dossier.years) !== null ? " · " + nf(1).format(toNum(dossier.years) as number) + " years as an MP in total" : ""}
                    </p>
                    <div className="mt-3">
                      {interestRows.map((r) => (
                        <Expand
                          key={r.k}
                          open={open === r.k}
                          onToggle={() => tog(r.k)}
                          head={
                            <div className="flex items-baseline justify-between gap-3 text-sm">
                              <span className="font-medium">{r.label}</span>
                              <span className="font-semibold tabular-nums">{gbp(r.v)}</span>
                            </div>
                          }
                        >
                          {r.what}
                          {r.k === "earn" && charity > 0 ? " The MP has marked " + gbp(charity) + " of this as donated to charity." : ""}
                        </Expand>
                      ))}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">Every MP is also paid a basic salary of £98,599 (IPSA, from 1 April 2026), which is not part of the register.</p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">{mpQ.ready ? "We don't have register figures for this MP yet." : "Loading…"}</p>
                )}
              </Card>

              {ipsa ? (
              <Card
                sid="costs"
                share={specCosts}
                title={"Office, staff and travel costs · " + ipsaYear}
                foot={
                  <span>
                    Source: <A href={IPSA_URL}>IPSA, MPs' staffing and business costs, total spend {ipsaYear}</A>. What IPSA paid between April 2024 and March 2025 to run the MP's office. It is not the MP's pay.
                  </span>
                }
              >
                {ipsa ? (
                  <>
                    <p className="text-3xl font-bold tabular-nums">{gbp(toNum(ipsa.total) ?? 0)}</p>
                    <p className="text-xs text-muted-foreground">
                      total paid by IPSA in {ipsaYear}, including staff pay{ipsaIsNew ? ", from July 2024, when the MP started" : ""}
                    </p>
                    {ipsaMedian ? (
                      <p className="mt-1 text-xs text-muted-foreground">For comparison, the middle total for {ipsaGroup} was {gbp(ipsaMedian)}.</p>
                    ) : null}
                    <div className="mt-3">
                      {[
                        { k: "staff", label: "Staff pay", v: toNum(ipsa.staff) ?? 0, what: "Pay for the people who work for the MP in Westminster and in the constituency, such as caseworkers and researchers. For most MPs this is the largest cost." },
                        { k: "office", label: "Office costs", v: toNum(ipsa.office) ?? 0, what: "Running the MP's office: rent for a constituency office, utilities, equipment, stationery and similar." },
                        { k: "acc", label: "Accommodation", v: toNum(ipsa.acc) ?? 0, what: "Rent, hotels and related costs for MPs who need a second home in London or the constituency. MPs for seats in and near London can't claim most of these." },
                        { k: "travel", label: "Travel", v: toNum(ipsa.travel) ?? 0, what: "Travel and overnight costs for the MP and their staff, between Westminster, the constituency and home. MPs whose constituencies are far from London usually have higher travel costs." },
                        ...((toNum(ipsa.other) ?? 0) > 0 ? [{ k: "other", label: "Other costs", v: toNum(ipsa.other) ?? 0, what: "Costs IPSA pays outside the main budgets, for example security." }] : []),
                      ].map((r) => (
                        <Expand
                          key={r.k}
                          open={open === "ipsa" + r.k}
                          onToggle={() => tog("ipsa" + r.k)}
                          head={
                            <div className="flex items-baseline justify-between gap-3 text-sm">
                              <span className="font-medium">{r.label}</span>
                              <span className="font-semibold tabular-nums">{gbp(r.v)}</span>
                            </div>
                          }
                        >
                          {r.what}
                        </Expand>
                      ))}
                    </div>
                  </>
                ) : null}
              </Card>
              ) : null}
            </div>

            <Card
              sid="council"
              share={councils.length ? specCouncil : undefined}
              title={example ? "The council" : "Your council"}
              foot={
                <span>
                  Sources: MHCLG council tax and revenue outturn statistics, and published council compositions, as shown on our <a href="/councils" className="underline underline-offset-2 hover:text-foreground">councils page</a>. Council figures cover England. Band D is the standard band used to compare councils; your own bill depends on your band.
                </span>
              }
            >
              {councils.length ? (
                <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
                  {councils.map((c: any) => {
                    const k = "c" + c.code;
                    const chg = toNum(c.chg);
                    const bd = toNum(c.bandD);
                    const own = toNum(c.own);
                    const cty = toNum(c.countyShare);
                    const isCounty = /county council/i.test(String(c.type ?? ""));
                    return (
                      <div key={c.code} className="min-w-0">
                        <p className="mt-1 text-lg font-semibold">{c.name}</p>
                        <p className="text-xs text-muted-foreground">{c.type}{c.region ? " · " + c.region : ""}</p>
                        <div className="mt-2">
                          <Expand
                            open={open === k + "ctrl"}
                            onToggle={() => tog(k + "ctrl")}
                            head={
                              <div className="flex items-baseline justify-between gap-3 text-sm">
                                <span className="font-medium">Who runs it</span>
                                <span className="text-right font-semibold">{c.control || "—"}</span>
                              </div>
                            }
                          >
                            {c.control === "No overall control" && c.largest ? "No party has a majority; the largest party is " + c.largest + ". " : ""}
                            {toNum(c.seats) !== null ? nf(0).format(toNum(c.seats) as number) + " seats" : ""}
                            {c.compYear ? ", composition as at " + c.compYear + "." : "."}
                          </Expand>
                          {bd !== null ? (
                            <Expand
                              open={open === k + "tax"}
                              onToggle={() => tog(k + "tax")}
                              head={
                                <div className="flex items-baseline justify-between gap-3 text-sm">
                                  <span className="font-medium">{isCounty ? "Its share of Band D council tax, " : "Band D council tax bill, "}{c.taxYear}</span>
                                  <span className="font-semibold tabular-nums">{gbp(bd)}</span>
                                </div>
                              }
                            >
                              {isCounty
                                ? "The county council's part of the Band D bill. Your full bill also includes the district council, police, fire and any parish parts."
                                : "The full Band D bill in this area." + (own !== null ? " Of this, " + c.name + "'s own part is " + gbp(own) + (cty !== null ? " and the county council's part is " + gbp(cty) : "") + "; the rest is for the police, fire and any parish or mayoral parts." : "")}
                              {chg !== null ? " The council's own part changed by " + nf(1).format(chg) + "% on the year before." : ""}
                            </Expand>
                          ) : null}
                          {toNum(c.nre) !== null ? (
                            <Expand
                              open={open === k + "spend"}
                              onToggle={() => tog(k + "spend")}
                              head={
                                <div className="flex items-baseline justify-between gap-3 text-sm">
                                  <span className="font-medium">Day-to-day spending, {c.finYear}</span>
                                  <span className="font-semibold tabular-nums">{gbpShort(toNum(c.nre) as number)}</span>
                                </div>
                              }
                            >
                              Net revenue expenditure: what the council spent on services, after income such as fees and charges.
                              {toNum(c.pop) ? " About " + gbp((toNum(c.nre) as number) / (toNum(c.pop) as number)) + " per resident." : ""}
                              {toNum(c.reserves) !== null ? " Reserves at the end of the year: " + gbpShort(toNum(c.reserves) as number) + "." : ""}
                            </Expand>
                          ) : null}
                        </div>
                        <a href={"/councils?council=" + encodeURIComponent(c.code)} className="mt-2 inline-block text-sm font-medium underline underline-offset-2" style={{ color: GREEN }}>
                          See everything for {c.name}
                        </a>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {!cQ.ready ? "Loading…" : res.place && res.place.country && res.place.country !== "England" ? "Our council figures cover England only for now. " + res.place.district + " is in " + res.place.country + "." : "Search by postcode to see your council."}
                </p>
              )}
            </Card>
          </div>
        ) : null}

        <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">
          Sources: UK Parliament (Members API, election results, Commons Votes and the Register of Members' Financial Interests), IPSA, postcodes.io (ONS postcode directory), and MHCLG for councils. Civic 10DS is independent and non-partisan.
        </p>
        {null}

      </div>
    </div>
  );
}
