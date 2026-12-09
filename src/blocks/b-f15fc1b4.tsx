import { useEffect, useRef, useState } from "react";
import { ScrollText, ArrowRight, Share2, Link2, Image as ImageIcon } from "lucide-react";

// Homepage summary of Laws Passed This Parliament (30 Nov 2026). Same Supabase table as the Parliament page block.
// Share: the same summary image as the Parliament page, and a link to the full list there (#laws-passed).
const DATA_URL = "https://wnwflxbkjnrhmoetcvrf.supabase.co/rest/v1/acts?select=bill_id,title,royal_assent,category,topic&royal_assent=not.is.null&order=royal_assent.desc,title.asc";
const KEY = "sb_publishable_265ynUMROQZDWuactZU_ww_l-L2gglJ"; // publishable key: read-only access to public tables
const GREEN = "var(--c-ink)";
const INK = "var(--c-ink)";
const PAGE = "/parliament-polling-legislation-tracker-page#laws-passed";
const START = "9 July 2024";

type Act = { bill_id: number; title: string; royal_assent: string; category: string; topic: string };
const fmt = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = String(text || "").split(/\s+/); const out: string[] = []; let cur = "";
  words.forEach((w) => { const t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; });
  if (cur) out.push(cur); return out;
}

async function renderSummary(total: number, rows: [string, string][]): Promise<Blob> {
  try { await (document as any).fonts?.ready; await Promise.all(["500", "600", "700", "800"].map((w) => (document as any).fonts?.load?.(`${w} 40px Inter`))); } catch (e) {}
  const W = 1200, H = 675, L = 64, R = W - 64, F = "Inter, 'Helvetica Neue', Arial, sans-serif";
  const c = document.createElement("canvas"); c.width = W * 2; c.height = H * 2;
  const ctx = c.getContext("2d") as CanvasRenderingContext2D; ctx.scale(2, 2);
  ctx.fillStyle = "#FBFAF7"; ctx.fillRect(0, 0, W, H);
  const headline = `${total} Acts have become law since the current Parliament first met on ${START}`;
  ctx.font = `700 40px ${F}`; let hs = 40; let hl = wrap(ctx, headline, R - L);
  if (hl.length > 2) { hs = 34; ctx.font = `700 ${hs}px ${F}`; hl = wrap(ctx, headline, R - L).slice(0, 3); }
  const bandH = 104 + hl.length * hs * 1.18 + 26;
  ctx.fillStyle = GREEN; ctx.fillRect(0, 0, W, bandH);
  ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); (ctx as any).roundRect ? (ctx as any).roundRect(L, 36, 40, 40, 9) : ctx.rect(L, 36, 40, 40); ctx.fill();
  ctx.fillStyle = GREEN; ctx.font = `800 19px ${F}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("10", L + 20, 57);
  ctx.textAlign = "left"; ctx.fillStyle = "#FFFFFF"; ctx.font = `700 20px ${F}`; ctx.fillText("Civic 10DS", L + 54, 57);
  ctx.fillStyle = "#B5D2C4"; ctx.font = `600 18px ${F}`; ctx.textAlign = "right"; ctx.fillText("LAWS PASSED THIS PARLIAMENT", R, 57);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#FFFFFF"; ctx.font = `700 ${hs}px ${F}`;
  hl.forEach((t, i) => ctx.fillText(t, L, 104 + hs + i * hs * 1.18));
  const top = bandH + 44, footY = H - 64;
  ctx.fillStyle = GREEN; ctx.font = `800 120px ${F}`; ctx.fillText(String(total), L, top + 100);
  ctx.fillStyle = "#1F2421"; ctx.font = `600 28px ${F}`; ctx.fillText("Acts given Royal Assent", L, top + 150);
  const x = L + 520;
  rows.forEach(([a, b], i) => {
    const y = top + 30 + i * 52; ctx.fillStyle = "#1F2421"; ctx.font = `500 24px ${F}`; ctx.textAlign = "left"; ctx.fillText(a, x, y);
    ctx.font = `700 24px ${F}`; ctx.textAlign = "right"; ctx.fillText(b, R, y); ctx.textAlign = "left";
    ctx.fillStyle = "#E6E4DD"; ctx.fillRect(x, y + 16, R - x, 1);
  });
  ctx.fillStyle = "#EFEDE6"; ctx.fillRect(0, footY, W, H - footY);
  ctx.fillStyle = "#5F635E"; ctx.font = `500 19px ${F}`; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText("Source: UK Parliament, Bills (Open Parliament Licence)", L, footY + 32);
  ctx.textAlign = "right"; ctx.fillStyle = GREEN; ctx.font = `700 20px ${F}`; ctx.fillText("civic10ds.co.uk", R, footY + 32);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("no image"))), "image/png"));
}

function ShareMenu({ total, rows }: { total: number; rows: [string, string][] }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: any) => { const path: any[] = e.composedPath ? e.composedPath() : []; if (ref.current && !path.includes(ref.current)) setOpen(false); };
    document.addEventListener("pointerdown", h); return () => document.removeEventListener("pointerdown", h);
  }, [open]);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 2400); };
  const link = () => window.location.origin + "/parliament-polling-legislation-tracker-page?ref=share#laws-passed";
  const headline = `${total} Acts have become law since the current Parliament first met on ${START}`;
  async function shareImage() {
    setOpen(false);
    try {
      const blob = await renderSummary(total, rows);
      const file = new File([blob], "civic10ds-laws-passed.png", { type: "image/png" });
      const nav: any = navigator;
      if (nav.canShare && nav.canShare({ files: [file] })) {
        try { await nav.share({ files: [file], title: headline, text: headline + "\n" + link() }); } catch (e: any) { if (e && e.name !== "AbortError") throw e; }
        return;
      }
      const u = URL.createObjectURL(blob); const a = document.createElement("a");
      a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
      flash("Image saved");
    } catch (e) { flash("Sorry, the image couldn't be made"); }
  }
  async function copyLink() {
    setOpen(false); const u = link();
    try { await navigator.clipboard.writeText(u); flash("Link copied"); } catch (e) { window.prompt("Copy this link", u); }
  }
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" aria-label="Share this" aria-expanded={open} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((o) => !o); }}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15">
        <Share2 className="h-4 w-4" />
      </button>
      {open ? (
        <div className="absolute right-0 top-10 z-30 w-52 overflow-hidden rounded-xl border bg-white py-1 text-sm shadow-lg" style={{ color: INK }}>
          <button type="button" onClick={shareImage} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left font-medium hover:bg-black/5">
            <ImageIcon className="h-4 w-4 shrink-0" style={{ color: GREEN }} /> Share image
          </button>
          <button type="button" onClick={copyLink} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left font-medium hover:bg-black/5">
            <Link2 className="h-4 w-4 shrink-0" style={{ color: GREEN }} /> Copy link to this
          </button>
        </div>
      ) : null}
      {msg ? <span role="status" className="absolute right-0 top-10 z-30 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-white shadow" style={{ backgroundColor: GREEN }}>{msg}</span> : null}
    </div>
  );
}

import { useEffect as useEffectMD, useState as useStateMD } from "react";

// More detail: this section starts closed so the page stays short. It opens when tapped, or when the page is opened at #laws.
const MD_ANCHOR = "laws";
const MD_TITLE = "Laws passed this Parliament";
const MD_SUB = "Every Act since July 2024, and the latest to become law";

export default function Block() {
  const [open, setOpen] = useStateMD(false);
  useEffectMD(() => {
    const check = () => { if (MD_ANCHOR && window.location.hash === "#" + MD_ANCHOR) setOpen(true); };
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
  const [acts, setActs] = useState<Act[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch(DATA_URL, { headers: { apikey: KEY, Authorization: "Bearer " + KEY } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setActs(Array.isArray(d) ? d : []))
      .catch(() => setFailed(true));
  }, []);
  if (failed) return null;

  const total = acts ? acts.length : 0;
  const gov = acts ? acts.filter((a) => a.category === "Government").length : 0;
  const pmb = acts ? acts.filter((a) => a.category === "Private Member's").length : 0;
  const local = acts ? acts.filter((a) => a.category === "Private (local)").length : 0;
  const latest = (acts || []).slice(0, 3);
  const rows: [string, string][] = [["Government bills", String(gov)], ["Private members' bills", String(pmb)], ["Local and private", String(local)]];

  return (
    <div className="container py-6 md:py-8">
      <div className="content">
        <div className="grid overflow-hidden rounded-2xl border bg-card shadow-sm md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="relative flex flex-col justify-between gap-4 p-6 text-white" style={{ background: GREEN }}>
            {acts ? <div className="absolute right-2 top-2 z-10"><ShareMenu total={total} rows={rows} /></div> : null}
            <div>
              <p className="flex items-center gap-2 pr-10 text-xs font-semibold uppercase tracking-wider text-white/80">
                <ScrollText className="h-4 w-4" /> Laws Passed This Parliament
              </p>
              {acts ? (
                <>
                  <p className="mt-2 text-5xl font-bold tracking-tight">{total}</p>
                  <p className="mt-1 text-sm text-white/90">Acts have become law since July 2024, {gov} of them government bills.</p>
                </>
              ) : (
                <div className="mt-3 h-14 w-24 animate-pulse rounded bg-white/20" />
              )}
            </div>
            <a href={PAGE} className="inline-flex items-center gap-1.5 text-sm font-semibold text-white underline-offset-2 hover:underline">See every law, by topic <ArrowRight className="h-4 w-4" /></a>
          </div>
          <div className="p-5 md:p-6">
            <p className="text-sm font-semibold text-foreground">Latest to Become Law</p>
            <ul className="mt-2 divide-y">
              {(acts ? latest : [0, 1, 2].map(() => null)).map((a, i) =>
                a ? (
                  <li key={a.bill_id} className="py-3">
                    <a href={"/parliament-polling-legislation-tracker-page#law-" + a.bill_id} className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                      <span className="min-w-0">
                        <span className="font-medium text-foreground hover:underline">{a.title}</span>
                        <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-[var(--c-raised)] px-2 py-0.5 text-xs font-medium text-[var(--c-ink)]">{a.topic}</span>
                      </span>
                      <span className="shrink-0 text-sm text-muted-foreground">{fmt(a.royal_assent)}</span>
                    </a>
                  </li>
                ) : (
                  <li key={i} className="py-3"><div className="h-5 w-3/4 animate-pulse rounded bg-muted" /></li>
                )
              )}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">Source: UK Parliament, Bills. Becoming law is not the same as being in force.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
