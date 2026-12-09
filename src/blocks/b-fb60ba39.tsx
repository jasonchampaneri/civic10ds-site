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

// ---------- More from the register, part 2 ----------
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
  Conservative: "#0087DC", "Conservative and Unionist Party": "#0087DC",
  Labour: "#E4003B", "Labour (Co-op)": "#E4003B", "Labour Party": "#E4003B", "Co-operative Party": "#3F1D70",
  "Liberal Democrat": "#FAA61A", "Liberal Democrats": "#FAA61A",
  "Reform UK": "#12B6CF", "Green Party": "#02A95B", "Scottish National Party": "var(--c-signal)", "Scottish National Party (SNP)": "var(--c-signal)",
  "Plaid Cymru": "#005B54", "Plaid Cymru - The Party of Wales": "#005B54", "Sinn Féin": "#326760", "Your Party": "#7A1F5C",
  "Democratic Unionist Party": "#D46A4C", "Restore Britain": "#1C3F94",
};
const PARTY_LABEL: Record<string, string> = {
  "Conservative and Unionist Party": "Conservative", "Labour Party": "Labour", "Liberal Democrats": "Liberal Democrat",
  "Scottish National Party (SNP)": "SNP", "Plaid Cymru - The Party of Wales": "Plaid Cymru", "Alliance - Alliance Party of Northern Ireland": "Alliance",
  "Democratic Unionist Party - D.U.P.": "DUP", "SDLP (Social Democratic & Labour Party)": "SDLP", "UK Independence Party (UKIP)": "UKIP",
};
const SHORT: Record<string, string> = {
  Conservative: "Con", Labour: "Lab", "Labour (Co-op)": "Lab Co-op", "Liberal Democrat": "LD", "Reform UK": "Reform", "Green Party": "Green",
  "Scottish National Party": "SNP", "Plaid Cymru": "PC", Independent: "Ind", "Sinn Féin": "SF", "Democratic Unionist Party": "DUP",
  "Restore Britain": "Restore", "Your Party": "Your Party", "Traditional Unionist Voice": "TUV", "Ulster Unionist Party": "UUP", "Social Democratic & Labour Party": "SDLP",
};
const sh = (p: string) => SHORT[p] || p;
const pl = (p: string) => PARTY_LABEL[p] || p;
const SRC_REG = "UK Parliament, Register of Members' Financial Interests";

