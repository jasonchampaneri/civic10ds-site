import { datasource, useRecords, q } from "@/lib/datasource";
import { Skeleton } from "@/components/ui/skeleton";
import { Share2, Link2, Image as ImageIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// ---------- Share a card: a branded image drawn from the same data, or a link that jumps to the card ----------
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
  source?: string;
  status?: string;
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
  ctx.fillText(sFit(ctx, (spec.topic || "MPs' interests").toUpperCase(), R - L - m - 18 - dateW), L + m + 18, eyeY + 1);
  if ("letterSpacing" in anyCtx) anyCtx.letterSpacing = "0px";
  ctx.textBaseline = "alphabetic";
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
  const src = spec.source ? "Source: " + spec.source : spec.foot;
  const st = spec.status || "";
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
    const cw = new Array(cols).fill(0).map((_, ci) => Math.min(ci === 0 ? 9999 : 420, Math.max(ctx.measureText(t.head[ci] || "").width, ...rows.map((r) => ctx.measureText(r[ci] || "").width)) + 36));
    const extra = R - L - cw.reduce((a, b) => a + b, 0);
    cw[0] = Math.max(160, cw[0] + extra);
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
        ctx.font = `${ri === t.hi || ci === cols - 1 ? 700 : 500} 22px ${F}`;
        ctx.fillText(sFit(ctx, cell, cw[ci] - 16), colX(ci), y + rh / 2 + 1);
      });
    });
    ctx.textBaseline = "alphabetic";
  } else if (spec.bars && spec.bars.length) {
    const n = Math.max(1, Math.min(spec.bars.length, Math.floor((bottom - top) / 24)));
    const bars = spec.bars.slice(0, n);
    const fs = n > 8 ? 20 : 22;
    const max = Math.max(1e-9, ...bars.map((b) => Math.abs(b.value)));
    const rowH = (bottom - top) / bars.length;
    ctx.font = `700 ${fs}px ${F}`;
    const valW = Math.max(...bars.map((b) => ctx.measureText(b.text).width)) + 18;
    const longest = Math.max(...bars.map((b) => ctx.measureText(b.label).width));
    const lw = Math.min(430, longest + 24);
    const bx = L + lw;
    const bwMax = R - bx - valW;
    const bh = Math.max(12, Math.min(30, rowH * 0.6));
    bars.forEach((b, i) => {
      const cy = top + i * rowH + rowH / 2;
      ctx.textBaseline = "middle";
      ctx.textAlign = "right";
      ctx.fillStyle = SV.ink;
      ctx.font = `500 ${fs}px ${F}`;
      ctx.fillText(sFit(ctx, b.label, lw - 16), bx - 16, cy + 1);
      const w = Math.max(b.value ? 6 : 0, (Math.abs(b.value) / max) * bwMax);
      if (w > 0) {
        ctx.fillStyle = b.color || SV.green;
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

// ---------- More from the register ----------
const GREEN = "var(--c-ink)";

// ---------- The Civic 10DS card look (as on the Immigration page) ----------
const MINT = "var(--c-s3)";
const CREAM = "var(--c-card)";
const C10_CSS = ".c10-lead .c10-strip{background:var(--c-ink) !important}.c10-lead .c10-strip span[style]{color:var(--c-ink) !important}.c10-lead .c10-strip a{color:var(--c-comp) !important}.c10-strip .text-muted-foreground{color:var(--c-comp) !important}.c10-strip .text-foreground{color:var(--c-card) !important}.c10-strip svg{color:var(--c-comp)}.c10-lead{background:var(--c-ink) !important;border-color:var(--c-ink) !important;color:var(--c-card)}.c10-strip a{color:var(--c-comp);text-decoration:underline;text-underline-offset:2px}.c10-strip a:hover{color:var(--c-card)}.c10-strip p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";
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
  "Labour (Co-op)": "#E4003B",
  "Liberal Democrat": "#FAA61A",
  "Reform UK": "#12B6CF",
  "Green Party": "#02A95B",
  "Scottish National Party": "var(--c-signal)",
  "Plaid Cymru": "#005B54",
  "Sinn Féin": "#326760",
};
const SHORT: Record<string, string> = {
  Conservative: "Con",
  Labour: "Lab",
  "Labour (Co-op)": "Lab Co-op",
  "Liberal Democrat": "LD",
  "Reform UK": "Reform",
  "Green Party": "Green",
  "Scottish National Party": "SNP",
  "Plaid Cymru": "PC",
  Independent: "Ind",
  "Sinn Féin": "SF",
  "Democratic Unionist Party": "DUP",
  "Restore Britain": "Restore",
};
const sh = (p: string) => SHORT[p] || p;
const ds = datasource.define({ work: "work", land: "land", countries: "countries", payers: "payers", meta: "meta", mps: "mps", ids: "ids" });
const workSel = q.select({ mp: "MP", party: "Party", seat: "Constituency", pay: "Pay 12m", hours: "Hours 12m", rate: "Pay Per Hour", payer: "Main Payer", payers: "Payers" });
const landSel = q.select({ mp: "MP", party: "Party", seat: "Constituency", props: "Properties" });
const ctySel = q.select({ country: "Country", trips: "Trips", mps: "MPs", value: "Value" });
const paySel = q.select({ payer: "Payer", value: "Value", mps: "MPs", kind: "Kind", to: "Paid To" });
const metaSel = q.select({ key: "Key", value: "Value", note: "Note" });
const mpSel = q.select({ party: "Party" });
const idSel = q.select({ name: "MP", id: "Member ID" });
const REG_URL = "https://www.parliament.uk/mps-lords-and-offices/standards-and-financial-interests/parliamentary-commissioner-for-standards/registers-of-interests/register-of-members-financial-interests/";
function Src({ label, url }: { label: string; url: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className="font-medium text-[var(--c-ink)] underline underline-offset-2">
      {label}
    </a>
  );
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/[£,%]/g, ""));
  return isNaN(n) ? null : n;
}
const items = (r: any) => (r?.data?.pages.flatMap((p: any) => p.items) ?? []).map((i: any) => i.fields as any);
const n0 = (v: number | null) => (v === null ? "—" : new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 }).format(v));
function gbp(v: number | null): string {
  if (v === null) return "—";
  if (v >= 1e6) return "£" + (v / 1e6).toFixed(2) + "m";
  if (v >= 1e4) return "£" + Math.round(v / 1000) + "k";
  return "£" + n0(v);
}

