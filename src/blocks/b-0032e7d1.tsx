import { useEffect, useMemo, useRef, useState } from "react";
import { useTextSetting } from "@/lib/editable-settings";
import { Search, ScrollText, ExternalLink, Share2, Link2, Image as ImageIcon } from "lucide-react";

// Laws Passed This Parliament (30 Nov 2026). Reads public.acts in Supabase (civic10ds-counts), refreshed every
// morning from the UK Parliament Bills API by the acts-refresh function. Descriptions are each Act's official long title.
// Share: the summary and every law can be shared as a branded image or as a link (#laws-passed, #law-<billId>).
const URL = "https://wnwflxbkjnrhmoetcvrf.supabase.co/rest/v1/acts?select=bill_id,title,royal_assent,category,department,sponsor,description,topic,url,updated_at&order=royal_assent.desc.nullsfirst,title.asc";
const KEY = "sb_publishable_265ynUMROQZDWuactZU_ww_l-L2gglJ"; // publishable key: read-only access to public tables, safe to show
const GREEN = "var(--c-ink)";
const INK = "var(--c-ink)";
const START = "9 July 2024";
const SRC = "Source: UK Parliament, Bills (Open Parliament Licence)";

type Act = { bill_id: number; title: string; royal_assent: string | null; category: string; department: string | null; sponsor: string | null; description: string; topic: string; url: string; updated_at: string };

const fmt = (d: string | null) => {
  if (!d) return "Waiting for Royal Assent";
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
};
const whoFor = (a: Act) =>
  a.category === "Government" ? (a.department ? "Government bill, " + a.department : "Government bill")
  : a.category === "Private Member's" ? "Private member's bill" + (a.sponsor ? ", brought in by " + a.sponsor : "")
  : "Local or private bill";

// ---------- share images ----------
type ShareSpec = { id: string; kicker: string; headline: string; figure?: string; figureNote?: string; body?: string; rows?: [string, string][]; foot: string };

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = String(text || "").split(/\s+/); const out: string[] = []; let cur = "";
  words.forEach((w) => { const t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; });
  if (cur) out.push(cur); return out;
}