const ds = datasource.define({ shares: "shares", family: "family", monthly: "monthly", ipsacats: "ipsacats", ipsa: "ipsa", ministers: "ministers", hosts: "hosts", partydon: "partydon", donors: "donors", meta: "meta", mps: "mps", land: "land", ids: "ids" });
const shareSel = q.select({ mp: "MP", party: "Party", seat: "Constituency", n: "Holdings", big: "Over 15 Percent", val: "Over 70k" });
const famSel = q.select({ mp: "MP", party: "Party", seat: "Constituency", rel: "Relation", role: "Role", pattern: "Working Pattern" });
const monSel = q.select({ month: "Month", n: "New Entries", value: "Value Declared" });
const catSel = q.select({ cat: "Category", paid: "Paid" });
const ipsaSel = q.select({ mp: "MP", party: "Party", seat: "Constituency", travel: "MP Travel", acc: "Accommodation", office: "Office Costs", total: "Total" });
const minSel = q.select({ name: "Minister", dept: "Department", hos: "Hospitality", gr: "Gifts Received", gg: "Gifts Given" });
const hostSel = q.select({ host: "Host", n: "Times" });
const pdSel = q.select({ party: "Party", don: "Donations", pub: "Public Funds", n: "Count" });
const donorSel = q.select({ donor: "Donor", party: "Party", value: "Value", kind: "Kind", n: "Donations" });
const metaSel = q.select({ key: "Key", value: "Value", note: "Note" });
const mpSel = q.select({ party: "Party" });
const landSel = q.select({ mp: "MP", party: "Party", seat: "Constituency", props: "Properties" });
const idSel = q.select({ name: "MP", id: "Member ID" });
const REG_LABEL = "UK Parliament, Register of Members' Financial Interests";
const REG_URL = "https://www.parliament.uk/mps-lords-and-offices/standards-and-financial-interests/parliamentary-commissioner-for-standards/registers-of-interests/register-of-members-financial-interests/";
const IPSA_URL = "https://www.theipsa.org.uk/mp-staffing-business-costs/annual-publications";
const IPSA_MP_URL = "https://www.theipsa.org.uk/mp-staffing-business-costs/your-mp";
const MGH_URL = "https://www.gov.uk/government/collections/register-of-ministers-gifts-and-hospitality";
const EC_URL = "https://search.electoralcommission.org.uk/English/Search/Donations";
const EC_SEARCH = "https://search.electoralcommission.org.uk/English/Search/Donations?sort=AcceptedDate&order=desc&query=";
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
function SectionHead({ id, eyebrow, title, text }: { id: string; eyebrow: string; title: string; text: string }) {
  return (
    <div id={id} className="max-w-3xl scroll-mt-24 pt-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--c-ink)]">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">{title}</h2>
      <p className="mt-2 text-muted-foreground">{text}</p>
    </div>
  );
}
function Faq({ q: question, children }: { q: string; children: any }) {
  return (
    <details className="group border-b py-3 last:border-0">
      <summary className="cursor-pointer list-none text-sm font-medium">
        {question} <span className="float-right text-muted-foreground group-open:rotate-180">▾</span>
      </summary>
      <div className="pt-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </details>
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
  if (v >= 1e6) return "£" + (v / 1e6).toFixed(1) + "m";
  if (v >= 1e4) return "£" + Math.round(v / 1000) + "k";
  return "£" + n0(v);
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monLabel = (m: string) => {
  const [y, mm] = m.split("-");
  return MONTHS[parseInt(mm, 10) - 1] + " " + (y || "").slice(2);
};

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

function Bars({ rows, fmt }: { rows: { label: string; sub?: string; value: number; note?: string; color?: string; href?: string }[]; fmt: (v: number) => string }) {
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
          title={r.href ? "Opens the official source in a new tab" : undefined}
          className={(r.href ? "-mx-2 rounded-md px-2 py-0.5 hover:bg-muted/60 " : "") + "grid items-center gap-3 text-sm " + (hasNotes ? "grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto_4.5rem]" : "grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_auto]")}
        >
          <span className="min-w-0">
            <span className="block truncate font-medium">{r.label}</span>
            {r.sub ? <span className="block truncate text-[11px] text-muted-foreground">{r.sub}</span> : null}
          </span>
          <span className="block min-w-0">
            <span className="block h-4 rounded" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, backgroundColor: r.color || GREEN }} />
          </span>
          <span className="whitespace-nowrap text-right font-semibold tabular-nums">{fmt(r.value)}</span>
          {hasNotes ? <span className="hidden whitespace-nowrap text-right text-xs tabular-nums text-muted-foreground sm:block">{r.note || ""}</span> : null}
        </Row>
        );
      })}
    </div>
  );
}

function Toggle({ value, set, opts }: { value: string; set: (v: any) => void; opts: [string, string][] }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2 text-xs">
      {opts.map(([k, t]) => (
        <button key={k} type="button" onClick={() => set(k)} className={`rounded-full border px-3 py-1 font-semibold ${value === k ? "border-[var(--c-ink)] bg-[var(--c-ink)] text-white" : "bg-card text-foreground hover:border-[var(--c-ink)]"}`}>
          {t}
        </button>
      ))}
    </div>
  );
}

function Big({ n, text }: { n: string; text: string }) {
  return (
    <div className="flex items-end gap-3">
      <span className="text-4xl font-extrabold tabular-nums text-[var(--c-ink)]">{n}</span>
      <span className="pb-1 text-sm text-muted-foreground">{text}</span>
    </div>
  );
}

