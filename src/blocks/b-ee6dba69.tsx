import { datasource, useRecords, q } from "@/lib/datasource";
import { Skeleton } from "@/components/ui/skeleton";
import { Share2, Link2, Image as ImageIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// ---------- Share a card: a branded image drawn from the same data (design v2), or a link that jumps to the card ----------
type ShareBar = { label: string; value: number; text: string; hi?: boolean; color?: string };
type ShareLine = { pts: { x: number; y: number }[]; color: string; dashed?: boolean; label: string };
type ShareSpec = {
  id: string;
  title: string;
  headline?: string;
  topic?: string;
  date?: string;
  subtitle?: string;
  figure?: string;
  figureNote?: string;
  change?: string;
  spark?: { x: number; y: number }[];
  sparkLabel?: string;
  sparkStep?: boolean;
  sparkFmt?: (v: number) => string;
  sparkXFmt?: (x: number) => string;
  bars?: ShareBar[];
  lines?: ShareLine[];
  xLabels?: string[];
  yFmt?: (v: number) => string;
  yAuto?: boolean;
  marker?: { x: number; y: number; label: string };
  legend?: { label: string; color: string; dashed?: boolean }[];
  table?: { head: string[]; rows: string[][]; hi?: number; align?: ("left" | "right")[] };
  foot: string;
  source?: string;
  status?: string;
};
const SHARE_TOPIC = "UK government data";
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
    const t = spec.table;
    const cols = t.head.length;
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

// ---------- Council tax rises by party in control ----------
const GREEN = "var(--c-ink)";

// ---------- The Civic 10DS card look (as on the Immigration page) ----------
const C10_CSS = ".c10-strip .text-muted-foreground{color:var(--c-comp) !important}.c10-strip a{color:var(--c-comp);text-decoration:underline;text-underline-offset:2px}.c10-strip a:hover{color:var(--c-card)}.c10-strip p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";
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
const PARTY_COLOURS: Record<string, string> = {
  Conservative: "#0087DC",
  Labour: "#E4003B",
  "Liberal Democrat": "#FAA61A",
  "Reform UK": "#12B6CF",
  Green: "#02A95B",
  Other: "#9CA3AF",
  "No overall control": "var(--c-comp)",
};
const SHARE_PARTIES = ["Conservative", "Labour", "Liberal Democrat", "Reform UK", "No overall control"];
const ds = datasource.define({ ctax: "ctax" });
const sel = q.select({
  order: "Order",
  party: "Party",
  n: "Councils",
  avg: "Average Rise %",
  wavg: "Weighted Rise %",
  dn: "District Councils",
  davg: "District Average %",
  sn: "Social Care Councils",
  savg: "Social Care Average %",
  notes: "Notes",
});
function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/[,%]/g, ""));
  return isNaN(n) ? null : n;
}
const p1 = (v: number | null) => (v === null ? "—" : v.toFixed(1) + "%");

function Cell({ v, n }: { v: number | null; n: number | null }) {
  if (!n) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="block">
      <span className="font-semibold tabular-nums">{p1(v)}</span>
      <span className="block text-[11px] font-normal text-muted-foreground tabular-nums">
        {n} {n === 1 ? "council" : "councils"}
      </span>
    </span>
  );
}

import { useEffect as useEffectMD, useState as useStateMD } from "react";

