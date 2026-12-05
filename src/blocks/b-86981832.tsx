import { useTextSetting } from "@/lib/editable-settings";
import { Heart, ShieldCheck, ArrowRight, Check } from "lucide-react";
import { useState } from "react";

const AMOUNTS = [3, 5, 10, 25] as const;

export default function Block() {
  const heading = useTextSetting({ name: "heading", label: "Heading", initialValue: "Keep Civic 10DS free for everyone" });
  const intro = useTextSetting({
    name: "intro",
    label: "Intro text",
    initialValue:
      "Civic 10DS turns official UK statistics into clear, sourced pages that anyone can use. It is free to read, and it stays free because people like you chip in.",
  });
  const uses = useTextSetting({
    name: "uses",
    label: "What donations pay for (one item per line)",
    initialValue:
      "Hosting and the tools that keep the site running\nThe automation that refreshes every figure from its official source\nThe time to check, fix and add new data pages",
  });
  const promise = useTextSetting({
    name: "promise",
    label: "Reassurance note",
    initialValue: "Donations never influence what the data shows. Every figure names its source.",
  });
  const stats = useTextSetting({
    name: "stats",
    label: "Achievements (one per line, Number|Label)",
    initialValue:
      "22|data pages, from tax and the NHS to small boats and your council\n37|capital cities compared on pay, tax and prices\n10+|official sources, from the ONS and HMRC to the OECD and IMF\n£0|to read, with no sign-up and no paywall",
  });
  const reasons = useTextSetting({
    name: "reasons",
    label: "Why give (one per line, Title|Text)",
    initialValue:
      "Independent|Civic 10DS is not tied to a party, a newspaper or a campaign. It shows the numbers and names the source.\nAutomated|Figures refresh themselves from official releases, so pages stay current without anyone re-typing them.\nOpen to All|Voters, students, teachers and journalists use the same free pages. Your gift keeps it that way.\nMore to Come|New pages, more councils and deeper history all take time and tools to build.",
  });
  const oneOffOther = useTextSetting({ name: "oneOffOther", label: "One-off: choose-your-own-amount link", initialValue: "https://buy.stripe.com/aFafZgclTfZVf98h0Q3Nm02" });

  const m3 = useTextSetting({ name: "monthly3", label: "Monthly £3 link", initialValue: "" });
  const m5 = useTextSetting({ name: "monthly5", label: "Monthly £5 link", initialValue: "" });
  const m10 = useTextSetting({ name: "monthly10", label: "Monthly £10 link", initialValue: "" });
  const m25 = useTextSetting({ name: "monthly25", label: "Monthly £25 link", initialValue: "" });
  const o3 = useTextSetting({ name: "oneoff3", label: "One-off £3 link (optional)", initialValue: "" });
  const o5 = useTextSetting({ name: "oneoff5", label: "One-off £5 link (optional)", initialValue: "" });
  const o10 = useTextSetting({ name: "oneoff10", label: "One-off £10 link (optional)", initialValue: "" });
  const o25 = useTextSetting({ name: "oneoff25", label: "One-off £25 link (optional)", initialValue: "" });

  const monthly: Record<number, string> = { 3: m3.trim(), 5: m5.trim(), 10: m10.trim(), 25: m25.trim() };
  const oneoff: Record<number, string> = { 3: o3.trim(), 5: o5.trim(), 10: o10.trim(), 25: o25.trim() };

  const monthlyAmounts = AMOUNTS.filter((a) => monthly[a]);
  const oneoffAmounts = AMOUNTS.filter((a) => oneoff[a]);
  const hasMonthly = monthlyAmounts.length > 0;

  const [mode, setMode] = useState<"monthly" | "oneoff">("monthly");
  const active: "monthly" | "oneoff" = hasMonthly ? mode : "oneoff";
  const list = active === "monthly" ? monthlyAmounts : oneoffAmounts;
  const links = active === "monthly" ? monthly : oneoff;

  const [picked, setPicked] = useState<number | null>(null);
  const current = picked && list.includes(picked as any) ? picked : list.includes(10 as any) ? 10 : list[0] ?? null;

  const href = current ? links[current] : oneOffOther.trim();
  const label = current
    ? active === "monthly"
      ? `Give £${current} a month`
      : `Give £${current} once`
    : "Choose an amount and give";

  const statRows = stats.split("\n").map((s: string) => s.split("|")).filter((p: string[]) => p.length >= 2).map((p: string[]) => ({ n: p[0].trim(), t: p.slice(1).join("|").trim() }));
  const reasonRows = reasons.split("\n").map((s: string) => s.split("|")).filter((p: string[]) => p.length >= 2).map((p: string[]) => ({ h: p[0].trim(), t: p.slice(1).join("|").trim() }));
  const items = uses.split("\n").map((s: string) => s.trim()).filter(Boolean);

  return (
    <div className="container py-8 md:py-12">
      <div className="content mx-auto max-w-3xl space-y-8">
        <div className="space-y-3 text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Heart className="h-6 w-6" />
          </span>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{heading}</h1>
          <p className="mx-auto max-w-xl text-base text-muted-foreground md:text-lg">{intro}</p>
        </div>

        <div className="rounded-3xl border bg-card p-5 shadow-sm md:p-8">
          {hasMonthly && (
            <div role="tablist" aria-label="Donation frequency" className="mx-auto mb-6 grid max-w-sm grid-cols-2 rounded-full bg-muted p-1">
              {([["monthly", "Monthly"], ["oneoff", "One-off"]] as const).map(([k, t]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={active === k}
                  onClick={() => { setMode(k); setPicked(null); }}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${active === k ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}

          {list.length > 0 && (
            <div className={`grid gap-3 ${list.length >= 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3"}`}>
              {list.map((a) => {
                const on = current === a;
                return (
                  <button
                    key={a}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPicked(a)}
                    className={`relative rounded-2xl border-2 px-3 py-4 text-center transition ${on ? "border-primary bg-primary/5" : "border-border bg-background hover:border-primary/50"}`}
                  >
                    <span className="block text-2xl font-bold">£{a}</span>
                    {active === "monthly" && <span className="block text-xs text-muted-foreground">per month</span>}
                    {on && <Check className="absolute right-2 top-2 h-4 w-4 text-primary" />}
                  </button>
                );
              })}
            </div>
          )}

          <a
            href={href}
            className="mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-base font-semibold text-primary-foreground no-underline shadow-sm hover:opacity-90"
          >
            {label}
            <ArrowRight className="h-5 w-5" />
          </a>

          {list.length > 0 && oneOffOther.trim() && active === "oneoff" && (
            <p className="mt-4 text-center text-sm">
              <a href={oneOffOther.trim()} className="text-muted-foreground underline underline-offset-4 hover:text-foreground">Prefer a different amount? Choose your own</a>
            </p>
          )}
          {active === "monthly" && (
            <p className="mt-4 text-center text-sm text-muted-foreground">Cancel any time. Stripe emails you a link to manage or stop your monthly gift.</p>
          )}
          <p className="mt-3 text-center text-sm">
            <a href="https://billing.stripe.com/p/login/8x214m2LjaFBbWW11S3Nm00" target="_blank" rel="noopener noreferrer" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">Already give monthly? Manage or cancel your gift</a>
          </p>
          <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Secure payment by Stripe. Card, Apple Pay and more. We never see your card details.
          </p>
        </div>

        {statRows.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-center text-lg font-bold">What Civic 10DS Has Built So Far</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {statRows.map((s) => (
                <div key={s.n + s.t} className="rounded-2xl border bg-card p-4 text-center shadow-sm">
                  <p className="text-3xl font-bold text-primary">{s.n}</p>
                  <p className="mt-1 text-xs text-muted-foreground md:text-sm">{s.t}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {reasonRows.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-center text-lg font-bold">Why People Give</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {reasonRows.map((r) => (
                <div key={r.h} className="rounded-2xl border bg-card p-5 shadow-sm">
                  <p className="font-semibold">{r.h}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{r.t}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <h2 className="text-lg font-bold">What Your Gift Pays For</h2>
            <ul className="space-y-2">
              {items.map((t: string) => (
                <li key={t} className="flex gap-2 text-sm text-muted-foreground">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className="text-lg font-bold">Our Promise</h2>
            <p className="text-sm text-muted-foreground">{promise}</p>
            <p className="text-sm text-muted-foreground">
              Can't give right now? Sharing the site with a friend, teacher or journalist helps just as much.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
