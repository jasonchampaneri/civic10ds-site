import { datasource, useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, ArrowRight, X, ShieldCheck, MessageCircleQuestion, Link2, Check, Smartphone } from "lucide-react";

// The iPhone app (live on the App Store from 23 Nov 2026)
const APP_URL = "https://apps.apple.com/gb/app/civic-10ds/id6826836419";
import { useEffect, useMemo, useRef, useState } from "react";

const ds = datasource.define({ search: "search", updates: "updates", audits: "audits", calendar: "calendar" });

// Coming up: next official releases (Release_Calendar tab, rebuilt every morning from the GOV.UK release calendar)
const calSelect = q.select({ date: "Date", day: "Day", time: "Time", topic: "Topic", pageLink: "Page link" });
function isoDay(v: unknown): string {
  const s = String(v ?? "").trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toISOString().slice(0, 10);
}

// Search (same fields and logic as the original search block)
const sel = q.select({ title: "Title", path: "Path", desc: "Description", kw: "Keywords", section: "Section", show: "Show" });
// Latest updates and accuracy audit (same fields as the original updates block)
const updSelect = q.select({ date: "Date", update: "Update", link: "Link", sort: "Sort", show: "Show" });
const auditSelect = q.select({
  label: "Audit Date Label",
  pages: "Pages Checked",
  checks: "Checks Made",
  found: "Issues Found",
  fixed: "Issues Fixed",
  next: "Next Audit Due",
  sort: "Sort",
  show: "Show",
});

// "Ask a question": plain-English questions, each answered with a live figure (Guide_Questions tab, via the feed)
const FEED = "https://script.google.com/macros/s/AKfycbwsm7oNfC6rWvgaYhcS9zb2gbbd1iLSUu0_gpWG9sLJ2JKOT-ex_CIiXLulHPsTj0E0/exec";
type Q = { id: string; q: string; a: string; also: string[]; topic: string; path: string; example: boolean; source?: string };

const str = (v: unknown) => String(v ?? "").trim();
const norm = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9£\s]/g, " ").replace(/\s+/g, " ").trim();
const stem = (w: string) => (w.length > 3 ? w.replace(/(ing|es|s)$/, "") : w);
// words that do not tell us what someone is asking about
const STOP = new Set("how many much what is are the a an of in on to do does did there uk britain british who which where when why was were be been can i my we our it its for and or with by at this that than have has get give all just".split(" "));
function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, ""));
  return isNaN(n) ? null : n;
}

// Section anchors live inside other blocks' shadow roots, so find them by walking every shadow root.
function findById(id: string): HTMLElement | null {
  const walk = (root: Document | ShadowRoot): HTMLElement | null => {
    const el = (root as any).getElementById ? (root as any).getElementById(id) : null;
    if (el) return el as HTMLElement;
    const all = root.querySelectorAll("*");
    for (let i = 0; i < all.length; i++) {
      const sr = (all[i] as any).shadowRoot as ShadowRoot | null;
      if (sr) {
        const f = walk(sr);
        if (f) return f;
      }
    }
    return null;
  };
  return walk(document);
}
function jump(e: any, id: string) {
  const el = findById(id);
  if (el) {
    e.preventDefault();
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    try { history.replaceState(null, "", "#" + id); } catch (err) {}
  }
}

const JUMPS = [
  { id: "glance", label: "At a glance" },
  { id: "topics", label: "Topics" },
  { id: "money", label: "Polls and money" },
  { id: "world", label: "UK vs the world" },
];