// More detail: this section starts closed so the page stays short. It opens when tapped, or when a link points into it.
const MD_ANCHOR = "council-tax-rises";
const MD_PREFIXES: string[] = ["council-tax-by-party"];
const MD_TITLE = "Council tax rises by party";
const MD_SUB = "How much council tax went up in 2026-27, by which party runs the council";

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
  const q1: any = useRecords({ from: ds.ctax, select: sel, count: 50 });
  const [weighted, setWeighted] = useState(false);
  const secRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (q1.status !== "success") return;
    try {
      if (window.location.hash === "#council-tax-by-party" && secRef.current) setTimeout(() => secRef.current && secRef.current.scrollIntoView({ behavior: "smooth", block: "start" }), 600);
    } catch (e) {}
  }, [q1.status]);
  const all = (q1.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);
  const rows = all
    .map((r: any) => ({
      order: num(r.order) ?? 0,
      party: String(r.party ?? "").trim(),
      n: num(r.n),
      avg: num(r.avg),
      wavg: num(r.wavg),
      dn: num(r.dn),
      davg: num(r.davg),
      sn: num(r.sn),
      savg: num(r.savg),
    }))
    .filter((r: any) => r.party)
    .sort((a: any, b: any) => a.order - b.order);
  const parties = rows.filter((r: any) => r.order < 99);
  const total = rows.find((r: any) => r.order >= 99);

  const spec = (): ShareSpec => {
    const sp = parties.filter((r: any) => SHARE_PARTIES.includes(r.party));
    const list = [...sp, ...(total ? [{ ...total, party: "All councils" }] : [])];
    return {
      id: "council-tax-by-party",
      topic: "Council tax",
      date: "2026-27",
      title: "Average rise in council tax by party in control",
      headline: total ? `District councils raised council tax by ${p1(total.davg)} on average, councils with social care by ${p1(total.savg)}` : undefined,
      table: {
        head: ["Party in control", "Districts", "With social care", "All councils"],
        rows: list.map((r: any) => [
          r.party,
          r.dn ? `${p1(r.davg)} (${r.dn})` : "—",
          r.sn ? `${p1(r.savg)} (${r.sn})` : "—",
          `${p1(weighted ? r.wavg : r.avg)} (${r.n})`,
        ]),
        hi: total ? sp.length : undefined,
      },
      source: "MHCLG; Open Council Data UK",
      foot: "Source: MHCLG; Open Council Data UK",
      status: "Council's own Band D share. Control on 1 March 2026. Councils in brackets.",
    };
  };

  return (
    <div className="container py-8 md:py-10">
      <style>{C10_CSS}</style>
      <div className="content space-y-6">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--c-ink)]">Council tax</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Council Tax Rises by Party in Control, 2026-27</h2>
          <p className="mt-2 text-muted-foreground">
            How much each council raised its own share of Band D council tax, grouped by the party running it when the budget was set. Parties make claims
            about this, so here are the official figures for you to check.
          </p>
        </div>

        <section ref={secRef as any} id="council-tax-by-party" data-share-id="council-tax-by-party" className="flex flex-col min-w-0 overflow-hidden rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-lg font-bold leading-snug md:text-xl">Average Rise, Compared Like for Like</h3>
              <p className="mt-1 text-sm text-muted-foreground">Councils are grouped by type, because the limits on rises are different for each.</p>
            </div>
            <ShareMenu spec={spec} />
          </div>

          {q1.status === "pending" ? (
            <div className="mt-4 space-y-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-9 w-full rounded" />
              ))}
            </div>
          ) : q1.status === "error" ? (
            <p className="mt-4 text-sm text-muted-foreground">These figures couldn't be loaded. Please refresh the page.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-[13px] sm:text-sm">
                <thead>
                  <tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground sm:text-xs">
                    <th className="py-2 pr-2 font-semibold">Party in control</th>
                    <th className="py-2 pr-2 text-right font-semibold">District councils</th>
                    <th className="py-2 pr-2 text-right font-semibold">With social care</th>
                    <th className="py-2 text-right font-semibold">All councils</th>
                  </tr>
                </thead>
                <tbody>
                  {parties.map((r: any) => (
                    <tr key={r.party} className="border-b align-top">
                      <td className="py-2.5 pr-2 font-medium">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: PARTY_COLOURS[r.party] || "var(--c-comp)" }} />
                          {r.party}
                        </span>
                      </td>
                      <td className="py-2.5 pr-2 text-right">
                        <Cell v={r.davg} n={r.dn} />
                      </td>
                      <td className="py-2.5 pr-2 text-right">
                        <Cell v={r.savg} n={r.sn} />
                      </td>
                      <td className="py-2.5 text-right">
                        <Cell v={weighted ? r.wavg : r.avg} n={r.n} />
                      </td>
                    </tr>
                  ))}
                  {total ? (
                    <tr className="bg-[var(--c-raised)] align-top font-semibold">
                      <td className="py-2.5 pl-2 pr-2">All councils in England</td>
                      <td className="py-2.5 pr-2 text-right">
                        <Cell v={total.davg} n={total.dn} />
                      </td>
                      <td className="py-2.5 pr-2 text-right">
                        <Cell v={total.savg} n={total.sn} />
                      </td>
                      <td className="py-2.5 pr-2 text-right">
                        <Cell v={weighted ? total.wavg : total.avg} n={total.n} />
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">"All councils" column:</span>
            {[
              [false, "Average of councils"],
              [true, "Weighted by number of homes"],
            ].map(([w, t]: any) => (
              <button
                key={t}
                type="button"
                onClick={() => setWeighted(w)}
                className={`rounded-full border px-3 py-1 font-semibold ${weighted === w ? "border-[var(--c-ink)] bg-[var(--c-ink)] text-white" : "bg-card text-foreground hover:border-[var(--c-ink)]"}`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="mt-5 rounded-xl bg-[var(--c-bg)] p-4 text-sm leading-relaxed">
            <p className="font-semibold">Why the type of council matters</p>
            <p className="mt-1 text-muted-foreground">
              Without a local referendum, district councils could raise their share by up to 3% (or £5 if that is more). Councils that run social care
              (county, unitary, metropolitan and London councils) could raise it by up to 5%, and a few were allowed more. Each party runs a different mix of
              councils, so an average across all councils mostly reflects that mix. Comparing councils of the same type is closer to like for like.
            </p>
          </div>

          <p className="mt-4 text-xs text-muted-foreground">
            Source: Ministry of Housing, Communities and Local Government, Council Tax levels set by local authorities in England 2026 to 2027 (Band D, the
            council's own share, not including county, police, fire or parish). Party control on 1 March 2026, when budgets were set, from Open Council Data UK.
            Averages are our own calculation. "Weighted by number of homes" uses each council's tax base.
          </p>
          <BrandStrip pad="p5" />
        </section>
      </div>
    </div>
  );
}
