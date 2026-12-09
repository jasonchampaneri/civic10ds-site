import { useTextSetting, useNavigationSetting } from "@/lib/editable-settings";
import { NavigationAction } from "@/components/navigation-action";
import { Button } from "@/components/ui/button";

const POLICY = [
  { t: "Tell Us", d: "Use the Get in Touch page and choose Data correction. Give the page, the figure and where you saw a different number." },
  { t: "We Check the Source", d: "Every report is checked against the official publication the figure came from." },
  { t: "We Fix It and List It", d: "A confirmed mistake is fixed promptly and added to the list below, with the date, what was wrong and what changed." },
];

const NOTES = [
  { t: "Corrections and revisions are different", d: "A correction is a mistake made by Civic 10DS, such as a wrong total or a wrong date. A revision is when the official source updates its own figure. Revised figures replace the old ones on the page and are not listed here." },
  { t: "If you think a figure is presented unfairly", d: "You can challenge how a figure is shown as well as the number itself, for example a missing caveat or a comparison that is not like for like. We check it the same way, and tell you what we changed or why we did not." },
  { t: "If you see a Civic 10DS figure used misleadingly", d: "Tell us where. We will check it against the source and, where it helps, add context to the page so the figure is harder to misread." },
];

const LOG = [
  { date: "10 Nov 2026", page: "Small boat crossings", href: "/small-boat-channel-crossings", wrong: "For part of the day, 2026 so far and Total since 2018 stopped at 1 Nov (22,605 and 215,215), although Home Office daily figures ran to 9 Nov.", fix: "Corrected to 23,529 and 216,139. The totals now use the Home Office daily series when the weekly summary has not yet been published." },
  { date: "3 Nov 2026", page: "Small boat crossings", href: "/small-boat-channel-crossings", wrong: "For part of the day, 2026 so far showed 22,346. It left out 259 arrivals on 31 Oct, because a part-week row was read as a full week.", fix: "Corrected to 22,605. Part-week rows are now read up to the day before their date." },
  { date: "2 Nov 2026", page: "Homepage", href: "/", wrong: "The Updated dates on some homepage figures were read in the US date order, so they showed the wrong month.", fix: "Dates are now read in the UK order. The figures themselves were not affected." },
  { date: "21 Oct 2026", page: "Small boat crossings", href: "/small-boat-channel-crossings", wrong: "Yearly totals for some older years were out, and one week was counted twice.", fix: "Yearly totals are now rebuilt from the Home Office daily series." },
];

export default function Block() {
  const title = useTextSetting({ name: "page-title", label: "Title", initialValue: "Corrections" });
  const subtitle = useTextSetting({ name: "page-subtitle", label: "Subtitle", initialValue: "What happens when a figure on Civic 10DS is wrong, how to challenge one, and every correction made so far." });
  const updated = useTextSetting({ name: "page-updated", label: "Last updated", initialValue: "Last updated 11 November 2026" });
  const contact = useNavigationSetting({
    name: "contact-link",
    label: "Report button link",
    initialValue: { action: "OPEN_PAGE", destination: "/get-in-touch", openIn: "SELF" },
  });

  return (
    <div className="container py-8 md:py-10">
      <div className="content space-y-10">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-foreground">{title}</h1>
          <p className="max-w-3xl text-muted-foreground">{subtitle}</p>
          <p className="pt-1 text-xs text-muted-foreground">{updated}</p>
        </div>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">How Corrections Work</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {POLICY.map((p, i) => (
              <div key={p.t} className="rounded-xl border bg-card p-5 shadow-sm" style={{ borderTop: "4px solid var(--c-ink)" }}>
                <p className="text-xs font-semibold text-muted-foreground tabular-nums">STEP {i + 1}</p>
                <p className="mt-1 font-semibold text-foreground">{p.t}</p>
                <p className="mt-1 text-sm text-muted-foreground">{p.d}</p>
              </div>
            ))}
          </div>
          <Button asChild>
            <NavigationAction navigation={contact}>Report an Error</NavigationAction>
          </Button>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">Good to Know</h2>
          <div className="space-y-4 rounded-xl border bg-card p-5 md:p-6">
            {NOTES.map((n) => (
              <div key={n.t}>
                <p className="text-sm font-semibold text-foreground">{n.t}</p>
                <p className="mt-0.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{n.d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-foreground">Corrections Made</h2>
            <p className="mt-1 text-sm text-muted-foreground">Newest first. {LOG.length} corrections since the site opened in October 2026.</p>
          </div>
          <ul className="space-y-3">
            {LOG.map((c) => (
              <li key={c.date + c.page} className="rounded-xl border bg-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {c.date} ·{" "}
                  <a href={c.href} className="text-foreground underline underline-offset-2">{c.page}</a>
                </p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground"><span className="font-semibold text-foreground">What was wrong: </span>{c.wrong}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground"><span className="font-semibold text-foreground">What changed: </span>{c.fix}</p>
              </li>
            ))}
          </ul>
        </section>

        <p className="max-w-3xl text-sm text-muted-foreground">
          This page follows the approach in the Office for Statistics Regulation's action guide, Addressing misuse and misinterpretation of official statistics (September 2026), which Civic 10DS applies voluntarily. It is not an assessment or endorsement by the OSR.{" "}
          <a href="/about-civic10ds#misuse" className="font-medium text-foreground underline underline-offset-2">How figures are presented</a>
        </p>
      </div>
    </div>
  );
}
