import { datasource, useRecords, q } from "@/lib/datasource";
import { Skeleton } from "@/components/ui/skeleton";
import { Flame, Share2, Check, X as XIcon, ArrowRight, Copy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const ds = datasource.define({ questions: "questions" });
const select = q.select({
  order: "Order",
  question: "Question",
  answer: "Answer",
  unit: "Unit",
  decimals: "Decimals",
  period: "Period",
  source: "Source",
  explainer: "Explainer",
  link: "Link",
});

const GREEN = "var(--c-ink)";
const LAUNCH = "2026-10-31"; // Daily Number #1 (launched Sat 31 Oct 2026)
const SITE = "https://www.civic10ds.co.uk/daily-number?ref=x";
const STORE = "c10ds-daily-number";

type Q = { order: number; question: string; answer: number; unit: string; decimals: number; period: string; source: string; explainer: string; link: string };
type Saved = { plays: Record<string, { pick: number; correct: boolean }>; streak: number; lastDay: string; best: number };

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  const n = parseFloat(String(v).replace(/[^0-9.+-]/g, ""));
  return isNaN(n) ? null : n;
}

// Today's date in the UK, as YYYY-MM-DD
function ukDay(d = new Date()): string {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("year")}-${g("month")}-${g("day")}`;
}
const dayDiff = (a: string, b: string) => Math.round((Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)) - Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10))) / 86400000);

function tidyPeriod(p: string): string {
  const s = String(p || "").trim();
  const m = s.match(/^(\d{4})\s+([A-Za-z]{3})(?:-([A-Za-z]{3}))?$/);
  if (!m) return s;
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase();
  return (m[3] ? cap(m[2]) + "-" + cap(m[3]) : cap(m[2])) + " " + m[1];
}

function fmt(v: number, unit: string, dec: number): string {
  const nf = (x: number, d: number) => new Intl.NumberFormat("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  switch (unit) {
    case "percent":
      return nf(v, dec) + "%";
    case "pence":
      return nf(v, dec) + "p";
    case "gbp_bn":
      return v >= 1000 ? "£" + nf(v / 1000, 2) + " trillion" : "£" + nf(v, dec) + "bn";
    case "minutes":
      return nf(v, dec) + " minutes";
    default:
      return v >= 1000000 ? nf(v / 1000000, 1) + " million" : nf(v, 0);
  }
}

// Small seeded random so everyone gets the same options on the same day
function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function makeOptions(qn: Q, seed: number): number[] {
  const r = rng(seed * 7919 + 13);
  const a = qn.answer;
  let cands: number[];
  if (qn.unit === "percent" && a >= 30) {
    const steps = [-26, -17, -9, 8, 14, 21];
    cands = steps.map((s) => Math.min(99, Math.max(1, a + s)));
  } else {
    cands = [0.45, 0.62, 0.78, 1.3, 1.6, 2.1].map((m) => a * m);
  }
  const lower = cands.filter((c) => c < a).sort(() => r() - 0.5);
  const higher = cands.filter((c) => c > a).sort(() => r() - 0.5);
  const nLow = 1 + Math.floor(r() * 2); // 1 or 2 lower options
  const picks = [...lower.slice(0, nLow), ...higher.slice(0, 3 - nLow)];
  const seen = new Set([fmt(a, qn.unit, qn.decimals)]);
  const out = [a];
  for (const p of [...picks, ...lower, ...higher]) {
    if (out.length === 4) break;
    const label = fmt(p, qn.unit, qn.decimals);
    if (!seen.has(label)) {
      seen.add(label);
      out.push(p);
    }
  }
  return out.sort(() => r() - 0.5);
}

function load(): Saved {
  try {
    const raw = window.localStorage.getItem(STORE);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return { plays: {}, streak: 0, lastDay: "", best: 0 };
}
function save(s: Saved) {
  try {
    window.localStorage.setItem(STORE, JSON.stringify(s));
  } catch (e) {}
}

function untilMidnight(): string {
  const now = new Date();
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const h = +(p.find((x) => x.type === "hour")?.value ?? 0);
  const m = +(p.find((x) => x.type === "minute")?.value ?? 0);
  const left = 24 * 60 - (h * 60 + m);
  const hh = Math.floor(left / 60);
  const mm = left % 60;
  return hh > 0 ? `${hh}h ${mm}m` : `${mm}m`;
}

export default function Block() {
  const { data, status } = useRecords({ from: ds.questions, select, count: 100, orderBy: q.asc("order") });
  const [saved, setSaved] = useState<Saved>({ plays: {}, streak: 0, lastDay: "", best: 0 });
  const [msg, setMsg] = useState("");
  const [, tick] = useState(0);

  useEffect(() => {
    setSaved(load());
    const t = setInterval(() => tick((x) => x + 1), 60000);
    return () => clearInterval(t);
  }, []);

  const today = ukDay();
  const num = Math.max(1, dayDiff(today, LAUNCH) + 1);

  const qs: Q[] = (data?.pages.flatMap((p: any) => p.items) ?? [])
    .map((i: any) => i.fields as any)
    .map((f: any) => ({
      order: toNum(f.order) ?? 0,
      question: String(f.question ?? "").trim(),
      answer: toNum(f.answer) as number,
      unit: String(f.unit ?? "count").trim(),
      decimals: toNum(f.decimals) ?? 0,
      period: tidyPeriod(String(f.period ?? "")),
      source: String(f.source ?? "").trim(),
      explainer: String(f.explainer ?? "").trim(),
      link: String(f.link ?? "").trim(),
    }))
    .filter((x: Q) => x.question && x.answer !== null && !isNaN(x.answer))
    .sort((a: Q, b: Q) => a.order - b.order);

  const qn = qs.length ? qs[(num - 1) % qs.length] : null;
  const options = useMemo(() => (qn ? makeOptions(qn, num) : []), [qn?.question, qn?.answer, num]);
  const played = saved.plays[today];
  const totalPlayed = Object.keys(saved.plays).length;
  const totalRight = Object.values(saved.plays).filter((p: any) => p.correct).length;
  const streakNow = saved.lastDay === today || dayDiff(today, saved.lastDay || "2000-01-01") === 1 ? saved.streak : 0;

  function pick(i: number) {
    if (!qn || played) return;
    const correct = Math.abs(options[i] - qn.answer) < 1e-9;
    const cont = saved.lastDay && dayDiff(today, saved.lastDay) === 1;
    const streak = cont ? saved.streak + 1 : 1;
    const next: Saved = { plays: { ...saved.plays, [today]: { pick: i, correct } }, streak, lastDay: today, best: Math.max(saved.best || 0, streak) };
    setSaved(next);
    save(next);
  }

  const shareText = played
    ? `Civic 10DS Daily Question #${num} ${played.correct ? "✅" : "❌"}\n🔥 ${streakNow}-day streak\nCan you answer today's question?\n${SITE}`
    : "";

  function flash(m: string) {
    setMsg(m);
    setTimeout(() => setMsg(""), 2500);
  }
  async function share() {
    const nav: any = navigator;
    if (nav.share) {
      try {
        await nav.share({ text: shareText });
        return;
      } catch (e: any) {
        if (e && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      flash("Result copied, paste it anywhere");
    } catch (e) {
      flash("Couldn't copy, sorry");
    }
  }
  const xUrl = "https://x.com/intent/post?text=" + encodeURIComponent(shareText);

  return (
    <div className="container py-8 md:py-12">
      <div className="content mx-auto max-w-2xl">
        <div className="mb-5 flex items-center justify-between gap-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <span style={{ color: GREEN }}>The Daily Question · #{num}</span>
          <span>{new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short" }).format(new Date())}</span>
        </div>

        {status === "pending" && <Skeleton className="h-96 rounded-2xl" />}
        {status === "error" && <p className="rounded-2xl border p-6 text-center text-muted-foreground">Today's question couldn't be loaded. Please refresh the page.</p>}

        {status === "success" && qn && (
          <div className="rounded-2xl border bg-card p-5 shadow-sm md:p-8" style={{ borderTop: `6px solid ${GREEN}` }}>
            <h1 className="text-2xl font-bold leading-tight tracking-tight md:text-3xl" style={{ textWrap: "balance" as any }}>
              {qn.question}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">{played ? "Here's the real figure." : "Choose the figure you think is right. One answer a day."}</p>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {options.map((o, i) => {
                const isAns = Math.abs(o - qn.answer) < 1e-9;
                const chosen = played && played.pick === i;
                let cls = "border bg-background hover:border-foreground/40 hover:bg-muted";
                let style: any = {};
                if (played) {
                  if (isAns) {
                    cls = "border-2 text-white";
                    style = { backgroundColor: GREEN, borderColor: GREEN };
                  } else if (chosen) cls = "border-2 border-red-700 bg-red-50 text-red-800";
                  else cls = "border bg-background opacity-50";
                }
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={!!played}
                    onClick={() => pick(i)}
                    className={"flex min-h-[64px] items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-lg font-bold tabular-nums transition-colors " + cls}
                    style={style}
                  >
                    <span>{fmt(o, qn.unit, qn.decimals)}</span>
                    {played && isAns ? <Check className="h-5 w-5 shrink-0" /> : played && chosen ? <XIcon className="h-5 w-5 shrink-0" /> : null}
                  </button>
                );
              })}
            </div>

            {played && (
              <div className="mt-6 space-y-4 border-t pt-5">
                <p className="text-lg font-bold">{played.correct ? "Correct." : `The answer is ${fmt(qn.answer, qn.unit, qn.decimals)}.`}</p>
                {qn.explainer && <p className="text-muted-foreground">{qn.explainer}</p>}
                <p className="text-sm text-muted-foreground">
                  {[qn.period, qn.source ? "Source: " + qn.source : ""].filter(Boolean).join(" · ")}
                </p>
                {qn.link && (
                  <a href={qn.link} className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4" style={{ color: GREEN }}>
                    See the full figures <ArrowRight className="h-4 w-4" />
                  </a>
                )}

                <div className="grid grid-cols-3 gap-3 rounded-xl bg-muted/60 p-4 text-center">
                  <div>
                    <div className="flex items-center justify-center gap-1 text-2xl font-bold tabular-nums">
                      <Flame className="h-5 w-5 text-orange-500" />
                      {streakNow}
                    </div>
                    <div className="text-xs text-muted-foreground">day streak</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold tabular-nums">{totalRight}/{totalPlayed}</div>
                    <div className="text-xs text-muted-foreground">right</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold tabular-nums">{saved.best || streakNow}</div>
                    <div className="text-xs text-muted-foreground">best streak</div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button type="button" onClick={share} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full px-5 py-3 font-semibold text-white" style={{ backgroundColor: GREEN }}>
                    <Share2 className="h-4 w-4" /> Share your result
                  </button>
                  <a href={xUrl} target="_blank" rel="noopener noreferrer" className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border px-5 py-3 font-semibold hover:bg-muted">
                    Post on X
                  </a>
                </div>
                {msg && (
                  <p role="status" className="text-center text-sm font-medium" style={{ color: GREEN }}>
                    <Copy className="mr-1 inline h-4 w-4" />
                    {msg}
                  </p>
                )}
                <p className="text-center text-sm text-muted-foreground">Next question in {untilMidnight()}</p>
              </div>
            )}
          </div>
        )}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          A new question every day at midnight, using the latest official figures on Civic 10DS. Your record is saved on this device.
        </p>
      </div>
    </div>
  );
}
