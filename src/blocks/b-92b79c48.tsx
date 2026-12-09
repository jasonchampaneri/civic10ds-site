import { Share2, Link2, Image as ImageIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
const GREEN = "var(--c-ink)";
const INK = "var(--c-ink)";
const MUTED = "var(--c-muted)";
const LINE = "var(--c-raised)";
const CREAM = "var(--c-bg)";

const kpis = [
  {
    label: "In prison",
    value: "10,217",
    line: "foreign nationals in prison in England and Wales, 11.6% of all 87,712 prisoners, at 30 September 2026",
    change: "Down from 10,737 (12.3%) a year before",
    src: "Ministry of Justice",
    lead: true,
  },
  {
    label: "Entering prison",
    value: "17.9%",
    line: "of people arriving in prison on remand or to serve a sentence were foreign nationals, April to June 2026 (2,741 of 15,353 first receptions)",
    change: "Higher than their share of prisoners, mainly because more are held on remand",
    src: "Ministry of Justice",
  },
  {
    label: "Cautions and convictions",
    value: "13.1%",
    line: "of cautions and convictions in England and Wales in 2024 were of non-UK citizens (43,250)",
    change: "Not routinely published. From a Freedom of Information reply",
    src: "Ministry of Justice, via the Migration Observatory",
  },
  {
    label: "Returned after a crime",
    value: "5,995",
    line: "foreign national offenders returned from the UK in the year to September 2026",
    change: "Up 10% on the year before. Includes deportations and voluntary returns",
    src: "Home Office",
  },
];

const shares = [
  { label: "Adults who are not UK citizens (estimate, 2025)", v: 13.5, note: "Migration Observatory analysis of ONS data", base: true },
  { label: "Prisoners, 30 Sept 2026", v: 11.6, note: "Ministry of Justice" },
  { label: "Cautions and convictions, 2024", v: 13.1, note: "Ministry of Justice (FOI)" },
  { label: "First entries to prison, Apr to Jun 2026", v: 17.9, note: "Ministry of Justice" },
];

const remand = [
  { label: "Foreign nationals", v: 33.1, n: "3,381 of 10,217" },
  { label: "British nationals", v: 16.0, n: "12,390 of 77,307" },
];

const top = [
  ["Albanian", 878], ["Irish", 707], ["Polish", 625], ["Romanian", 577], ["Indian", 392],
  ["Jamaican", 352], ["Afghan", 341], ["Iranian", 323], ["Pakistani", 322], ["Iraqi", 288],
];

const notShown = [
  "Immigration status. The figures record nationality only, so they cannot show whether someone is an asylum seeker, on a visa or here without permission.",
  "Migrants who became British. People who have become UK citizens are counted as British.",
  "Crime that never reaches court. Most crimes do not lead to a caution or conviction, so these figures are not a measure of how much crime any group commits.",
  "Checked nationality. In prison records nationality is what the prisoner says it is, and prisons do not check it.",
  "Only people held for a crime. The prison count also includes a small number of people held for non-criminal reasons, such as immigration detainees kept in prison after their sentence ends.",
  "Age. Foreign nationals in the UK are more likely than British citizens to be young adults, the age group most likely to be convicted.",
];

const sources = [
  ["Offender management statistics quarterly: April to June 2026 (prison population at 30 September 2026), Ministry of Justice, 29 October 2026", "https://www.gov.uk/government/statistics/offender-management-statistics-quarterly-april-to-june-2026"],
  ["Immigration system statistics, year ending September 2026: returns, Home Office, 26 November 2026", "https://www.gov.uk/government/statistics/immigration-system-statistics-year-ending-september-2026/how-many-people-are-returned-from-the-uk"],
  ["Migrants and crime in the UK, Migration Observatory, University of Oxford, August 2026", "https://migrationobservatory.ox.ac.uk/resources/briefings/migrants-and-crime-in-the-uk/"],
];

// Recommended by the Ministry of Justice (OMSQ team, 24 Nov 2026) for further information and caveats
const mojGuides = [
  ["Guide to offender management statistics: where the figures come from and how they are produced", "https://assets.publishing.service.gov.uk/media/6a6a3caccceb23e8678976c3/Guide_to_Offender_Management_Statistics.pdf"],
  ["Commentary on the latest figures, including what is driving the trends", "https://www.gov.uk/government/statistics/offender-management-statistics-quarterly-april-to-june-2026"],
];

// Recommended by the Home Office (Migration Statistics, 2 Dec 2026)
const hoGuides = [
  ["Immigration system statistics: all releases and data tables, Home Office", "https://www.gov.uk/government/collections/immigration-statistics-quarterly-release"],
  ["User guide to immigration system statistics, Home Office", "https://www.gov.uk/government/publications/user-guide-to-home-office-immigration-statistics--9/user-guide-to-immigration-statistics"],
];

// ---------- Share a card: a branded image, or a link that jumps to the card ----------
type ShareSpec = {
  id: string;
  title: string;
  headline: string;
  date?: string;
  figure?: string;
  figureNote?: string;
  change?: string;
  bars?: { label: string; value: number; text: string; hi?: boolean }[];
  table?: { head: string[]; rows: string[][] };
  foot: string;
};

function sWrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = String(text || "").split(/\s+/);
  const out: string[] = [];
  let cur = "";
  words.forEach((w) => {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t;
  });
  if (cur) out.push(cur);
  return out;
}