/** One answered question: the answer in big friendly type, where it comes from, and the page that explains it. */
function AnswerCard({ item, onClose }: { item: Q; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = "https://www.civic10ds.co.uk/?ask=" + encodeURIComponent(item.id);
  const copy = async () => {
    try {
      if ((navigator as any).share && window.matchMedia("(max-width: 767px)").matches) {
        await (navigator as any).share({ title: item.q, text: item.a, url: link });
        return;
      }
      await navigator.clipboard.writeText(item.q + " " + item.a + " " + link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {}
  };
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--c-ink)]/25 bg-[var(--c-card)] shadow-sm" aria-live="polite">
      <div className="flex items-start justify-between gap-3 px-4 pt-4 md:px-5">
        <p className="flex items-start gap-2 text-[15px] font-semibold text-[var(--c-ink)]">
          <MessageCircleQuestion className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{item.q}</span>
        </p>
        <button type="button" aria-label="Close answer" onClick={onClose} className="-mr-1 -mt-1 rounded-full p-1.5 text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      <p className="px-4 pb-3 pt-2 text-[19px] font-bold leading-snug text-[var(--c-ink)] md:px-5 md:text-[22px]">{item.a}</p>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--c-raised)] bg-white/60 px-4 py-2.5 md:px-5">
        <span className="text-xs text-muted-foreground">{item.source ? "Source: " + item.source : "Civic 10DS"}</span>
        <span className="flex items-center gap-2">
          <button type="button" onClick={copy} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--c-line)] bg-white px-3 text-[13px] font-semibold text-[var(--c-ink)] hover:border-[var(--c-ink)]">
            {copied ? <Check className="h-3.5 w-3.5 text-[var(--c-ink)]" /> : <Link2 className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Share"}
          </button>
          <a href={item.path} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--c-ink)] px-3.5 text-[13px] font-semibold text-white no-underline hover:bg-[var(--c-ink)]">
            See the full picture
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </span>
      </div>
    </div>
  );
}