function PartyTable({ rows, head }: { rows: { party: string; n: number; of: number }[]; head: string }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-[13px] sm:text-sm">
        <thead>
          <tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground">
            <th className="py-2 pr-2 font-semibold">Party</th>
            <th className="py-2 pr-2 text-right font-semibold">{head}</th>
            <th className="py-2 text-right font-semibold">Share of party's MPs</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.party} className="border-b last:border-0">
              <td className="py-2 pr-2">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: PARTY_COLOURS[r.party] || "var(--c-comp)" }} />
                  {r.party}
                </span>
              </td>
              <td className="py-2 pr-2 text-right tabular-nums">
                {r.n} <span className="text-muted-foreground">of {r.of}</span>
              </td>
              <td className="py-2 text-right font-semibold tabular-nums">{r.of ? Math.round((r.n / r.of) * 100) : 0}%</td>
            </tr>
          ))}
        </tbody>
      </table>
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
  const sq: any = useRecords({ from: ds.shares, select: shareSel, count: 300 });
  const fq: any = useRecords({ from: ds.family, select: famSel, count: 200 });
  const mq: any = useRecords({ from: ds.monthly, select: monSel, count: 100 });
  const cq: any = useRecords({ from: ds.ipsacats, select: catSel, count: 50 });
  const iq: any = useRecords({ from: ds.ipsa, select: ipsaSel, count: 100 });
  const nq: any = useRecords({ from: ds.ministers, select: minSel, count: 200 });
  const hq: any = useRecords({ from: ds.hosts, select: hostSel, count: 100 });
  const pq: any = useRecords({ from: ds.partydon, select: pdSel, count: 100 });
  const dq: any = useRecords({ from: ds.donors, select: donorSel, count: 100 });
  const xq: any = useRecords({ from: ds.meta, select: metaSel, count: 100 });
  const aq: any = useRecords({ from: ds.mps, select: mpSel, count: 700 });
  useEffect(() => {
    [sq, aq, nq].forEach((r) => {
      if (r.hasNextPage && !r.isFetching) r.fetchNextPage();
    });
  }, [sq.hasNextPage, sq.isFetching, aq.hasNextPage, aq.isFetching, nq.hasNextPage, nq.isFetching]);
  const [minMode, setMinMode] = useState<"hos" | "gifts">("hos");
  const [ipsaMode, setIpsaMode] = useState<"cats" | "travel">("cats");
  const loading = (r: any) => r.status === "pending";
  const lq: any = useRecords({ from: ds.land, select: landSel, count: 300 });
  const idq: any = useRecords({ from: ds.ids, select: idSel, count: 700 });
  useEffect(() => {
    [lq, idq].forEach((r) => {
      if (r.hasNextPage && !r.isFetching) r.fetchNextPage();
    });
  }, [lq.hasNextPage, lq.isFetching, idq.hasNextPage, idq.isFetching]);
  const idMap: Record<string, number> = {};
  items(idq).forEach((r: any) => {
    if (r.name) idMap[String(r.name)] = num(r.id) ?? 0;
  });
  const mpUrl = (name: string) =>
    idMap[name] ? `https://members.parliament.uk/member/${idMap[name]}/registeredinterests` : "https://members.parliament.uk/members/commons?SearchText=" + encodeURIComponent(name);
  useEffect(() => {
    const id = decodeURIComponent((window.location.hash || "").slice(1));
    if (!id) return;
    let tries = 0;
    const iv = setInterval(() => {
      tries++;
      const el = findDeep(id);
      if (el || tries > 12) clearInterval(iv);
      if (el) {
        const box: any = (el.closest && el.closest("section")) || el;
        box.scrollIntoView({ behavior: "smooth", block: "start" });
        box.style.transition = "box-shadow .3s";
        box.style.boxShadow = "0 0 0 3px " + GREEN;
        setTimeout(() => (box.style.boxShadow = ""), 2800);
      }
    }, 900);
    return () => clearInterval(iv);
  }, []);

  const meta: Record<string, string> = {};
  items(xq).forEach((r: any) => (meta[String(r.key || "")] = String(r.value || "")));
  const partyMPs: Record<string, number> = {};
  items(aq).forEach((r: any) => {
    const p = String(r.party || "").trim();
    if (p) partyMPs[p] = (partyMPs[p] || 0) + 1;
  });
  const bigParties = Object.entries(partyMPs).sort((a, b) => b[1] - a[1]).map(([p]) => p);
  const byParty = (rows: any[]) =>
    bigParties
      .map((p) => ({ party: p, of: partyMPs[p], n: new Set(rows.filter((r: any) => r.party === p).map((r: any) => r.mp)).size }))
      .filter((r) => r.of >= 4 || r.n > 0);

  // ---- landlords ----
  const land = items(lq).map((r: any) => ({ mp: String(r.mp || ""), party: String(r.party || ""), props: num(r.props) ?? 1 })).filter((r: any) => r.mp);
  const landParty = byParty(land);
  const totalMPs = Object.values(partyMPs).reduce((a, b) => a + b, 0) || 650;
  const landTop = land.slice().sort((a: any, b: any) => b.props - a.props || a.mp.localeCompare(b.mp)).slice(0, 6);
  const landPct = Math.round((land.length / totalMPs) * 100);
  const landSpec = (): ShareSpec => ({
    id: "mp-landlords",
    topic: "MPs' interests",
    date: meta.Built || meta.Built2 || "",
    title: "MPs who earn rental income from property, by party",
    subtitle: "Parties with 5 or more MPs, ranked by share",
    headline: `${land.length} MPs, ${landPct}% of the Commons, declare property that earns rental income`,
    table: {
      head: ["Party", "MPs", "Landlords", "Share"],
      rows: landParty
        .filter((r) => r.n > 0 && r.of >= 5)
        .sort((a, b) => b.n / b.of - a.n / a.of || b.n - a.n)
        .slice(0, 6)
        .map((r) => [r.party, n0(r.of), n0(r.n), Math.round((r.n / r.of) * 100) + "%"]),
    },
    source: SRC_REG,
    foot: "Source: UK Parliament",
    status: "Property on the register with registrable rental income",
  });

  // ---- shareholdings ----
  const shares = items(sq).map((r: any) => ({ mp: String(r.mp || ""), party: String(r.party || ""), seat: String(r.seat || ""), n: num(r.n) ?? 0 })).filter((r: any) => r.mp);
  const sharesTop = shares.slice().sort((a: any, b: any) => b.n - a.n || a.mp.localeCompare(b.mp)).slice(0, 8);
  const sharesParty = byParty(shares);
  const holdings = shares.reduce((a: number, r: any) => a + r.n, 0);
  const sharesSpec = (): ShareSpec => ({
    id: "mp-shareholdings",
    topic: "MPs' interests",
    date: meta.Built2 || "",
    title: "MPs with registrable shareholdings, by party",
    subtitle: "Parties with 5 or more MPs, ranked by share",
    headline: `${shares.length} MPs declare ${n0(holdings)} shareholdings big enough to register`,
    table: { head: ["Party", "MPs", "With shares", "Share"], rows: sharesParty.filter((r) => r.n > 0 && r.of >= 5).sort((a, b) => b.n / b.of - a.n / a.of || b.n - a.n).slice(0, 6).map((r) => [r.party, n0(r.of), n0(r.n), Math.round((r.n / r.of) * 100) + "%"]) },
    source: SRC_REG,
    foot: "Source: UK Parliament",
    status: "Holdings over 15% of a company, or worth over £70,000",
  });

  // ---- family employed ----
  const fam = items(fq).map((r: any) => ({ mp: String(r.mp || ""), party: String(r.party || ""), rel: String(r.rel || ""), role: String(r.role || ""), pattern: String(r.pattern || "") })).filter((r: any) => r.mp);
  const famParty = byParty(fam);
  const rels: Record<string, number> = {};
  fam.forEach((r: any) => (rels[r.rel] = (rels[r.rel] || 0) + 1));
  const famMPs = new Set(fam.map((r: any) => r.mp)).size;
  const famSpec = (): ShareSpec => ({
    id: "mp-family-employed",
    topic: "MPs' interests",
    date: meta.Built2 || "",
    title: "MPs who employ a family member, by party",
    subtitle: "Parties with 5 or more MPs, ranked by share",
    headline: `${famMPs} MPs employ a family member in their office, paid from public funds`,
    table: { head: ["Party", "MPs", "Employ family", "Share"], rows: famParty.filter((r) => r.n > 0 && r.of >= 5).sort((a, b) => b.n / b.of - a.n / a.of || b.n - a.n).slice(0, 6).map((r) => [r.party, n0(r.of), n0(r.n), Math.round((r.n / r.of) * 100) + "%"]) },
    source: SRC_REG,
    foot: "Source: UK Parliament",
    status: "Family members employed in an MP's office, as declared",
  });

  // ---- IPSA ----
  const cats = items(cq).map((r: any) => ({ cat: String(r.cat || ""), paid: num(r.paid) ?? 0 })).filter((r: any) => r.cat).sort((a: any, b: any) => b.paid - a.paid);
  const ipsaTotal = num(meta["IPSA Total"]) ?? cats.reduce((a: number, r: any) => a + r.paid, 0);
  const ipsaYear = meta["IPSA Year"] || "2024-25";
  const ipsaTravel = items(iq).map((r: any) => ({ mp: String(r.mp || ""), party: String(r.party || ""), seat: String(r.seat || ""), travel: num(r.travel) ?? 0 })).filter((r: any) => r.mp).sort((a: any, b: any) => b.travel - a.travel).slice(0, 10);
  const CAT_LABEL: Record<string, string> = { Staffing: "Staff pay and costs", "Office Costs": "Office costs", Miscellaneous: "Other, incl. start-up and closing", Accommodation: "Accommodation", "MP Travel": "MPs' travel", "Staff Travel": "Staff travel", "Dependant Travel": "Family travel" };
  const ipsaSpec = (): ShareSpec =>
    ipsaMode === "cats"
      ? {
          id: "mp-business-costs",
          topic: "MPs' business costs",
          date: ipsaYear,
          title: "What MPs' business costs were spent on",
          headline: `IPSA paid ${gbp(ipsaTotal)} in MPs' business costs in ${ipsaYear}`,
          bars: cats.map((r: any) => ({ label: CAT_LABEL[r.cat] || r.cat, value: r.paid, text: gbp(r.paid) })),
          source: "IPSA, MPs' business costs",
          foot: "Source: IPSA",
          status: "April 2024 to March 2025, all MPs",
        }
      : {
          id: "mp-business-costs",
          topic: "MPs' business costs",
          date: ipsaYear,
          title: "Sitting MPs with the highest travel costs",
          headline: ipsaTravel[0] ? `${gbp(ipsaTravel[0].travel)} was the highest travel bill for a sitting MP in ${ipsaYear}` : undefined,
          bars: ipsaTravel.map((r: any) => ({ label: `${r.mp} (${sh(r.party)})`, value: r.travel, text: gbp(r.travel) })),
          source: "IPSA, MPs' business costs",
          foot: "Source: IPSA",
          status: "MPs' own travel, April 2024 to March 2025",
        };

  // ---- ministers ----
  const mins = items(nq).map((r: any) => ({ name: String(r.name || ""), dept: String(r.dept || ""), hos: num(r.hos) ?? 0, gr: num(r.gr) ?? 0 })).filter((r: any) => r.name);
  const minTop = mins.slice().sort((a: any, b: any) => (minMode === "hos" ? b.hos - a.hos || b.gr - a.gr : b.gr - a.gr || b.hos - a.hos)).slice(0, 10);
  const hosts = items(hq).map((r: any) => ({ host: String(r.host || ""), n: num(r.n) ?? 0 })).filter((r: any) => r.host).sort((a: any, b: any) => b.n - a.n).slice(0, 8);
  const minWindow = meta["Ministers Window"] || "October 2025 to September 2026";
  const minSpec = (): ShareSpec => ({
    id: "ministers-gifts-hospitality",
    topic: "Ministers' Gifts and Hospitality",
    date: "Last 12 months",
    title: minMode === "hos" ? "Ministers who declared the most hospitality" : "Ministers who declared the most gifts received",
    headline:
      minMode === "hos"
        ? `Ministers declared accepting hospitality ${n0(num(meta["Ministers Hospitality"]))} times in the last 12 months`
        : `Ministers declared ${n0(num(meta["Ministers Gifts Received"]))} gifts received in the last 12 months`,
    bars: minTop.map((r: any) => ({ label: r.name, value: minMode === "hos" ? r.hos : r.gr, text: String(minMode === "hos" ? r.hos : r.gr) })),
    source: "Cabinet Office, Register of Ministers' Gifts and Hospitality",
    foot: "Source: Cabinet Office",
    status: minWindow,
  });

  // ---- party donations ----
  const pd = items(pq).map((r: any) => ({ party: String(r.party || ""), don: num(r.don) ?? 0, pub: num(r.pub) ?? 0, n: num(r.n) ?? 0 })).filter((r: any) => r.party).sort((a: any, b: any) => b.don - a.don);
  const pdTop = pd.filter((r: any) => r.don > 0).slice(0, 8);
  const donTotal = num(meta["Donations Total"]) ?? pd.reduce((a: number, r: any) => a + r.don, 0);
  const donors = items(dq).map((r: any) => ({ donor: String(r.donor || ""), party: String(r.party || ""), value: num(r.value) ?? 0, kind: String(r.kind || "") })).filter((r: any) => r.donor).sort((a: any, b: any) => b.value - a.value).slice(0, 10);
  const pdSpec = (): ShareSpec => ({
    id: "party-donations",
    topic: "Party donations",
    date: "Jul 2025 to Jun 2026",
    title: "Donations to Political Parties, by party",
    headline: `Parties accepted ${gbp(donTotal)} in donations from July 2025 to June 2026`,
    bars: pdTop.map((r: any) => ({ label: pl(r.party), value: r.don, text: gbp(r.don), color: PARTY_COLOURS[r.party] })),
    source: "Electoral Commission",
    foot: "Source: Electoral Commission",
    status: "Reported donations accepted, excluding public funds",
  });

  // ---- each month ----
  const mon = items(mq).map((r: any) => ({ month: String(r.month || ""), n: num(r.n) ?? 0, value: num(r.value) ?? 0 })).filter((r: any) => r.month).sort((a: any, b: any) => a.month.localeCompare(b.month));
  const monTotal = mon.reduce((a: number, r: any) => a + r.n, 0);
  const monSpec = (): ShareSpec => ({
    id: "register-each-month",
    topic: "MPs' interests",
    date: "Last 12 months",
    title: "New entries on the MPs' register each month",
    headline: `MPs added ${n0(monTotal)} new entries to the register in the last 12 months`,
    bars: mon.map((r: any) => ({ label: monLabel(r.month), value: r.n, text: n0(r.n) })),
    source: SRC_REG,
    foot: "Source: UK Parliament",
    status: "By the month each entry was registered",
  });

  return (
    <div className="container py-8 md:py-10">
      <style>{C10_CSS}</style>
      <div className="content space-y-6">
        <SectionHead
          id="what-mps-own"
          eyebrow="Property and shares"
          title="What MPs Own"
          text="Property that earns MPs rent, and shareholdings big enough to register. Tap an MP's name to open their official register entry."
        />
        <div className="hidden">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--c-ink)]">Money and influence</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Shares, family jobs, office costs, ministers' gifts and party donations</h2>
          <p className="mt-2 text-muted-foreground">
            More of what MPs, ministers and parties have to declare, so you can see who owns shares, who employs family, what MPs' offices cost, what ministers are given and
            who funds the parties. Each card says where its figures come from and the period they cover.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card
            id="mp-landlords"
            title="MPs Who Are Landlords"
            sub="MPs with property on the register that earns rental income above the declaration threshold."
            share={landSpec}
            src={{ label: REG_LABEL, url: REG_URL }}
            foot={`Property with registrable rental income, as at ${meta.Built || "the latest register"}. Party share is out of that party's MPs.`}
          >
            {loading(lq) ? (
              <Loading />
            ) : (
              <>
                <Big n={n0(land.length)} text={`MPs, ${landPct}% of the Commons, declare rental income from property`} />
                <PartyTable rows={landParty} head="Landlords" />
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Most rental properties declared</p>
                <ul className="mt-2 divide-y text-sm">
                  {landTop.map((r: any) => (
                    <li key={r.mp}>
                      <a href={mpUrl(r.mp)} target="_blank" rel="noreferrer" title="See the official register entry" className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-muted/60">
                        <span className="min-w-0 truncate">
                          {r.mp} <span className="text-muted-foreground">({sh(r.party)})</span>
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums">{r.props}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Card
            id="mp-shareholdings"
            title="MPs' Shareholdings"
            sub="Shares MPs must declare: more than 15% of a company, or a holding worth more than £70,000."
            share={sharesSpec}
            src={{ label: REG_LABEL, url: REG_URL }}
            foot="Current holdings on the register, including shares held jointly or for a spouse. Many are small family or property companies the MP owns."
          >
            {loading(sq) ? (
              <Loading />
            ) : (
              <>
                <Big n={n0(shares.length)} text={`MPs declare ${n0(holdings)} shareholdings`} />
                <PartyTable rows={sharesParty} head="With shares" />
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Most shareholdings declared</p>
                <ul className="mt-2 divide-y text-sm">
                  {sharesTop.map((r: any) => (
                    <li key={r.mp}>
                      <a href={mpUrl(r.mp)} target="_blank" rel="noreferrer" title="See the official register entry" className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-muted/60">
                        <span className="min-w-0 truncate">
                          {r.mp} <span className="text-muted-foreground">({sh(r.party)})</span>
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums">{r.n}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

        </div>

        <SectionHead
          id="mp-offices"
          eyebrow="Family and office costs"
          title="How MPs Run Their Offices"
          text="Who employs a family member, and what IPSA pays for MPs' staff, offices, travel and second homes."
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <Card
            id="mp-family-employed"
            title="MPs Who Employ Family"
            sub="MPs can employ a family member in their office, paid from public funds through IPSA, as long as they declare it."
            share={famSpec}
            src={{ label: REG_LABEL, url: REG_URL }}
            foot={`Current family members employed, as declared. Separately, ${meta["Family Lobbyists"] || "—"} MPs declare a family member who works as a lobbyist.`}
          >
            {loading(fq) ? (
              <Loading />
            ) : (
              <>
                <Big n={n0(famMPs)} text="MPs employ a family member in their office" />
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {Object.entries(rels)
                    .sort((a, b) => b[1] - a[1])
                    .map(([k, v]) => (
                      <span key={k} className="rounded-full border px-2.5 py-1">
                        {k} <span className="font-semibold tabular-nums">{v}</span>
                      </span>
                    ))}
                </div>
                <PartyTable rows={famParty.filter((r) => r.n > 0)} head="Employ family" />
                <details className="mt-4 text-sm">
                  <summary className="cursor-pointer font-semibold text-[var(--c-ink)]">See all {fam.length}</summary>
                  <ul className="mt-2 max-h-72 divide-y overflow-y-auto pr-1">
                    {fam.map((r: any, i: number) => (
                      <li key={r.mp + i}>
                        <a href={mpUrl(r.mp)} target="_blank" rel="noreferrer" title="See the official register entry" className="-mx-2 block rounded-md px-2 py-1.5 hover:bg-muted/60">
                          <span className="font-medium">{r.mp}</span> <span className="text-muted-foreground">({sh(r.party)})</span>
                          <span className="block text-xs text-muted-foreground">
                            {r.rel} · {r.role} · {r.pattern.toLowerCase()}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              </>
            )}
          </Card>

          <Card
            id="mp-business-costs"
            title="What MPs' Offices Cost"
            sub={`Money IPSA paid for MPs to do their job in ${ipsaYear}, the latest full year: staff, offices, travel, and a second home for MPs from outside London.`}
            share={ipsaSpec}
            src={{ label: "IPSA, annual publication of MPs' business costs", url: IPSA_URL }}
            foot="This is not MPs' own pay. 2024-25 includes the July 2024 election, so it covers MPs who left and the start-up costs of new ones. Travel is highest for MPs whose seats are far from Westminster."
          >
            <Toggle value={ipsaMode} set={setIpsaMode} opts={[["cats", "What it was spent on"], ["travel", "Highest travel costs"]]} />
            {loading(cq) || loading(iq) ? (
              <Loading />
            ) : ipsaMode === "cats" ? (
              <>
                <Big n={gbp(ipsaTotal)} text={`in business costs. For a typical sitting MP it was ${gbp(num(meta["IPSA Median Total"]))}`} />
                <div className="mt-4">
                  <Bars rows={cats.map((r: any) => ({ label: CAT_LABEL[r.cat] || r.cat, value: r.paid, note: ipsaTotal ? Math.round((r.paid / ipsaTotal) * 100) + "%" : "" }))} fmt={(v) => gbp(v)} />
                </div>
              </>
            ) : (
              <>
                <Bars rows={ipsaTravel.map((r: any) => ({ label: r.mp, sub: `${sh(r.party)} · ${r.seat}`, value: r.travel, href: IPSA_MP_URL }))} fmt={(v) => gbp(v)} />
                <p className="mt-2 text-xs text-muted-foreground">A typical sitting MP's own travel cost {gbp(num(meta["IPSA Median Travel"]))}.</p>
              </>
            )}
          </Card>

        </div>

        <SectionHead
          id="ministers-and-parties"
          eyebrow="Ministers and parties"
          title="Beyond the MPs' Register"
          text="What government ministers are given in their role, and who funds the political parties. These are declared separately from the MPs' register."
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <Card
            id="ministers-gifts-hospitality"
            title="Ministers' Gifts and Hospitality"
            sub={`What government ministers declared in their role, ${minWindow}: hospitality such as dinners and events, and gifts worth more than £140.`}
            share={minSpec}
            src={{ label: "Cabinet Office, Register of Ministers' Gifts and Hospitality", url: MGH_URL }}
            foot="Ministers declare these separately from the MPs' register. Many gifts received are kept by the department, not the minister. Includes ministers in the House of Lords."
          >
            <Toggle value={minMode} set={setMinMode} opts={[["hos", "Most hospitality"], ["gifts", "Most gifts received"]]} />
            {loading(nq) ? (
              <Loading />
            ) : (
              <>
                <Bars rows={minTop.map((r: any) => ({ label: r.name, sub: r.dept, value: minMode === "hos" ? r.hos : r.gr, href: MGH_URL }))} fmt={(v) => (minMode === "hos" ? `${v} times` : `${v} gifts`)} />
                <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Who gave ministers hospitality most often</p>
                <ul className="mt-2 divide-y text-sm">
                  {hosts.map((r: any) => (
                    <li key={r.host} className="flex items-center justify-between gap-3 py-1.5">
                      <span className="min-w-0 truncate">{r.host}</span>
                      <span className="shrink-0 font-semibold tabular-nums">{r.n}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Card
            id="party-donations"
            title="Donations to Political Parties"
            sub="Donations parties accepted from July 2025 to June 2026, the latest four quarters the Electoral Commission has published."
            share={pdSpec}
            src={{ label: "Electoral Commission, donations to political parties", url: EC_URL }}
            foot="Excludes public funds, such as money for opposition parties' work in Parliament. Donations to parties are separate from donations to individual MPs."
          >
            {loading(pq) ? (
              <Loading />
            ) : (
              <>
                <Big n={gbp(donTotal)} text="in donations accepted by parties" />
                <div className="mt-4">
                  <Bars rows={pdTop.map((r: any) => ({ label: pl(r.party), href: EC_SEARCH + encodeURIComponent(r.party), value: r.don, color: PARTY_COLOURS[r.party] || "var(--c-comp)", note: `${n0(r.n)} given` }))} fmt={(v) => gbp(v)} />
                </div>
                {loading(dq) ? null : (
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full text-[13px] sm:text-sm">
                      <thead>
                        <tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                          <th className="py-2 pr-2 font-semibold">Largest donors</th>
                          <th className="py-2 pr-2 font-semibold">To</th>
                          <th className="py-2 text-right font-semibold">Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {donors.map((r: any) => (
                          <tr key={r.donor + r.party} className="border-b align-top last:border-0">
                            <td className="py-2 pr-2">
                              <a href={EC_SEARCH + encodeURIComponent(r.donor)} target="_blank" rel="noreferrer" title="See this donor's donations on the Electoral Commission site" className="block font-medium underline decoration-dotted underline-offset-2 hover:text-[var(--c-ink)]">
                                {r.donor}
                              </a>
                              <span className="block text-[11px] text-muted-foreground">{r.kind}</span>
                            </td>
                            <td className="py-2 pr-2 text-muted-foreground">{pl(r.party)}</td>
                            <td className="py-2 text-right font-semibold tabular-nums">{gbp(r.value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </Card>

        </div>

        <SectionHead
          id="over-time"
          eyebrow="Over time"
          title="The Register Month by Month"
          text="How many new interests MPs register each month, and what the figures on this page do and do not include."
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <Card
            id="register-each-month"
            title="New Entries on the Register Each Month"
            sub="How many new interests MPs registered each month, and the value of the payments, gifts, donations and trips in them."
            share={monSpec}
            src={{ label: REG_LABEL, url: REG_URL }}
            foot="Entries leave the register 12 months after they stop being current, so only the last 12 months can be counted fairly. Grey figures show the value declared."
          >
            {loading(mq) ? (
              <Loading />
            ) : (
              <>
                <Big n={n0(monTotal)} text="new entries in the last 12 months" />
                <div className="mt-4">
                  <Bars rows={mon.map((r: any) => ({ label: monLabel(r.month), value: r.n, note: gbp(r.value) }))} fmt={(v) => n0(v)} />
                </div>
              </>
            )}
          </Card>

          <section id="about-the-register" data-share-id="about-the-register" className="min-w-0 scroll-mt-24 rounded-[22px] p-5 md:p-6" style={{ background: CREAM }}>
            <h3 className="text-lg font-bold leading-snug md:text-xl">About These Figures</h3>
            <p className="mt-1 text-sm text-muted-foreground">What the terms mean and where every figure comes from.</p>
            <div className="mt-3">
              <Faq q="What counts as outside earnings?">
                Money an MP is paid for work outside their job as an MP: for example a second job, a directorship, speeches, writing, media appearances or consultancy. It is on top of the MP's basic salary of £98,599.
              </Faq>
              <Faq q="What are donations and support?">
                Money or help given to support an MP's work, such as paying for staff, research or office costs. It is not paid to the MP personally. Donations to a political party are recorded separately by the Electoral Commission.
              </Faq>
              <Faq q="What are gifts and hospitality?">
                Gifts, tickets, meals, travel and other benefits an MP or their partner receives that relate to being an MP, from sources in the UK or abroad. Only items above a set value have to be registered.
              </Faq>
              <Faq q="Why can one MP's total cover several years?">
                The table of every MP adds up the amounts on each MP's current register entries. Some entries stay on the register for a year or more, so a total can include payments from more than one year. The cards for outside work, trips and payers cover only the last 12 months.
              </Faq>
              <Faq q="Are the figures checked?">
                They are as MPs, ministers and parties declared them. They are not audited. Our totals and counts are worked out from the published entries, and every card links to its source so you can check it.
              </Faq>
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sources</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              <li><Src label="UK Parliament, Register of Members' Financial Interests" url={REG_URL} /></li>
              <li><Src label="IPSA, MPs' business costs" url={IPSA_URL} /></li>
              <li><Src label="Cabinet Office, Register of Ministers' Gifts and Hospitality" url={MGH_URL} /></li>
              <li><Src label="Electoral Commission, donations to political parties" url={EC_URL} /></li>
            </ul>
            <p className="pt-4 text-sm text-muted-foreground">
              For seats, polling and new laws, see the{" "}
              <a href="/parliament-polling-legislation-tracker-page" className="font-medium text-foreground underline underline-offset-2">
                Parliament & Politics page
              </a>
              .
            </p>
          </section>
        </div>
        <p className="text-xs text-muted-foreground">
          Sources: UK Parliament Register of Members' Financial Interests; IPSA; Cabinet Office Register of Ministers' Gifts and Hospitality; Electoral Commission. Figures are as
          published{meta.Built2 ? `, last built ${meta.Built2}` : ""}. Totals and counts are our own calculation from the published entries.
        </p>
      </div>
    </div>
  );
}