async function renderShare(sp: ShareSpec): Promise<Blob> {
  try { await (document as any).fonts?.ready; await Promise.all(["500", "600", "700", "800"].map((w) => (document as any).fonts?.load?.(`${w} 40px Inter`))); } catch (e) {}
  const W = 1200, H = 675, L = 64, R = W - 64, F = "Inter, 'Helvetica Neue', Arial, sans-serif";
  const c = document.createElement("canvas"); c.width = W * 2; c.height = H * 2;
  const ctx = c.getContext("2d") as CanvasRenderingContext2D; ctx.scale(2, 2);
  ctx.fillStyle = "#FBFAF7"; ctx.fillRect(0, 0, W, H);
  ctx.font = `700 40px ${F}`; let hs = 40; let hl = wrap(ctx, sp.headline, R - L);
  if (hl.length > 2) { hs = 34; ctx.font = `700 ${hs}px ${F}`; hl = wrap(ctx, sp.headline, R - L).slice(0, 3); }
  const bandH = 104 + hl.length * hs * 1.18 + 26;
  ctx.fillStyle = GREEN; ctx.fillRect(0, 0, W, bandH);
  ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); (ctx as any).roundRect ? (ctx as any).roundRect(L, 36, 40, 40, 9) : ctx.rect(L, 36, 40, 40); ctx.fill();
  ctx.fillStyle = GREEN; ctx.font = `800 19px ${F}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("10", L + 20, 57);
  ctx.textAlign = "left"; ctx.fillStyle = "#FFFFFF"; ctx.font = `700 20px ${F}`; ctx.fillText("Civic 10DS", L + 54, 57);
  ctx.fillStyle = "#B5D2C4"; ctx.font = `600 18px ${F}`; ctx.textAlign = "right"; ctx.fillText(sp.kicker.toUpperCase(), R, 57);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#FFFFFF"; ctx.font = `700 ${hs}px ${F}`;
  hl.forEach((t, i) => ctx.fillText(t, L, 104 + hs + i * hs * 1.18));
  const top = bandH + 44, footY = H - 64;
  if (sp.figure) {
    ctx.fillStyle = GREEN; ctx.font = `800 120px ${F}`; ctx.fillText(sp.figure, L, top + 100);
    if (sp.figureNote) { ctx.fillStyle = "#1F2421"; ctx.font = `600 28px ${F}`; ctx.fillText(sp.figureNote, L, top + 150); }
    if (sp.rows) {
      const x = L + 520; sp.rows.forEach(([a, b], i) => {
        const y = top + 30 + i * 52; ctx.fillStyle = "#1F2421"; ctx.font = `500 24px ${F}`; ctx.textAlign = "left"; ctx.fillText(a, x, y);
        ctx.font = `700 24px ${F}`; ctx.textAlign = "right"; ctx.fillText(b, R, y); ctx.textAlign = "left";
        ctx.fillStyle = "#E6E4DD"; ctx.fillRect(x, y + 16, R - x, 1);
      });
    }
  } else if (sp.body) {
    ctx.fillStyle = "#1F2421"; ctx.font = `500 26px ${F}`;
    wrap(ctx, sp.body, R - L).slice(0, Math.floor((footY - top - 10) / 38)).forEach((t, i) => ctx.fillText(t, L, top + 26 + i * 38));
  }
  ctx.fillStyle = "#EFEDE6"; ctx.fillRect(0, footY, W, H - footY);
  ctx.fillStyle = "#5F635E"; ctx.font = `500 19px ${F}`; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(sp.foot, L, footY + 32);
  ctx.textAlign = "right"; ctx.fillStyle = GREEN; ctx.font = `700 20px ${F}`; ctx.fillText("civic10ds.co.uk", R, footY + 32);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("no image"))), "image/png"));
}

function ShareMenu({ spec, light }: { spec: () => ShareSpec; light?: boolean }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: any) => { const path: any[] = e.composedPath ? e.composedPath() : []; if (ref.current && !path.includes(ref.current)) setOpen(false); };
    document.addEventListener("pointerdown", h); return () => document.removeEventListener("pointerdown", h);
  }, [open]);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 2400); };
  const linkFor = (id: string) => window.location.origin + window.location.pathname + "?ref=share#" + id;
  async function shareImage() {
    setOpen(false); const sp = spec();
    try {
      const blob = await renderShare(sp);
      const file = new File([blob], `civic10ds-${sp.id}.png`, { type: "image/png" });
      const nav: any = navigator;
      if (nav.canShare && nav.canShare({ files: [file] })) {
        try { await nav.share({ files: [file], title: sp.headline, text: sp.headline + "\n" + linkFor(sp.id) }); } catch (e: any) { if (e && e.name !== "AbortError") throw e; }
        return;
      }
      const u = URL_.createObjectURL(blob); const a = document.createElement("a");
      a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL_.revokeObjectURL(u), 4000);
      flash("Image saved");
    } catch (e) { flash("Sorry, the image couldn't be made"); }
  }
  async function copyLink() {
    setOpen(false); const u = linkFor(spec().id);
    try { await navigator.clipboard.writeText(u); flash("Link copied"); } catch (e) { window.prompt("Copy this link", u); }
  }
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" aria-label="Share this" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        className={"inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors " + (light ? "text-white hover:bg-white/15" : "text-muted-foreground hover:bg-black/5")}>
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
const URL_ = globalThis.URL;

import { useEffect as useEffectMD, useState as useStateMD } from "react";

// More detail: this section starts closed so the page stays short. It opens when tapped, or when a link points into it.
const MD_ANCHOR = "laws-passed";
const MD_PREFIXES: string[] = ["law-", "laws"];
const MD_TITLE = "Laws passed this Parliament";
const MD_SUB = "Every Act since July 2024, by topic";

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
  const title = useTextSetting({ name: "acts-title", label: "Title", initialValue: "Laws Passed This Parliament" });
  const subtitle = useTextSetting({
    name: "acts-subtitle",
    label: "Subtitle",
    initialValue: "Every bill that has become law since the Parliament elected on 4 July 2024 first met, newest first. Each description is the Act's official long title, as published by Parliament.",
  });

  const [acts, setActs] = useState<Act[] | null>(null);
  const [pending, setPending] = useState<Act[]>([]);
  const [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState("All");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(URL, { headers: { apikey: KEY, Authorization: "Bearer " + KEY } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { const all: Act[] = Array.isArray(d) ? d : []; setActs(all.filter((a) => a.royal_assent)); setPending(all.filter((a) => !a.royal_assent)); })
      .catch(() => setFailed(true));
  }, []);

  // links: #laws-passed scrolls to this section; #law-<id> opens that law and scrolls to it
  useEffect(() => {
    if (!acts) return;
    const h = decodeURIComponent((window.location.hash || "").slice(1));
    const m = h.match(/^law-(\d+)$/);
    if (m) { setShowAll(true); setOpen(Number(m[1])); }
    if (h !== "laws-passed" && !m) return;
    const t = setTimeout(() => {
      const el = m ? rootRef.current?.querySelector<HTMLElement>('[data-law="' + m[1] + '"]') : rootRef.current;
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      if (m) { el.style.transition = "box-shadow .3s"; el.style.boxShadow = "inset 0 0 0 3px " + GREEN; setTimeout(() => { el.style.boxShadow = ""; }, 2400); }
    }, 400);
    return () => clearTimeout(t);
  }, [acts]);

  const topics = useMemo(() => {
    const c: Record<string, number> = {};
    (acts || []).forEach((a) => { c[a.topic] = (c[a.topic] || 0) + 1; });
    return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [acts]);

  const counts = useMemo(() => {
    const all = acts || [];
    return {
      total: all.length,
      gov: all.filter((a) => a.category === "Government").length,
      pmb: all.filter((a) => a.category === "Private Member's").length,
      local: all.filter((a) => a.category === "Private (local)").length,
    };
  }, [acts]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (acts || []).filter((a) => (topic === "All" || a.topic === topic) && (!s || (a.title + " " + a.description + " " + (a.department || "") + " " + (a.sponsor || "")).toLowerCase().includes(s)));
  }, [acts, topic, q]);
  const visible = showAll || q || topic !== "All" ? shown : shown.slice(0, 12);
  const updated = acts && acts.length ? acts.map((a) => a.updated_at).sort().pop() : null;

  const summarySpec = (): ShareSpec => ({
    id: "laws-passed", kicker: "Laws passed this Parliament",
    headline: `${counts.total} Acts have become law since the current Parliament first met on ${START}`,
    figure: String(counts.total), figureNote: "Acts given Royal Assent",
    rows: [["Government bills", String(counts.gov)], ["Private members' bills", String(counts.pmb)], ["Local and private", String(counts.local)]],
    foot: SRC,
  });
  const lawSpec = (a: Act) => (): ShareSpec => ({
    id: "law-" + a.bill_id, kicker: a.topic,
    headline: `${a.title} became law on ${fmt(a.royal_assent)}`,
    body: a.description + "  (" + whoFor(a) + ")",
    foot: SRC,
  });

  return (
    <div ref={rootRef} id="laws-passed" className="container py-8 md:py-10" style={{ scrollMarginTop: 80 }}>
      <div className="content space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Parliament</p>
          <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            <ScrollText className="h-6 w-6 shrink-0 text-primary" />
            {title}
          </h2>
          <p className="max-w-3xl text-muted-foreground">{subtitle}</p>
        </div>

        {failed ? (
          <div className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">The list of laws could not be loaded just now. Please try again later, or see <a className="font-medium text-foreground underline underline-offset-2" href="https://bills.parliament.uk/" target="_blank" rel="noopener noreferrer">Parliament's Bills website</a>.</div>
        ) : !acts ? (
          <div className="h-40 animate-pulse rounded-xl border bg-card" />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative rounded-xl p-5 text-white shadow-sm" style={{ background: GREEN }}>
                <div className="absolute right-2 top-2"><ShareMenu spec={summarySpec} light /></div>
                <p className="pr-10 text-xs font-semibold uppercase tracking-wider text-white/80">Became law</p>
                <p className="mt-1 text-4xl font-bold tracking-tight">{counts.total}</p>
                <p className="mt-1 text-sm text-white/90">Acts since {START}</p>
              </div>
              {[
                ["Government bills", counts.gov, "Brought in by ministers"],
                ["Private members' bills", counts.pmb, "Brought in by individual MPs and peers"],
                ["Local and private", counts.local, "For a particular place or body"],
              ].map(([l, n, d]) => (
                <div key={l as string} className="rounded-xl border bg-card p-5 shadow-sm" style={{ borderTop: `4px solid ${GREEN}` }}>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{l}</p>
                  <p className="mt-1 text-3xl font-bold tracking-tight text-foreground">{n}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{d}</p>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <label className="relative block max-w-xl">
                <span className="sr-only">Search the laws</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, for example renters or sentencing"
                  className="h-11 w-full rounded-lg border bg-card pl-9 pr-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-[var(--c-ink)]" />
              </label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by topic">
                {[["All", counts.total] as [string, number], ...topics].map(([t, n]) => (
                  <button key={t} type="button" onClick={() => setTopic(t)} aria-pressed={topic === t}
                    className={"rounded-full border px-3 py-1.5 text-sm font-medium transition-colors " + (topic === t ? "border-[var(--c-ink)] bg-[var(--c-ink)] text-white" : "bg-card text-foreground hover:border-[var(--c-ink)]")}>
                    {t} <span className={topic === t ? "text-white/80" : "text-muted-foreground"}>{n}</span>
                  </button>
                ))}
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">No laws match that search.</div>
            ) : (
              <ul className="divide-y rounded-xl border bg-card shadow-sm">
                {visible.map((a) => {
                  const isOpen = open === a.bill_id;
                  return (
                    <li key={a.bill_id} id={"law-" + a.bill_id} data-law={a.bill_id} className="relative p-4 pr-14 md:p-5 md:pr-16" style={{ scrollMarginTop: 80 }}>
                      <div className="absolute right-2 top-3 md:right-3 md:top-4"><ShareMenu spec={lawSpec(a)} /></div>
                      <button type="button" onClick={() => setOpen(isOpen ? null : a.bill_id)} aria-expanded={isOpen} className="flex w-full flex-col gap-1 text-left md:flex-row md:items-baseline md:justify-between md:gap-4">
                        <span className="font-semibold text-foreground">{a.title}</span>
                        <span className="shrink-0 text-sm text-muted-foreground">{fmt(a.royal_assent)}</span>
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="whitespace-nowrap rounded-full bg-[var(--c-raised)] px-2 py-0.5 font-medium text-[var(--c-ink)]">{a.topic}</span>
                        <span>{whoFor(a)}</span>
                      </div>
                      <p className={"mt-2 text-sm leading-relaxed text-muted-foreground " + (isOpen ? "" : "line-clamp-2")}>{a.description}</p>
                      {isOpen ? (
                        <a href={a.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-2" style={{ color: GREEN }}>
                          Every stage of this law on Parliament's website <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <button type="button" onClick={() => setOpen(a.bill_id)} className="mt-1 text-sm font-medium underline underline-offset-2" style={{ color: GREEN }}>Read more</button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {!showAll && !q && topic === "All" && shown.length > visible.length ? (
              <button type="button" onClick={() => setShowAll(true)} className="rounded-lg border bg-card px-4 py-2 text-sm font-medium text-foreground hover:border-[var(--c-ink)]">
                Show all {shown.length} laws
              </button>
            ) : null}

            <div className="max-w-3xl space-y-2 text-sm text-muted-foreground">
              {pending.length ? (
                <p><b className="text-foreground">Waiting for Royal Assent:</b> {pending.map((p, i) => (<span key={p.bill_id}>{i ? "; " : ""}<a href={p.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{p.title}</a></span>))}. These have passed both Houses and will be added once Royal Assent is recorded.</p>
              ) : null}
              <p><b className="text-foreground">Becoming law is not the same as being in force.</b> Many Acts take effect in stages, sometimes years after Royal Assent, and some parts only start when ministers make further regulations.</p>
              <p>The list covers the whole of this Parliament, under each Prime Minister, and includes every Act, not a selection. Topics are given by fixed rules from each Act's title and the department responsible. Civic 10DS does not comment on whether a law is good or bad.</p>
              <p className="text-xs">Source: <a href="https://bills.parliament.uk/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">UK Parliament, Bills</a>, under the Open Parliament Licence. Checked every morning{updated ? ", last on " + new Date(updated).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : ""}.</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