function Card({ id, title, sub, share, children, foot, src }: { id: string; title: string; sub?: string; share?: () => ShareSpec; children: any; foot?: string; src?: { label: string; url: string } }) {
  return (
    <section id={id} data-share-id={id} className="flex flex-col min-w-0 overflow-hidden rounded-[22px] border bg-card p-5 shadow-sm md:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-bold leading-snug md:text-xl">{title}</h3>
          {sub ? <p className="mt-1 text-sm text-muted-foreground">{sub}</p> : null}
        </div>
        {share ? <ShareMenu spec={share} /> : null}
      </div>
      <div className="mt-4">{children}</div>
      {foot || src ? (
        <p className="mt-4 text-xs text-muted-foreground">
          {foot}
          {src ? (
            <>
              {foot ? " " : ""}Source: <Src label={src.label} url={src.url} />.
            </>
          ) : null}
        </p>
      ) : null}
      <BrandStrip pad="p5" />
    </section>
  );
}

function Bars({ rows, fmt }: { rows: { label: string; sub?: string; value: number; note?: string; href?: string }[]; fmt: (v: number) => string }) {
  const max = Math.max(1e-9, ...rows.map((r) => r.value));
  const hasNotes = rows.some((r) => r.note);
  return (
    <div className="space-y-2.5">
      {rows.map((r, i) => {
        const Row: any = r.href ? "a" : "div";
        return (
        <Row
          key={r.label + i}
          href={r.href}
          target={r.href ? "_blank" : undefined}
          rel={r.href ? "noreferrer" : undefined}
          title={r.href ? "See the official register entry" : undefined}
          className={(r.href ? "-mx-2 rounded-md px-2 py-0.5 hover:bg-muted/60 " : "") + "grid items-center gap-3 text-sm " + (hasNotes ? "grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto_4.5rem]" : "grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_auto]")}
        >
          <span className="min-w-0">
            <span className="block truncate font-medium">{r.label}</span>
            {r.sub ? <span className="block truncate text-[11px] text-muted-foreground">{r.sub}</span> : null}
          </span>
          <span className="block min-w-0">
            <span className="block h-4 rounded" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, backgroundColor: GREEN }} />
          </span>
          <span className="whitespace-nowrap text-right font-semibold tabular-nums">{fmt(r.value)}</span>
          {hasNotes ? <span className="hidden whitespace-nowrap text-right text-xs tabular-nums text-muted-foreground sm:block">{r.note || ""}</span> : null}
        </Row>
        );
      })}
    </div>
  );
}

