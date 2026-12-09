import { useEffect, useMemo, useRef, useState } from "react";
import { useTextSetting } from "@/lib/editable-settings";
import { Search, BookOpen } from "lucide-react";

// Glossary (30 Nov 2026): plain-English meanings of terms used on Civic 10DS.
// Each term has an id so other pages can link straight to it, e.g. /glossary#cpi
type Term = { id: string; term: string; group: string; def: string; also?: string; page?: { label: string; href: string } };

const GROUPS = ["How Statistics Work", "Prices and the Economy", "Jobs and Pay", "Public Money", "Migration", "Crime and Justice", "Health", "Politics and Councils"];

const TERMS: Term[] = [
  { id: "official-statistics", term: "Official statistics", group: "How Statistics Work", def: "Statistics produced by government departments and public bodies, such as the ONS, the Home Office and NHS England. They should follow the Code of Practice for Statistics, which sets standards for honesty, quality and usefulness." },
  { id: "accredited-official-statistics", term: "Accredited official statistics", group: "How Statistics Work", def: "Official statistics that the Office for Statistics Regulation has checked and confirmed meet the Code of Practice for Statistics. They used to be called National Statistics.", also: "Civic 10DS presents official statistics. It does not produce them." },
  { id: "provisional", term: "Provisional", group: "How Statistics Work", def: "An early figure, published before all the data is in. It may change when the final figure is published." },
  { id: "revision", term: "Revision", group: "How Statistics Work", def: "A change to a figure that was already published, usually because more complete data arrived or the method improved. Revisions are normal and are not the same as mistakes.", page: { label: "Corrections and revisions", href: "/corrections" } },
  { id: "seasonally-adjusted", term: "Seasonally adjusted", group: "How Statistics Work", def: "Figures with regular seasonal patterns taken out, such as extra shop jobs at Christmas or more crossings in summer weather. It lets you compare one month with the month before fairly." },
  { id: "estimate", term: "Estimate", group: "How Statistics Work", def: "A figure worked out from a sample or a model rather than a full count. Survey figures, polls and population figures are estimates, so the true number could be a little higher or lower." },
  { id: "margin-of-error", term: "Margin of error", group: "How Statistics Work", def: "How far an estimate could be from the true figure. A poll showing a party on 30% with a margin of 3 points means the true figure is likely to be somewhere between 27% and 33%.", also: "Also called a confidence interval." },
  { id: "percentage-points", term: "Percentage points", group: "How Statistics Work", def: "The difference between two percentages. If unemployment goes from 4% to 5%, it has risen by 1 percentage point, which is a 25% increase in the rate itself." },
  { id: "index", term: "Index", group: "How Statistics Work", def: "A number that shows change compared with a starting point set to 100. If a price index goes from 100 to 110, prices have risen by 10% since the start." },
  { id: "median", term: "Median", group: "How Statistics Work", def: "The middle value when everything is put in order, so half are above it and half below. It is often a better guide to a typical figure than the average (mean), which a few very large values can pull up." },
  { id: "real-terms", term: "Real terms", group: "How Statistics Work", def: "A figure adjusted for rising prices, so you can compare what money is actually worth across different years." },
  { id: "rolling-year", term: "Year to (rolling year)", group: "How Statistics Work", def: "The 12 months ending in a given month. \"Year to September 2026\" means October 2025 to September 2026, not a calendar year." },

  { id: "inflation", term: "Inflation", group: "Prices and the Economy", def: "How fast prices are rising. An inflation rate of 3% means that, on average, prices are 3% higher than a year earlier. It does not mean prices are falling when inflation falls, only that they are rising more slowly.", page: { label: "Key Economic Indicators", href: "/tax-fiscal-spending-key-economic-indicators-page" } },
  { id: "cpi", term: "CPI (Consumer Prices Index)", group: "Prices and the Economy", def: "The main measure of inflation, published monthly by the ONS. It tracks the prices of a basket of goods and services that households buy. The Bank of England's 2% target is set using CPI.", page: { label: "Key Economic Indicators", href: "/tax-fiscal-spending-key-economic-indicators-page" } },
  { id: "cpih", term: "CPIH", group: "Prices and the Economy", def: "CPI plus the costs of living in your own home and council tax. The ONS treats it as its lead measure of inflation. Civic 10DS uses it when comparing pay with prices." },
  { id: "rpi", term: "RPI (Retail Prices Index)", group: "Prices and the Economy", def: "An older measure of inflation, usually higher than CPI. It is no longer accredited, but it is still used for some things, such as some government bonds and student loan interest." },
  { id: "gdp", term: "GDP (Gross Domestic Product)", group: "Prices and the Economy", def: "The total value of everything the economy produces. When people say the economy grew, they usually mean GDP went up." },
  { id: "recession", term: "Recession", group: "Prices and the Economy", def: "Usually taken to mean two quarters (three-month periods) in a row in which GDP falls." },
  { id: "bank-rate", term: "Bank Rate", group: "Prices and the Economy", def: "The interest rate set by the Bank of England's Monetary Policy Committee. It affects what banks charge on mortgages and loans and pay on savings." },
  { id: "gilt-yield", term: "Gilts and gilt yields", group: "Prices and the Economy", def: "Gilts are how the UK government borrows money. The yield is the yearly return investors get for lending to the government, so a higher yield means borrowing costs the government more." },

  { id: "employment-rate", term: "Employment rate", group: "Jobs and Pay", def: "The share of people aged 16 to 64 who are in work.", page: { label: "Jobs, Pay and Prices", href: "/labour-welfare-unemployment-living-standards" } },
  { id: "unemployment-rate", term: "Unemployment rate", group: "Jobs and Pay", def: "Unemployed people as a share of everyone in work or looking for work. To count as unemployed you must be without a job, have looked for work in the last four weeks and be able to start within two weeks.", page: { label: "Jobs, Pay and Prices", href: "/labour-welfare-unemployment-living-standards" } },
  { id: "economically-inactive", term: "Economically inactive", group: "Jobs and Pay", def: "People who are neither in work nor looking for work, such as students, people who have retired, carers and people who are long-term sick." },
  { id: "labour-force-survey", term: "Labour Force Survey", group: "Jobs and Pay", def: "The ONS household survey behind the main employment and unemployment figures. Because it is a survey, the ONS advises caution with short-term changes and suggests looking at it alongside other sources." },
  { id: "average-weekly-earnings", term: "Average weekly earnings", group: "Jobs and Pay", def: "The ONS measure of pay, from a survey of employers. The first figure for a month is provisional and can be revised later." },
  { id: "payrolled-employees", term: "Payrolled employees", group: "Jobs and Pay", def: "The number of people paid through employers' payrolls, taken from HMRC tax records (PAYE Real Time Information). It covers employees only, not the self-employed." },
  { id: "claimant-count", term: "Claimant Count", group: "Jobs and Pay", def: "The number of people claiming benefits mainly because they are unemployed. It is not the same as the unemployment figure, because not everyone who is unemployed claims, and some claimants are in low-paid work." },

  { id: "financial-year", term: "Financial year", group: "Public Money", def: "The government's year for tax and spending, from 1 April to 31 March. \"2025-26\" means April 2025 to March 2026." },
  { id: "borrowing", term: "Borrowing (the deficit)", group: "Public Money", def: "How much more the public sector spends than it takes in during a year. It is the yearly gap, not the total owed.", page: { label: "Key Economic Indicators", href: "/tax-fiscal-spending-key-economic-indicators-page" } },
  { id: "debt", term: "Public sector net debt", group: "Public Money", def: "The total amount the public sector owes, built up from borrowing over many years, minus some easy-to-sell assets such as cash. It is often shown as a share of GDP." },
  { id: "debt-interest", term: "Debt interest", group: "Public Money", def: "What the government pays each year in interest on what it owes. It rises when interest rates or inflation rise, because some gilts are linked to RPI." },
  { id: "council-tax-band", term: "Council tax band", group: "Public Money", def: "The band, from A to H in England, that a home is placed in based on its value in April 1991. Each council sets a Band D charge and the other bands are a fixed share of it.", page: { label: "Your Council", href: "/councils" } },

  { id: "net-migration", term: "Net migration", group: "Migration", def: "The number of people who moved to the UK to live for at least a year, minus the number who left to live elsewhere for at least a year. The ONS publishes it as an estimate, and early figures are often revised.", page: { label: "Immigration", href: "/immigration" } },
  { id: "asylum-seeker", term: "Asylum seeker and refugee", group: "Migration", def: "An asylum seeker has asked for protection in the UK and is waiting for a decision. A refugee is someone who has been granted that protection." },
  { id: "small-boat-arrivals", term: "Small boat arrivals", group: "Migration", def: "People detected arriving in the UK on small boats across the Channel, as counted by the Home Office. It does not include people who arrive undetected.", page: { label: "Small Boat Crossings", href: "/small-boat-channel-crossings" } },
  { id: "returns", term: "Returns", group: "Migration", def: "People who leave the UK after they no longer have the right to stay. Enforced returns are carried out by the Home Office; voluntary returns are people who leave themselves, sometimes with help." },
  { id: "foreign-national-offender", term: "Foreign national offender", group: "Migration", def: "Someone who is not a British citizen and has been convicted of a crime. The figures record nationality, not immigration status.", page: { label: "Foreign Nationals and Crime", href: "/foreign-nationals-and-crime" } },

  { id: "recorded-crime", term: "Police recorded crime", group: "Crime and Justice", def: "Crimes reported to and recorded by the police. It can rise or fall because of changes in how crimes are reported and recorded, not only because crime itself changed.", page: { label: "Justice and Policing", href: "/justice-policing" } },
  { id: "crime-survey", term: "Crime Survey for England and Wales", group: "Crime and Justice", def: "A survey that asks people about crimes they have experienced, including ones never reported to the police. For many types of crime it is the better guide to long-term trends." },
  { id: "remand", term: "Remand", group: "Crime and Justice", def: "Being held in prison while waiting for a trial or for sentencing. People on remand have not necessarily been found guilty." },
  { id: "caution", term: "Caution and conviction", group: "Crime and Justice", def: "A caution is a formal warning given instead of going to court, usually for less serious offences when the person admits it. A conviction is when a court finds someone guilty." },

  { id: "waiting-list", term: "NHS waiting list", group: "Health", def: "The number of treatments people in England are waiting for after being referred for planned hospital care. One person can be on the list for more than one treatment, so it counts waits, not people.", page: { label: "NHS and Adult Social Care", href: "/nhs-adult-social-care" } },
  { id: "18-weeks", term: "18-week standard", group: "Health", def: "The NHS standard that 92% of patients on the waiting list should have been waiting less than 18 weeks from referral." },
  { id: "four-hours", term: "Four-hour A&E standard", group: "Health", def: "The NHS standard that people attending A&E should be admitted, transferred or discharged within four hours of arriving." },

  { id: "majority", term: "Majority", group: "Politics and Councils", def: "When one party holds more seats than all the other parties put together. In the House of Commons, a working majority also allows for the Speaker and for MPs who do not take their seats.", page: { label: "Parliament and Polling", href: "/parliament-polling-legislation-tracker-page" } },
  { id: "no-overall-control", term: "No overall control", group: "Politics and Councils", def: "A council where no single party holds more than half the seats, so parties must work together to run it.", page: { label: "Your Council", href: "/councils" } },
  { id: "opinion-poll", term: "Opinion poll", group: "Politics and Councils", def: "A survey of a sample of people about how they would vote. Polls are estimates, not results, and any single poll can be a few points out. An average of several polls is usually a steadier guide." },
  { id: "register-of-interests", term: "Register of Members' Financial Interests", group: "Politics and Councils", def: "The public list where MPs declare outside earnings, gifts, donations and other interests that others might think could influence them. Declaring an interest does not mean anything wrong was done.", page: { label: "MP Financial Interests", href: "/mp-financial-interests-disclosures-page" } },
];