async function renderShare(sp: ShareSpec): Promise<Blob> {
  try {
    await (document as any).fonts?.ready;
    await Promise.all(["500", "600", "700", "800"].map((w) => (document as any).fonts?.load?.(`${w} 40px Inter`)));
  } catch (e) {}
  const W = 1200, H = 675, L = 64, R = W - 64;
  const F = "Inter, 'Helvetica Neue', Arial, sans-serif";
  const c = document.createElement("canvas");
  c.width = W * 2; c.height = H * 2;
  const ctx = c.getContext("2d") as CanvasRenderingContext2D;
  ctx.scale(2, 2);
  ctx.fillStyle = "#FBFAF7"; ctx.fillRect(0, 0, W, H);
  ctx.font = `700 40px ${F}`;
  let hl = sWrap(ctx, sp.headline, R - L);
  let hs = 40;
  if (hl.length > 2) { hs = 34; ctx.font = `700 ${hs}px ${F}`; hl = sWrap(ctx, sp.headline, R - L).slice(0, 3); }
  const bandH = 104 + hl.length * hs * 1.18 + 26;
  ctx.fillStyle = GREEN; ctx.fillRect(0, 0, W, bandH);
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath(); (ctx as any).roundRect ? (ctx as any).roundRect(L, 36, 40, 40, 9) : ctx.rect(L, 36, 40, 40); ctx.fill();
  ctx.fillStyle = GREEN; ctx.font = `800 19px ${F}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("10", L + 20, 57);
  ctx.textAlign = "left"; ctx.fillStyle = "#FFFFFF"; ctx.font = `700 20px ${F}`;
  ctx.fillText("Civic 10DS", L + 54, 57);
  ctx.fillStyle = "#B5D2C4"; ctx.font = `600 18px ${F}`; ctx.textAlign = "right";
  ctx.fillText(("Foreign Nationals and Crime" + (sp.date ? " · " + sp.date : "")).toUpperCase(), R, 57);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#FFFFFF"; ctx.font = `700 ${hs}px ${F}`;
  hl.forEach((t, i) => ctx.fillText(t, L, 104 + hs + i * hs * 1.18));
  const top = bandH + 44, footY = H - 64;
  if (sp.figure) {
    ctx.fillStyle = GREEN; ctx.font = `800 120px ${F}`; ctx.fillText(sp.figure, L, top + 100);
    ctx.fillStyle = "#1F2421"; ctx.font = `600 28px ${F}`;
    if (sp.figureNote) ctx.fillText(sp.figureNote, L, top + 150);
    if (sp.change) { ctx.fillStyle = "#5F635E"; ctx.font = `500 24px ${F}`; sWrap(ctx, sp.change, R - L).slice(0, 2).forEach((t, i) => ctx.fillText(t, L, top + 194 + i * 32)); }
  } else if (sp.bars) {
    const n = sp.bars.length, rowH = Math.min(78, (footY - top - 20) / n), max = Math.max(...sp.bars.map((b) => b.value)) * 1.15;
    sp.bars.forEach((b, i) => {
      const y = top + i * rowH;
      ctx.fillStyle = "#1F2421"; ctx.font = `${b.hi ? 700 : 600} 22px ${F}`; ctx.textAlign = "left"; ctx.fillText(b.label, L, y + 22);
      ctx.textAlign = "right"; ctx.font = `700 22px ${F}`; ctx.fillText(b.text, R, y + 22); ctx.textAlign = "left";
      ctx.fillStyle = "#EFEDE6"; ctx.fillRect(L, y + 34, R - L, 16);
      ctx.fillStyle = b.hi ? "#9DB8A8" : GREEN; ctx.fillRect(L, y + 34, (R - L) * (b.value / max), 16);
    });
  } else if (sp.table) {
    const rows = sp.table.rows, colW = (R - L - 40) / 2, perCol = Math.ceil(rows.length / 2), rh = Math.min(44, (footY - top - 10) / perCol);
    rows.forEach((r, i) => {
      const col = Math.floor(i / perCol), x = L + col * (colW + 40), y = top + (i % perCol) * rh;
      ctx.fillStyle = "#1F2421"; ctx.font = `500 24px ${F}`; ctx.textAlign = "left"; ctx.fillText(r[0], x, y + 26);
      ctx.font = `700 24px ${F}`; ctx.textAlign = "right"; ctx.fillText(r[1], x + colW, y + 26); ctx.textAlign = "left";
      ctx.fillStyle = "#E6E4DD"; ctx.fillRect(x, y + rh - 4, colW, 1);
    });
  }
  ctx.fillStyle = "#EFEDE6"; ctx.fillRect(0, footY, W, H - footY);
  ctx.fillStyle = "#5F635E"; ctx.font = `500 19px ${F}`; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText(sp.foot, L, footY + 32);
  ctx.textAlign = "right"; ctx.fillStyle = GREEN; ctx.font = `700 20px ${F}`; ctx.fillText("civic10ds.co.uk", R, footY + 32);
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
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 2400); };
  const linkFor = (id: string) => window.location.origin + window.location.pathname + "?ref=share#" + id;
  async function shareImage() {
    setOpen(false);
    const sp = spec();
    try {
      const blob = await renderShare(sp);
      const file = new File([blob], `civic10ds-${sp.id}.png`, { type: "image/png" });
      const nav: any = navigator;
      if (nav.canShare && nav.canShare({ files: [file] })) {
        try { await nav.share({ files: [file], title: sp.headline, text: sp.headline + "\n" + linkFor(sp.id) }); } catch (e: any) { if (e && e.name !== "AbortError") throw e; }
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      flash("Image saved");
    } catch (e) {
      flash("Sorry, the image couldn't be made");
    }
  }
  async function copyLink() {
    setOpen(false);
    const u = linkFor(spec().id);
    try { await navigator.clipboard.writeText(u); flash("Link copied"); } catch (e) { window.prompt("Copy this link", u); }
  }
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" aria-label="Share this" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-black/5" style={{ color: "inherit" }}>
        <Share2 className="h-4 w-4" />
      </button>
      {open ? (
        <div className="absolute right-0 top-10 z-30 w-52 overflow-hidden rounded-xl border bg-white py-1 text-sm normal-case tracking-normal shadow-lg" style={{ color: INK }}>
          <button type="button" onClick={shareImage} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left font-medium hover:bg-black/5">
            <ImageIcon className="h-4 w-4 shrink-0" style={{ color: GREEN }} /> Share image
          </button>
          <button type="button" onClick={copyLink} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left font-medium hover:bg-black/5">
            <Link2 className="h-4 w-4 shrink-0" style={{ color: GREEN }} /> Copy link to this
          </button>
        </div>
      ) : null}
      {msg ? (
        <span role="status" className="absolute right-0 top-10 z-30 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-white shadow" style={{ backgroundColor: GREEN }}>{msg}</span>
      ) : null}
    </div>
  );
}

function Card({ children, className = "", spec }: { children: any; className?: string; spec?: () => ShareSpec }) {
  const id = spec ? spec().id : undefined;
  return (
    <div id={id} data-share-id={id} className={"relative rounded-2xl bg-white overflow-hidden flex flex-col " + className} style={{ borderTop: `3px solid ${GREEN}`, boxShadow: "0 1px 2px rgba(0,0,0,.06)", scrollMarginTop: 80 }}>
      {spec ? <div className="absolute right-3 top-3 z-10" style={{ color: MUTED }}><ShareMenu spec={spec} /></div> : null}
      {children}
    </div>
  );
}

const SRC = "Source: Ministry of Justice, Offender management statistics";
const kpiSpecs: Record<string, ShareSpec> = {
  "In prison": { id: "fnc-prison", title: "Foreign nationals in prison", headline: "10,217 foreign nationals were in prison in England and Wales at 30 September 2026", date: "30 September 2026", figure: "10,217", figureNote: "11.6% of all 87,712 prisoners", change: "▼ Down from 10,737 (12.3%) a year before", foot: SRC },
  "Entering prison": { id: "fnc-entering", title: "Foreign nationals entering prison", headline: "17.9% of people entering prison in April to June 2026 were foreign nationals", date: "April to June 2026", figure: "17.9%", figureNote: "2,741 of 15,353 first receptions", change: "Higher than their share of prisoners, mainly because more are held on remand", foot: SRC },
  "Cautions and convictions": { id: "fnc-convictions", title: "Cautions and convictions", headline: "13.1% of cautions and convictions in England and Wales in 2024 were of non-UK citizens", date: "2024", figure: "13.1%", figureNote: "43,250 cautions and convictions", change: "Not routinely published. From a Freedom of Information reply", foot: "Source: Ministry of Justice (FOI), via the Migration Observatory" },
  "Returned after a crime": { id: "fnc-returns", title: "Foreign offenders returned", headline: "5,995 foreign national offenders were returned from the UK in the year to September 2026", date: "Year to September 2026", figure: "5,995", figureNote: "deportations and voluntary returns", change: "▲ Up 10% on the year before", foot: "Source: Home Office, immigration system statistics" },
};
const sharesSpec = (): ShareSpec => ({ id: "fnc-shares", title: "How the Shares Compare", headline: "Foreign nationals' share of prisoners, convictions and prison entries, next to their share of adults", date: "Latest figures", bars: shares.map((s) => ({ label: s.label, value: s.v, text: s.v.toFixed(1) + "%", hi: !!s.base })), foot: "Sources: Ministry of Justice; Migration Observatory analysis of ONS data" });
const remandSpec = (): ShareSpec => ({ id: "fnc-remand", title: "Held on Remand", headline: "33% of foreign national prisoners were on remand, against 16% of British prisoners", date: "30 September 2026", bars: remand.map((r) => ({ label: r.label, value: r.v, text: r.v.toFixed(0) + "% (" + r.n + ")" })), foot: SRC });
const topSpec = (): ShareSpec => ({ id: "fnc-nationality", title: "Foreign Nationals in Prison, by Nationality", headline: "The ten largest groups of foreign nationals in prison in England and Wales", date: "30 September 2026", table: { head: ["Nationality", "In prison"], rows: top.map(([n, v]) => [String(n), (v as number).toLocaleString("en-GB")]) }, foot: SRC });

function Foot({ src }: { src: string }) {
  return (
    <div className="mt-auto flex items-center justify-between px-5 py-2.5 text-[11px] text-white" style={{ background: GREEN }}>
      <span className="font-semibold">Civic 10 Downing Street</span>
      <span className="opacity-80 text-right">{src}</span>
    </div>
  );
}

export default function Block() {
  const max = 20;
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = decodeURIComponent((window.location.hash || "").slice(1));
    if (!id) return;
    const t = setTimeout(() => {
      const el = rootRef.current?.querySelector(`[data-share-id="${id}"]`) as HTMLElement | null;
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.style.transition = "box-shadow .3s";
      el.style.boxShadow = "0 0 0 3px " + GREEN;
      setTimeout(() => { el.style.boxShadow = ""; }, 2200);
    }, 600);
    return () => clearTimeout(t);
  }, []);
  return (
    <div ref={rootRef} className="container" style={{ background: CREAM }}>
      <div className="content py-8 md:py-10" style={{ color: INK }}>
        <div id="foreign-nationals-and-crime" className="mb-6 max-w-3xl">
          <div className="text-sm mb-3" style={{ color: MUTED }}><a href="/immigration" className="underline" style={{ color: GREEN }}>Immigration</a> <span className="mx-1">›</span> Foreign Nationals and Crime</div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">Foreign Nationals and Crime</h1>
          <p className="text-[15px] leading-relaxed" style={{ color: MUTED }}>
            What the official figures say about foreign nationals in prison, in the courts and returned to other countries after a crime, in England and Wales.
            The figures record <strong style={{ color: INK }}>nationality, not immigration status</strong>: a migrant who has become a British citizen counts as British,
            and none of these figures says whether someone is an asylum seeker or here on a visa.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {kpis.map((k) => (
            <div key={k.label} id={kpiSpecs[k.label].id} data-share-id={kpiSpecs[k.label].id} className="relative rounded-2xl p-4 flex flex-col" style={k.lead ? { background: GREEN, color: "var(--c-card)" } : { background: "var(--c-card)", border: `1px solid ${LINE}` }}>
              <div className="absolute right-2 top-2 z-10" style={{ color: k.lead ? "var(--c-card)" : MUTED }}><ShareMenu spec={() => kpiSpecs[k.label]} /></div>
              <div className="text-[11px] font-semibold uppercase tracking-wider mb-1 pr-8" style={{ opacity: k.lead ? 0.85 : 1, color: k.lead ? "var(--c-card)" : MUTED }}>{k.label}</div>
              <div className="text-3xl font-bold tracking-tight">{k.value}</div>
              <div className="text-[13px] leading-snug mt-1" style={{ opacity: k.lead ? 0.9 : 1, color: k.lead ? "var(--c-card)" : MUTED }}>{k.line}</div>
              <div className="text-[12px] font-semibold mt-2">{k.change}</div>
              <div className="text-[11px] mt-auto pt-3" style={{ opacity: 0.75 }}>Source: {k.src}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <Card spec={sharesSpec}>
            <div className="p-5">
              <h3 className="text-lg font-bold pr-10">How the Shares Compare</h3>
              <p className="text-[13px] mb-4" style={{ color: MUTED }}>Foreign nationals' share of each group, next to their share of the adult population.</p>
              {shares.map((s) => (
                <div key={s.label} className="mb-3">
                  <div className="flex justify-between text-[13px] mb-1">
                    <span className={s.base ? "font-semibold" : ""}>{s.label}</span>
                    <span className="font-bold">{s.v.toFixed(1)}%</span>
                  </div>
                  <div className="h-2.5 rounded-full" style={{ background: "#EFECE3" }}>
                    <div className="h-2.5 rounded-full" style={{ width: `${(s.v / max) * 100}%`, background: s.base ? "#9DB8A8" : GREEN }} />
                  </div>
                </div>
              ))}
              <p className="text-[12px] mt-3 leading-snug" style={{ color: MUTED }}>
                The population figure comes from the Migration Observatory's analysis of ONS survey data. There is no up-to-date official count of the adult population by nationality.
              </p>
            </div>
            <Foot src="Ministry of Justice · Migration Observatory analysis of ONS data" />
          </Card>

          <Card spec={remandSpec}>
            <div className="p-5">
              <h3 className="text-lg font-bold pr-10">Held on Remand</h3>
              <p className="text-[13px] mb-4" style={{ color: MUTED }}>Share of prisoners who are waiting for trial or sentence rather than serving a sentence, 30 September 2026.</p>
              {remand.map((r) => (
                <div key={r.label} className="mb-3">
                  <div className="flex justify-between text-[13px] mb-1">
                    <span>{r.label}</span>
                    <span><strong>{r.v.toFixed(0)}%</strong> <span style={{ color: MUTED }}>({r.n})</span></span>
                  </div>
                  <div className="h-2.5 rounded-full" style={{ background: "#EFECE3" }}>
                    <div className="h-2.5 rounded-full" style={{ width: `${r.v * 2}%`, background: GREEN }} />
                  </div>
                </div>
              ))}
              <p className="text-[13px] mt-3 leading-snug">
                Foreign nationals are about twice as likely to be on remand. They are less likely to be granted bail, which is why their share of people entering prison is higher than their share of prisoners. Some people on remand are later found not guilty.
              </p>
            </div>
            <Foot src="Ministry of Justice" />
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <Card spec={topSpec}>
            <div className="p-5">
              <h3 className="text-lg font-bold pr-10">Foreign Nationals in Prison, by Nationality</h3>
              <p className="text-[13px] mb-3" style={{ color: MUTED }}>The ten largest groups, 30 September 2026. These are counts, not rates.</p>
              <table className="w-full text-[13px]">
                <tbody>
                  {top.map(([n, v], i) => (
                    <tr key={n as string} style={{ borderTop: i ? `1px solid ${LINE}` : "none" }}>
                      <td className="py-1.5">{n}</td>
                      <td className="py-1.5 text-right font-semibold">{(v as number).toLocaleString("en-GB")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-[12px] mt-3 leading-snug" style={{ color: MUTED }}>
                Nationalities with larger communities in the UK will tend to have more people in prison. Official population figures by nationality are not up to date enough to turn these counts into rates.
              </p>
              <div className="mt-3 rounded-xl p-3 text-[12px] leading-snug" style={{ background: "var(--c-raised)" }}>
                <strong>Home Office advice:</strong> "Published nationality counts should not be used to infer rates among nationality groups in the UK and caution should be taken on direct comparisons with wider population groups taking account of demographic and methodological factors."
              </div>
            </div>
            <Foot src="Ministry of Justice" />
          </Card>

          <Card>
            <div className="p-5">
              <h3 className="text-lg font-bold">What These Figures Do Not Show</h3>
              <ul className="mt-3 space-y-2.5">
                {notShown.map((t) => (
                  <li key={t} className="flex gap-2 text-[13px] leading-snug">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: GREEN }} />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 rounded-xl p-3 text-[13px] leading-snug" style={{ background: "var(--c-raised)" }}>
                <strong>Convictions by nationality are not published routinely.</strong> In June 2026 the Information Commissioner ruled that the Ministry of Justice should release convictions by nationality and offence for 2018 to 2024. The Ministry has appealed to the tribunal, which has not yet ruled. We will add the figures if they are released.
              </div>
            </div>
            <Foot src="Civic 10DS" />
          </Card>
        </div>

        <div className="text-[12px] leading-relaxed" style={{ color: MUTED }}>
          <div className="font-semibold mb-1" style={{ color: INK }}>Sources</div>
          {sources.map(([t, u]) => (
            <div key={u} className="py-1"><a href={u} target="_blank" rel="noopener noreferrer" className="inline-block py-1 underline" style={{ color: GREEN }}>{t}</a></div>
          ))}
          <div className="font-semibold mt-4 mb-1" style={{ color: INK }}>More Detail and Caveats from the Ministry of Justice</div>
          <div className="py-1">The Ministry of Justice recommends its own published material for more detail and caveats: the notes in the "Notes" tab of each set of data tables, and the documents below.</div>
          {mojGuides.map(([t, u]) => (
            <div key={u} className="py-1"><a href={u} target="_blank" rel="noopener noreferrer" className="inline-block py-1 underline" style={{ color: GREEN }}>{t}</a></div>
          ))}
          <div className="font-semibold mt-4 mb-1" style={{ color: INK }}>More Detail and Caveats from the Home Office</div>
          <div className="py-1">For the returns figures, the Home Office recommends its user guide and the "Notes" pages of each set of data tables.</div>
          {hoGuides.map(([t, u]) => (
            <div key={u} className="py-1"><a href={u} target="_blank" rel="noopener noreferrer" className="inline-block py-1 underline" style={{ color: GREEN }}>{t}</a></div>
          ))}
          <div className="mt-3">See also: <a href="/immigration" className="underline" style={{ color: GREEN }}>Immigration</a> · <a href="/small-boat-channel-crossings" className="underline" style={{ color: GREEN }}>Small boat crossings</a> · <a href="/justice-policing" className="underline" style={{ color: GREEN }}>Justice and policing</a></div>
          <div className="mt-2">Words on this page, explained in the <a href="/glossary" className="underline" style={{ color: GREEN }}>Glossary</a>: <a href="/glossary#foreign-national-offender" className="underline" style={{ color: GREEN }}>foreign national offender</a> · <a href="/glossary#remand" className="underline" style={{ color: GREEN }}>remand</a> · <a href="/glossary#caution" className="underline" style={{ color: GREEN }}>caution and conviction</a> · <a href="/glossary#returns" className="underline" style={{ color: GREEN }}>returns</a> · <a href="/glossary#estimate" className="underline" style={{ color: GREEN }}>estimates</a> · <a href="/glossary#rolling-year" className="underline" style={{ color: GREEN }}>year to</a>.</div>
          <div className="mt-2">Next updates: prison figures for 31 December 2026 in January 2027; Home Office returns for the year to December 2026 in February 2027. Prison figures cover England and Wales only.</div>
        </div>
      </div>
    </div>
  );
}