function Loading() {
  return (
    <div className="space-y-2">
      {[0, 1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="h-6 w-full rounded" />
      ))}
    </div>
  );
}

export default function Block() {
  const wq: any = useRecords({ from: ds.work, select: workSel, count: 700 });
  const lq: any = useRecords({ from: ds.land, select: landSel, count: 700 });
  const cq: any = useRecords({ from: ds.countries, select: ctySel, count: 300 });
  const pq: any = useRecords({ from: ds.payers, select: paySel, count: 100 });
  const mq: any = useRecords({ from: ds.meta, select: metaSel, count: 50 });
  const aq: any = useRecords({ from: ds.mps, select: mpSel, count: 700 });
  useEffect(() => {
    [wq, lq, aq].forEach((r) => {
      if (r.hasNextPage && !r.isFetching) r.fetchNextPage();
    });
  }, [wq.hasNextPage, wq.isFetching, lq.hasNextPage, lq.isFetching, aq.hasNextPage, aq.isFetching]);
  const [mode, setMode] = useState<"hours" | "rate">("hours");
  const iq: any = useRecords({ from: ds.ids, select: idSel, count: 700 });
  useEffect(() => {
    if (iq.hasNextPage && !iq.isFetching) iq.fetchNextPage();
  }, [iq.hasNextPage, iq.isFetching]);
  const idMap: Record<string, number> = {};
  items(iq).forEach((r: any) => {
    if (r.name) idMap[String(r.name)] = num(r.id) ?? 0;
  });
  const mpUrl = (name: string) =>
    idMap[name] ? `https://members.parliament.uk/member/${idMap[name]}/registeredinterests` : "https://members.parliament.uk/members/commons?SearchText=" + encodeURIComponent(name);

  const work = items(wq)
    .map((r: any) => ({ mp: String(r.mp || ""), party: String(r.party || ""), seat: String(r.seat || ""), pay: num(r.pay) ?? 0, hours: num(r.hours) ?? 0, rate: num(r.rate), payer: String(r.payer || "") }))
    .filter((r: any) => r.mp);
  const land = items(lq)
    .map((r: any) => ({ mp: String(r.mp || ""), party: String(r.party || ""), seat: String(r.seat || ""), props: num(r.props) ?? 1 }))
    .filter((r: any) => r.mp);
  const cty = items(cq)
    .map((r: any) => ({ country: String(r.country || ""), trips: num(r.trips) ?? 0, mps: num(r.mps) ?? 0, value: num(r.value) ?? 0 }))
    .filter((r: any) => r.country)
    .sort((a: any, b: any) => b.trips - a.trips || b.value - a.value);
  const payers = items(pq)
    .map((r: any) => ({ payer: String(r.payer || ""), value: num(r.value) ?? 0, mps: num(r.mps) ?? 0, kind: String(r.kind || ""), to: String(r.to || "") }))
    .filter((r: any) => r.payer)
    .sort((a: any, b: any) => b.value - a.value);
  const meta: Record<string, { value: string; note: string }> = {};
  items(mq).forEach((r: any) => (meta[String(r.key || "")] = { value: String(r.value || ""), note: String(r.note || "") }));
  const windowTxt = meta.Window?.value || "the last 12 months";
  const built = meta.Built?.value || "";

  const partyMPs: Record<string, number> = {};
  items(aq).forEach((r: any) => {
    const p = String(r.party || "").trim();
    if (p) partyMPs[p] = (partyMPs[p] || 0) + 1;
  });
  const totalMPs = Object.values(partyMPs).reduce((a, b) => a + b, 0) || 650;
  const bigParties = Object.entries(partyMPs)
    .sort((a, b) => b[1] - a[1])
    .map(([p]) => p);

  // ---- hours ----
  const withHours = work.filter((r: any) => r.hours > 0);
  const totalHours = withHours.reduce((a: number, r: any) => a + r.hours, 0);
  const hoursRows =
    mode === "hours"
      ? withHours.slice().sort((a: any, b: any) => b.hours - a.hours).slice(0, 10)
      : withHours.filter((r: any) => r.hours >= 10 && r.rate !== null).sort((a: any, b: any) => (b.rate ?? 0) - (a.rate ?? 0)).slice(0, 10);
  const byPartyWork = bigParties
    .map((p) => {
      const rs = work.filter((r: any) => r.party === p);
      return { party: p, mps: partyMPs[p], n: rs.length, hours: rs.reduce((a: number, r: any) => a + r.hours, 0), pay: rs.reduce((a: number, r: any) => a + r.pay, 0) };
    })
    .filter((r) => r.n > 0);
  const hoursSpec = (): ShareSpec => ({
    id: "outside-hours",
    topic: "MPs' interests",
    date: "Last 12 months",
    title: mode === "hours" ? "MPs declaring the most hours of outside work" : "Highest declared pay per hour of outside work",
    headline:
      mode === "hours"
        ? `${withHours.length} MPs declared ${n0(totalHours)} hours of paid outside work in the last 12 months`
        : hoursRows[0]
        ? `£${n0(hoursRows[0].rate)} an hour was the highest declared rate for outside work in the last 12 months`
        : undefined,
    bars: hoursRows.map((r: any) =>
      mode === "hours" ? { label: `${r.mp} (${sh(r.party)})`, value: r.hours, text: `${n0(r.hours)} hrs` } : { label: `${r.mp} (${sh(r.party)})`, value: r.rate ?? 0, text: `£${n0(r.rate)}/hr` }
    ),
    source: "UK Parliament, Register of Members' Financial Interests",
    foot: "Source: UK Parliament",
    status: `As declared, ${windowTxt}`,
  });

  const partyWorkSpec = (): ShareSpec => ({
    id: "outside-work-by-party",
    topic: "MPs' interests",
    date: "Last 12 months",
    title: "Paid outside work by party, ranked by pay",
    headline: `${withHours.length} MPs declared ${n0(totalHours)} hours of paid outside work in the last 12 months`,
    table: {
      head: ["Party", "MPs with outside work", "Hours", "Pay"],
      rows: byPartyWork
        .slice()
        .sort((a, b) => b.pay - a.pay)
        .slice(0, 6)
        .map((r) => [r.party, `${r.n} of ${r.mps}`, n0(r.hours), gbp(r.pay)]),
    },
    source: "UK Parliament, Register of Members' Financial Interests",
    foot: "Source: UK Parliament",
    status: `As declared, ${windowTxt}`,
  });

  // ---- landlords ----
  const landByParty = bigParties
    .map((p) => {
      const n = land.filter((r: any) => r.party === p).length;
      return { party: p, mps: partyMPs[p], n, share: partyMPs[p] ? (n / partyMPs[p]) * 100 : 0 };
    })
    .filter((r) => r.mps >= 4 || r.n > 0);
  const landTop = land.slice().sort((a: any, b: any) => b.props - a.props || a.mp.localeCompare(b.mp)).slice(0, 6);
  const landSpec = (): ShareSpec => ({
    id: "mp-landlords",
    topic: "MPs' interests",
    date: built,
    title: "MPs with property that earns rental income, by party",
    headline: `${land.length} MPs, ${Math.round((land.length / totalMPs) * 100)}% of the Commons, declare property that earns rental income`,
    table: {
      head: ["Party", "MPs", "Declare rental income", "Share"],
      rows: landByParty.slice(0, 6).map((r) => [r.party, n0(r.mps), n0(r.n), Math.round(r.share) + "%"]),
    },
    source: "UK Parliament, Register of Members' Financial Interests",
    foot: "Source: UK Parliament",
    status: "Property on the register with registrable rental income",
  });

  // ---- trips ----
  const totalTrips = num(meta.Trips?.value) ?? null;
  const tripTop = cty.slice(0, 10);
  const tripsSpec = (): ShareSpec => ({
    id: "mp-trips",
    topic: "MPs' interests",
    date: "Last 12 months",
    title: "Where MPs went on trips paid for by others",
    headline: totalTrips ? `MPs declared ${n0(totalTrips)} trips abroad paid for by others in the last 12 months` : "Trips Abroad Paid for by Others",
    bars: tripTop.map((r: any) => ({ label: r.country, value: r.trips, text: `${r.trips} trips` })),
    source: "UK Parliament, Register of Members' Financial Interests",
    foot: "Source: UK Parliament",
    status: `Trips that started ${windowTxt}`,
  });

  // ---- payers ----
  const payTop = payers.slice(0, 12);
  const payersSpec = (): ShareSpec => ({
    id: "who-pays-mps",
    topic: "MPs' interests",
    date: "Last 12 months",
    title: "The largest payers and donors to MPs",
    headline: payTop[0] ? `${payTop[0].payer} was the largest single payer to an MP in the last 12 months` : "Who Pays MPs",
    table: {
      head: ["Payer", "Paid to", "Value"],
      rows: payTop.slice(0, 7).map((r: any) => [r.payer, r.to, gbp(r.value)]),
    },
    source: "UK Parliament, Register of Members' Financial Interests",
    foot: "Source: UK Parliament",
    status: "Pay for work, donations, gifts and paid trips, as declared",
  });

  const loading = (r: any) => r.status === "pending";

  return (
    <div id="outside-money" className="container scroll-mt-24 py-8 md:py-10">
      <style>{C10_CSS}</style>
      <div className="content space-y-6">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--c-ink)]">Outside work and pay</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Money from Outside Parliament</h2>
          <p className="mt-2 text-muted-foreground">
            What MPs declared on the Parliament register over the last 12 months{meta.Window?.value ? ` (${meta.Window.value})` : ""}, so you can see who works outside Parliament, who pays
            them and where paid trips go. Tap an MP's name to open their official register entry. Figures are as declared and are not audited.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card
            id="outside-hours"
            title="Hours of Outside Work"
            sub={`${withHours.length} MPs declared ${n0(totalHours)} hours of paid work outside Parliament.`}
            share={hoursSpec}
            src={{ label: "UK Parliament, Register of Members' Financial Interests", url: REG_URL }}
            foot="Hours and pay as declared. Ongoing jobs are counted at the declared rate for the part of the year they ran. Some MPs are also councillors, which counts as outside work."
          >
            <div className="mb-4 flex flex-wrap gap-2 text-xs">
              {[
                ["hours", "Most hours"],
                ["rate", "Highest pay per hour"],
              ].map(([k, t]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMode(k as any)}
                  className={`rounded-full border px-3 py-1 font-semibold ${mode === k ? "border-[var(--c-ink)] bg-[var(--c-ink)] text-white" : "bg-card text-foreground hover:border-[var(--c-ink)]"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            {loading(wq) ? (
              <Loading />
            ) : (
              <Bars
                rows={hoursRows.map((r: any) => ({
                  label: r.mp,
                  href: mpUrl(r.mp),
                  sub: `${sh(r.party)} · ${r.payer}`,
                  value: mode === "hours" ? r.hours : r.rate ?? 0,
                  note: mode === "hours" ? (r.rate !== null ? `£${n0(r.rate)}/hr` : "") : `${n0(r.hours)} hrs`,
                }))}
                fmt={(v) => (mode === "hours" ? `${n0(v)} hrs` : `£${n0(v)}/hr`)}
              />
            )}
            {mode === "rate" ? <p className="mt-2 text-xs text-muted-foreground">MPs with at least 10 declared hours.</p> : null}
          </Card>

          <Card
            id="outside-work-by-party"
            title="Outside Work by Party"
            sub="How many of each party's MPs declared paid work outside Parliament, and the hours and pay they declared."
            share={partyWorkSpec}
            src={{ label: "UK Parliament, Register of Members' Financial Interests", url: REG_URL }}
            foot="Larger parties have more MPs, so compare the 'of' figure as well as the totals. Hours and pay as declared."
          >
            {loading(wq) || loading(aq) ? (
              <Loading />
            ) : byPartyWork.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] sm:text-sm">
                  <thead>
                    <tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                      <th className="py-2 pr-2 font-semibold">Party</th>
                      <th className="py-2 pr-2 text-right font-semibold">MPs with outside work</th>
                      <th className="py-2 pr-2 text-right font-semibold">Hours</th>
                      <th className="py-2 text-right font-semibold">Pay</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byPartyWork.map((r) => (
                      <tr key={r.party} className="border-b last:border-0">
                        <td className="py-2 pr-2">
                          <span className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: PARTY_COLOURS[r.party] || "var(--c-comp)" }} />
                            {r.party}
                          </span>
                        </td>
                        <td className="py-2 pr-2 text-right tabular-nums">
                          {r.n} <span className="text-muted-foreground">of {r.mps}</span>
                        </td>
                        <td className="py-2 pr-2 text-right tabular-nums">{n0(r.hours)}</td>
                        <td className="py-2 text-right font-semibold tabular-nums">{gbp(r.pay)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </Card>

          {false && (
          <Card
            id="mp-landlords"
            title="MPs who are landlords"
            sub="MPs with property on the register that earns rental income above the declaration threshold."
            share={landSpec}
            foot={`Property with registrable rental income, as at ${built || "the latest register"}. Party share is out of that party's MPs.`}
          >
            {loading(lq) ? (
              <Loading />
            ) : (
              <>
                <div className="flex items-end gap-3">
                  <span className="text-4xl font-extrabold tabular-nums text-[var(--c-ink)]">{land.length}</span>
                  <span className="pb-1 text-sm text-muted-foreground">
                    MPs, {Math.round((land.length / totalMPs) * 100)}% of the Commons, declare rental income from property
                  </span>
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-[13px] sm:text-sm">
                    <thead>
                      <tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 pr-2 font-semibold">Party</th>
                        <th className="py-2 pr-2 text-right font-semibold">Landlords</th>
                        <th className="py-2 text-right font-semibold">Share of party's MPs</th>
                      </tr>
                    </thead>
                    <tbody>
                      {landByParty.map((r) => (
                        <tr key={r.party} className="border-b last:border-0">
                          <td className="py-2 pr-2">
                            <span className="flex items-center gap-2">
                              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: PARTY_COLOURS[r.party] || "var(--c-comp)" }} />
                              {r.party}
                            </span>
                          </td>
                          <td className="py-2 pr-2 text-right tabular-nums">
                            {r.n} <span className="text-muted-foreground">of {r.mps}</span>
                          </td>
                          <td className="py-2 text-right font-semibold tabular-nums">{Math.round(r.share)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Most rental properties declared</p>
                <ul className="mt-2 divide-y text-sm">
                  {landTop.map((r: any) => (
                    <li key={r.mp} className="flex items-center justify-between gap-3 py-1.5">
                      <span className="min-w-0 truncate">
                        {r.mp} <span className="text-muted-foreground">({sh(r.party)})</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">{r.props}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
          )}

          <Card
            id="mp-trips"
            title="Trips Abroad Paid for by Others"
            sub={totalTrips ? `${n0(totalTrips)} trips declared that started in the last 12 months. Countries visited most:` : "Countries visited most"}
            share={tripsSpec}
            src={{ label: "UK Parliament, Register of Members' Financial Interests", url: REG_URL }}
            foot="Trips paid for by governments, charities, companies or campaign groups, not by the MP or Parliament. A trip to several countries counts for each. Grey figures show the total declared value."
          >
            {loading(cq) ? (
              <Loading />
            ) : (
              <Bars rows={tripTop.map((r: any) => ({ label: r.country, sub: `${r.mps} MPs`, value: r.trips, note: gbp(r.value) }))} fmt={(v) => `${v} trips`} />
            )}
          </Card>

          <Card
            id="who-pays-mps"
            title="Who Pays MPs"
            sub="The largest payers and donors over the last 12 months: pay for work, donations, gifts and paid trips."
            share={payersSpec}
            src={{ label: "UK Parliament, Register of Members' Financial Interests", url: REG_URL }}
            foot="Donations and support pay for an MP's work, such as staff or office costs, and are not personal income. Values as declared."
          >
            {loading(pq) ? (
              <Loading />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] sm:text-sm">
                  <thead>
                    <tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                      <th className="py-2 pr-2 font-semibold">Payer</th>
                      <th className="py-2 pr-2 font-semibold">Paid to</th>
                      <th className="py-2 text-right font-semibold">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payTop.map((r: any) => (
                      <tr key={r.payer} className="border-b align-top last:border-0">
                        <td className="py-2 pr-2">
                          <span className="block font-medium">{r.payer}</span>
                          <span className="block text-[11px] text-muted-foreground">{r.kind}</span>
                        </td>
                        <td className="py-2 pr-2 text-muted-foreground">
                          {/\(/.test(r.to) && !/^\d+ MPs/.test(r.to) ? (
                            <a href={mpUrl(r.to.replace(/\s*\(.*$/, ""))} target="_blank" rel="noreferrer" title="See the official register entry" className="underline decoration-dotted underline-offset-2 hover:text-foreground">
                              {r.to}
                            </a>
                          ) : (
                            r.to
                          )}
                        </td>
                        <td className="py-2 text-right font-semibold tabular-nums">{gbp(r.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
        <p className="text-xs text-muted-foreground">
          Source: <Src label="UK Parliament, Register of Members' Financial Interests" url={REG_URL} />. Covers sitting MPs, {windowTxt}
          {built ? `, last built ${built}` : ""}. Totals are our own calculation from the register entries.
        </p>
      </div>
    </div>
  );
}