export default function Block() {
  const title = useTextSetting({ name: "page-title", label: "Title", initialValue: "Glossary" });
  const subtitle = useTextSetting({
    name: "page-subtitle",
    label: "Subtitle",
    initialValue: "What the words used with official figures mean, in plain English. Each term links to a page where you can see it in use.",
  });
  const updated = useTextSetting({ name: "page-updated", label: "Last updated", initialValue: "Last updated 30 November 2026" });

  const [q, setQ] = useState("");
  const [group, setGroup] = useState<string>("All");

  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // the block sits inside a shadow root, so look for the term inside this block, not the page document
    const go = () => {
      const id = decodeURIComponent((window.location.hash || "").replace(/^#/, "")) || (((window as any).__c10q || {}).term || "");
      if (!id || !/^[a-z0-9-]+$/.test(id)) return false;
      const el = rootRef.current?.querySelector<HTMLElement>('[id="' + id + '"]');
      if (!el) return false;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.classList.add("ring-2", "ring-[var(--c-ink)]");
      return true;
    };
    let tries = 0;
    const timer = setInterval(() => { if (go() || ++tries > 20) clearInterval(timer); }, 250);
    const onHash = () => { go(); };
    window.addEventListener("hashchange", onHash);
    return () => { clearInterval(timer); window.removeEventListener("hashchange", onHash); };
  }, []);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return TERMS.filter((t) => (group === "All" || t.group === group) && (!s || (t.term + " " + t.def + " " + (t.also || "")).toLowerCase().includes(s)));
  }, [q, group]);

  return (
    <div ref={rootRef} className="container py-8 md:py-10">
      <div className="content space-y-8">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">About the Figures</p>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-foreground">{title}</h1>
          <p className="max-w-3xl text-muted-foreground">{subtitle}</p>
          <p className="pt-1 text-xs text-muted-foreground">{updated}</p>
        </div>

        <div className="space-y-3">
          <label className="relative block max-w-xl">
            <span className="sr-only">Search the glossary</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search, for example inflation or remand"
              className="h-11 w-full rounded-lg border bg-card pl-9 pr-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-[var(--c-ink)]"
            />
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by topic">
            {["All", ...GROUPS].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                aria-pressed={group === g}
                className={"rounded-full border px-3 py-1.5 text-sm font-medium transition-colors " + (group === g ? "border-[var(--c-ink)] bg-[var(--c-ink)] text-white" : "bg-card text-foreground hover:border-[var(--c-ink)]")}
              >
                {g}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {shown.length === TERMS.length ? `${TERMS.length} terms` : `${shown.length} of ${TERMS.length} terms`}
          </p>
        </div>

        {shown.length === 0 ? (
          <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
            No terms match that search. If there is a word you would like explained, <a href="/get-in-touch" className="font-medium text-foreground underline underline-offset-2">tell us</a>.
          </div>
        ) : (
          GROUPS.filter((g) => shown.some((t) => t.group === g)).map((g) => (
            <section key={g} className="space-y-3">
              <h2 className="flex items-center gap-2 text-xl font-semibold text-foreground">
                <BookOpen className="h-5 w-5 shrink-0 text-primary" />
                {g}
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {shown.filter((t) => t.group === g).map((t) => (
                  <article key={t.id} id={t.id} className="min-w-0 scroll-mt-24 rounded-xl border bg-card p-5 shadow-sm" style={{ borderTop: "4px solid var(--c-ink)" }}>
                    <h3 className="font-semibold text-foreground">{t.term}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t.def}</p>
                    {t.also ? <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t.also}</p> : null}
                    {t.page ? (
                      <p className="mt-3 text-sm">
                        <a href={t.page.href} className="font-medium text-foreground underline underline-offset-2">See it on {t.page.label}</a>
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>
          ))
        )}

        <p className="max-w-3xl text-sm text-muted-foreground">
          These are short explanations, not official definitions. Each topic page links to the source that publishes the figure, where the full definition can be found. Spotted something wrong or missing?{" "}
          <a href="/get-in-touch" className="font-medium text-foreground underline underline-offset-2">Get in Touch</a>
        </p>
      </div>
    </div>
  );
}