export default function Block() {
  const heading = useTextSetting({ name: "heading", label: "Headline", initialValue: "See how the UK is really doing" });
  const intro = useTextSetting({
    name: "intro",
    label: "Intro line",
    initialValue: "Official UK figures on tax, the NHS, schools, crime and more. Every number links to its source.",
  });
  const introShort = useTextSetting({ name: "introShort", label: "Intro line (phone)", initialValue: "Official UK figures. Every number links to its source." });
  const placeholder = useTextSetting({ name: "placeholder", label: "Search box hint", initialValue: "Ask a question, e.g. how much is the UK in debt?" });
  const councilText = useTextSetting({ name: "councilText", label: "Highlighted button text (leave empty to hide)", initialValue: "Find Your Council" });
  const councilUrl = useTextSetting({ name: "councilUrl", label: "Highlighted button address", initialValue: "/councils" });
  const suggestions = useTextSetting({
    name: "suggestions",
    label: "Quick searches (comma separated, shown only if the questions cannot load)",
    initialValue: "Small boats, Tax, NHS, Schools, Crime, Inflation, House prices, Debt, Foreign aid, MPs, Cost of living",
  });
  const askTitle = useTextSetting({ name: "askTitle", label: "Questions title", initialValue: "People are asking" });
  const updTitle = useTextSetting({ name: "updTitle", label: "Updates title", initialValue: "Latest updates" });
  const statusLine = useTextSetting({ name: "statusLine", label: "Status line", initialValue: "Independent · Non-partisan · Free · Not a government site" });
  const whyText = useTextSetting({ name: "whyText", label: "Why we exist link text", initialValue: "Why we exist" });

  // ---- search ----
  const query: any = useRecords({ from: ds.search, select: sel, count: 100 });
  const { data, status, hasNextPage, fetchNextPage, isFetching } = query;
  useEffect(() => {
    if (hasNextPage && !isFetching) fetchNextPage();
  }, [hasNextPage, isFetching]);
  const failed = status === "error";

  const pages = useMemo(() => {
    return (data?.pages.flatMap((p: any) => p.items) ?? [])
      .map((i: any) => i.fields as any)
      .map((r: any) => ({
        title: str(r.title), path: str(r.path), desc: str(r.desc), kw: str(r.kw), section: str(r.section),
        show: str(r.show).toLowerCase(),
      }))
      .filter((p: any) => p.title && p.path && p.show !== "no");
  }, [data]);

  // ---- questions ----
  const [questions, setQuestions] = useState<Q[]>([]);
  const [open, setOpen] = useState<Q | null>(null);
  useEffect(() => {
    let live = true;
    fetch(FEED + "?view=guide")
      .then((r) => r.json())
      .then((d) => {
        if (!live || !d || !Array.isArray(d.questions)) return;
        const list: Q[] = d.questions.filter((x: any) => x && x.id && x.q && x.a);
        setQuestions(list);
        // a shared link such as civic10ds.co.uk/?ask=tax_go opens that answer
        try {
          const ask = new URLSearchParams(window.location.search).get("ask");
          const hit = ask ? list.find((x) => x.id === ask) : null;
          if (hit) setOpen(hit);
        } catch (e) {}
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const [text, setText] = useState("");
  const terms = useMemo(() => norm(text).split(" ").filter((t) => t.length > 0).map(stem), [text]);

  const results = useMemo(() => {
    if (terms.join("").length < 2) return [];
    // whole questions work too: "how much is the uk in debt" searches pages for "debt"
    const pt = terms.filter((w) => !STOP.has(w)).length ? terms.filter((w) => !STOP.has(w)) : terms;
    const scored = pages.map((p: any) => {
      const t = norm(p.title), k = norm(p.kw), d = norm(p.desc), s = norm(p.section);
      let score = 0, hit = 0;
      pt.forEach((w) => {
        let ws = 0;
        if (t.includes(w)) ws = Math.max(ws, 10);
        if (k.includes(w)) ws = Math.max(ws, 6);
        if (d.includes(w)) ws = Math.max(ws, 3);
        if (s.includes(w)) ws = Math.max(ws, 2);
        if (ws > 0) hit += 1;
        score += ws;
      });
      if (t.startsWith(pt.join(" "))) score += 5;
      return { p, score, all: hit === pt.length };
    });
    return scored
      .filter((x: any) => x.all && x.score > 0)
      .sort((a: any, b: any) => b.score - a.score || a.p.title.localeCompare(b.p.title))
      .slice(0, 8)
      .map((x: any) => x.p);
  }, [pages, terms]);

  // questions that fit what is typed. Rare words (like "prison") count for more than common ones (like "people").
  const qIndex = useMemo(() => {
    const W = (t: string) => norm(t).split(" ").filter(Boolean).map(stem);
    return questions.map((x) => ({ x, qq: W(x.q), al: W(x.also.join(" ")), tp: W(x.topic) }));
  }, [questions]);
  const asked = useMemo(() => {
    const typed = norm(text);
    const words = terms.filter((w) => !STOP.has(w));
    if (!words.length || terms.join("").length < 3 || !qIndex.length) return [];
    const has = (arr: string[], w: string) => arr.some((a) => a.startsWith(w));
    const info = words.map((w) => {
      const d = qIndex.filter((r) => has(r.qq, w) || has(r.al, w) || has(r.tp, w)).length;
      return { w, weight: d ? Math.log(1 + qIndex.length / d) : 0, strong: d > 0 && d <= Math.max(3, qIndex.length * 0.08) };
    });
    const strong = info.filter((i) => i.strong).length;
    const scored = qIndex
      .map((r) => {
        let score = 0, sh = 0;
        info.forEach((i) => {
          const ws = has(r.qq, i.w) ? 10 : has(r.al, i.w) ? 8 : has(r.tp, i.w) ? 4 : 0;
          if (ws && i.strong) sh += 1;
          score += ws * i.weight;
        });
        if (norm(r.x.q).startsWith(typed)) score += 30;
        if (r.x.also.some((a) => norm(a) === typed)) score += 30;
        return { x: r.x, score, ok: strong ? sh >= Math.max(1, Math.ceil(strong * 0.67)) : score > 0 };
      })
      .filter((r) => r.ok && r.score > 0)
      .sort((a, b) => b.score - a.score);
    const top = scored.length ? scored[0].score : 0;
    return scored.filter((r) => r.score >= top * 0.5).slice(0, 4).map((r) => r.x);
  }, [qIndex, terms, text]);

  const examples = questions.filter((x) => x.example).slice(0, 8);
  const chips = suggestions.split(",").map((s: string) => s.trim()).filter(Boolean);
  const searching = terms.join("").length >= 2;

  // a search that finds no question is logged (once, after a pause), so we can see what to add next
  const logged = useRef<Set<string>>(new Set());
  useEffect(() => {
    const t = norm(text);
    if (!questions.length || t.length < 5 || asked.length) return;
    const timer = setTimeout(() => {
      if (logged.current.has(t)) return;
      logged.current.add(t);
      fetch(FEED + "?view=guide_miss&w=web&q=" + encodeURIComponent(text.trim())).catch(() => {});
    }, 3000);
    return () => clearTimeout(timer);
  }, [text, asked.length, questions.length]);

  const pick = (x: Q) => { setOpen(x); setText(""); };

  // ---- latest updates ----
  const updQ = useRecords({ from: ds.updates, select: updSelect, count: 100 });
  const auditQ = useRecords({ from: ds.audits, select: auditSelect, count: 50 });
  const calQ = useRecords({ from: ds.calendar, select: calSelect, count: 30 });
  const todayIso = new Date().toISOString().slice(0, 10);
  const coming = (calQ.data?.pages.flatMap((p) => p.items) ?? [])
    .map((item: any) => {
      const f = item.fields as any;
      return { date: isoDay(f.date), day: str(f.day), time: str(f.time), topic: str(f.topic), link: str(f.pageLink) };
    })
    .filter((r) => r.topic && r.date >= todayIso)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .filter((r, i, arr) => arr.findIndex((x) => x.date === r.date && x.topic === r.topic) === i)
    .slice(0, 3);

  const audit = (auditQ.data?.pages.flatMap((p) => p.items) ?? [])
    .map((item: any) => {
      const f = item.fields as any;
      return {
        label: str(f.label), pages: str(f.pages), checks: str(f.checks), found: str(f.found), fixed: str(f.fixed), next: str(f.next),
        sort: toNum(f.sort) ?? 0, show: str(f.show).toLowerCase(),
      };
    })
    .filter((r) => r.label && r.show !== "no")
    .sort((a, b) => b.sort - a.sort)[0];

  const rows = (updQ.data?.pages.flatMap((p) => p.items) ?? [])
    .map((item: any) => {
      const f = item.fields as any;
      return { date: str(f.date), text: str(f.update), link: str(f.link), sort: toNum(f.sort) ?? 0, show: str(f.show).toLowerCase() };
    })
    .filter((r) => r.text && r.show !== "no")
    .sort((a, b) => b.sort - a.sort)
    .slice(0, 3);

  const UpdRow = ({ r, oneLine }: { r: (typeof rows)[number]; oneLine?: boolean }) => {
    const body = (
      <span className={"flex gap-3 text-sm " + (oneLine ? "items-center" : "items-baseline")}>
        <span className="shrink-0 whitespace-nowrap text-xs font-semibold tabular-nums text-muted-foreground">{r.date}</span>
        <span className={"min-w-0 flex-1 text-foreground " + (oneLine ? "truncate" : "")}>{r.text}</span>
        {r.link ? <ArrowRight className="h-3.5 w-3.5 shrink-0 self-center text-[var(--c-ink)]" /> : null}
      </span>
    );
    return r.link ? (
      <a href={r.link} className="block no-underline hover:opacity-80">
        {body}
      </a>
    ) : (
      body
    );
  };

  return (
    <div className="container pb-3 pt-5 md:pb-4 md:pt-10">
      <div className="content">
        <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-8">
          {/* left: headline, search, buttons */}
          <div className="flex min-w-0 flex-col justify-center gap-3 md:gap-4">
            <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-tight text-foreground md:text-[44px] md:leading-[1.08]">{heading}</h1>
            <p className="text-[15px] text-muted-foreground md:hidden">{introShort}</p>
            <p className="hidden text-lg text-muted-foreground md:block">{intro}</p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold text-[var(--c-ink)]">
              <span>{statusLine}</span>
              {whyText ? (
                <a href="/about-civic10ds#why" className="inline-flex items-center gap-1 text-[var(--c-ink)] underline underline-offset-4 hover:text-[var(--c-ink)]">
                  {whyText}
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </p>

            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                if (asked[0]) pick(asked[0]);
                else if (results[0]) window.location.href = results[0].path;
              }}
              className="relative"
            >
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                autoComplete="off"
                value={text}
                onChange={(e) => { setText(e.target.value); if (e.target.value) setOpen(null); }}
                placeholder={placeholder}
                aria-label="Ask a question or search Civic 10DS"
                className="h-[50px] w-full min-w-0 rounded-2xl border-2 border-[var(--c-ink)] bg-card pl-12 pr-12 text-base outline-none focus:ring-2 focus:ring-[var(--c-ink)]/30 md:h-14"
              />
              {text && (
                <button type="button" aria-label="Clear search" onClick={() => setText("")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2 text-muted-foreground hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              )}
            </form>

            {failed && <p className="rounded-2xl border p-3 text-sm text-muted-foreground">Search is unavailable at the moment. Please use the menu instead.</p>}

            {searching && (
              <div className="overflow-hidden rounded-2xl border bg-card shadow-sm" aria-live="polite">
                {asked.length > 0 && (
                  <ul className="border-b bg-[var(--c-card)]">
                    {asked.map((x) => (
                      <li key={x.id} className="border-b border-[var(--c-raised)] last:border-0">
                        <button type="button" onClick={() => pick(x)} className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-[#F3EEDF]">
                          <span className="flex min-w-0 items-start gap-2">
                            <MessageCircleQuestion className="mt-0.5 h-4 w-4 shrink-0 text-[var(--c-ink)]" />
                            <span className="font-semibold text-foreground">{x.q}</span>
                          </span>
                          <span className="shrink-0 text-xs font-semibold text-[var(--c-ink)]">Answer</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {results.length === 0 && asked.length === 0 ? (
                  <p className="p-4 text-sm text-muted-foreground">
                    We don't have an answer for "{text.trim()}" yet. We've noted it, so we can add it. Try a simpler word, such as "tax", "crime" or "schools".
                  </p>
                ) : (
                  <ul>
                    {results.map((p: any) => (
                      <li key={p.path} className="border-b last:border-0">
                        <a href={p.path} className="flex items-center justify-between gap-4 px-4 py-3 no-underline hover:bg-muted/60">
                          <span className="min-w-0">
                            <span className="block font-semibold text-foreground">{p.title}</span>
                            <span className="mt-0.5 block text-sm text-muted-foreground">{p.desc}</span>
                          </span>
                          <ArrowRight className="h-4 w-4 shrink-0 text-[var(--c-ink)]" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {!searching && open && <AnswerCard item={open} onClose={() => setOpen(null)} />}

            {!searching && (
              <>
                <div className="grid grid-cols-2 gap-2 md:hidden">
                  <a
                    href="/your-mp"
                    className="flex h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[var(--c-ink)] text-[15px] font-semibold text-white no-underline hover:bg-[var(--c-ink)]"
                  >
                    Find Your MP
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  {councilText && (
                    <a
                      href={councilUrl}
                      className="flex h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[var(--c-ink)] text-[15px] font-semibold text-[var(--c-ink)] no-underline hover:bg-[var(--c-ink)]/5"
                    >
                      {councilText}
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  )}
                  <a
                    href={APP_URL}
                    className="col-span-2 flex h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--c-line)] bg-card text-[14px] font-semibold text-[var(--c-ink)] no-underline hover:border-[var(--c-ink)]"
                  >
                    <Smartphone className="h-4 w-4 text-[var(--c-ink)]" />
                    Get the Free iPhone App
                  </a>
                </div>

                {examples.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{askTitle}</p>
                    {/* phone: one swipeable row; desktop: wraps */}
                    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 md:flex-wrap md:overflow-visible">
                      {examples.map((x) => (
                        <button
                          key={x.id}
                          type="button"
                          onClick={() => setOpen(open && open.id === x.id ? null : x)}
                          aria-pressed={!!open && open.id === x.id}
                          className={
                            "inline-flex h-9 flex-none items-center gap-1.5 rounded-full border px-3.5 text-sm " +
                            (open && open.id === x.id ? "border-[var(--c-ink)] bg-[var(--c-ink)] text-white" : "border-[var(--c-line)] bg-card text-foreground hover:border-[var(--c-ink)]")
                          }
                        >
                          {x.q}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="hidden flex-wrap gap-2 md:flex">
                  <a href="/your-mp" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--c-ink)] px-3.5 text-sm font-semibold text-white no-underline hover:bg-[var(--c-ink)]">
                    Find Your MP
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                  {councilText && (
                    <a href={councilUrl} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--c-ink)] px-3.5 text-sm font-semibold text-white no-underline hover:bg-[var(--c-ink)]">
                      {councilText}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <a href={APP_URL} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--c-ink)] bg-card px-3.5 text-sm font-semibold text-[var(--c-ink)] no-underline hover:bg-[var(--c-ink)]/5">
                    <Smartphone className="h-3.5 w-3.5" />
                    Get the iPhone App
                  </a>
                  {examples.length === 0 &&
                    chips.map((c: string) => (
                      <button key={c} type="button" onClick={() => setText(c)} className="inline-flex h-9 items-center rounded-full border border-[var(--c-line)] bg-card px-3.5 text-sm text-foreground hover:border-[var(--c-ink)]">
                        {c}
                      </button>
                    ))}
                </div>
              </>
            )}

            {/* jump links, phone */}
            <nav aria-label="Sections on this page" className="flex gap-2 overflow-x-auto pb-0.5 md:hidden">
              {JUMPS.map((j) => (
                <a
                  key={j.id}
                  href={"#" + j.id}
                  onClick={(e) => jump(e, j.id)}
                  className="inline-flex h-9 flex-none items-center rounded-full border border-[var(--c-line)] bg-card px-3.5 text-[13px] font-semibold text-foreground no-underline"
                >
                  {j.id === "world" ? "UK vs world" : j.label}
                </a>
              ))}
            </nav>

            {/* latest update, phone: one line */}
            {rows[0] && (
              <div className="rounded-xl border bg-card px-3 py-2.5 md:hidden">
                <UpdRow r={rows[0]} oneLine />
              </div>
            )}

            {/* next official release, phone: one line */}
            {coming[0] && (
              <a href="/coming-up" className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2.5 text-sm no-underline md:hidden">
                <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--c-ink)]">Next</span>
                <span className="min-w-0 flex-1 truncate text-foreground">
                  {coming[0].day}{coming[0].time ? " " + coming[0].time : ""} · {coming[0].topic}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--c-ink)]" />
              </a>
            )}
          </div>

          {/* right: latest updates, desktop */}
          <div className="hidden min-w-0 flex-col gap-3 rounded-2xl border bg-card px-5 py-5 md:flex">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{updTitle}</p>
            {updQ.status === "pending" && (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-5 w-full rounded" />
                ))}
              </div>
            )}
            {updQ.status === "error" && <p className="text-sm text-muted-foreground">Updates couldn't be loaded. Please refresh the page.</p>}
            {rows.map((r, i) => (
              <UpdRow key={i} r={r} />
            ))}
            {coming.length > 0 && (
              <div className="flex flex-col gap-2 border-t pt-3">
                <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  <span>Coming up</span>
                  <a href="/coming-up" className="normal-case tracking-normal text-[var(--c-ink)] underline underline-offset-2">See all</a>
                </p>
                {coming.map((c, i) => (
                  <a key={i} href={c.link || "/coming-up"} className="flex items-baseline gap-3 text-sm no-underline hover:opacity-80">
                    <span className="w-[118px] shrink-0 whitespace-nowrap text-xs font-semibold tabular-nums text-muted-foreground">
                      {c.day}{c.time ? " " + c.time : ""}
                    </span>
                    <span className="min-w-0 flex-1 text-foreground">{c.topic}</span>
                  </a>
                ))}
              </div>
            )}
            {audit && (
              <div className="mt-auto flex items-start gap-2 border-t pt-3 text-xs text-muted-foreground">
                <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-[var(--c-ink)]" />
                <p>
                  Accuracy audit last completed {audit.label}
                  {audit.pages ? " · " + audit.pages + " pages checked" : ""}
                  {audit.next ? " · next due " + audit.next : ""}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* jump links, desktop */}
        <nav aria-label="Sections on this page" className="mt-8 hidden md:block">
          <div className="inline-flex flex-wrap gap-2 rounded-full border bg-card p-1.5">
            {JUMPS.map((j) => (
              <a
                key={j.id}
                href={"#" + j.id}
                onClick={(e) => jump(e, j.id)}
                className="inline-flex h-[34px] items-center rounded-full px-4 text-[13px] font-semibold text-foreground no-underline hover:bg-[var(--c-raised)]"
              >
                {j.label}
              </a>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
