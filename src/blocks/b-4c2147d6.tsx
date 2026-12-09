import { useTextSetting, useNavigationSetting } from "@/lib/editable-settings";
import { NavigationAction } from "@/components/navigation-action";
import { Button } from "@/components/ui/button";

const RULES = [
  { t: "Questions People Ask", d: "Topics start from the questions people most often ask about the UK, such as \"Where do my taxes go?\", \"Who is my MP?\" and \"How many people crossed the Channel?\"" },
  { t: "What Is in the News", d: "If a figure is being argued about on the news or social media, you should be able to check it. That includes subjects that are politically charged." },
  { t: "An Official Source Exists", d: "A topic is only added if there is a published official source to build it on. Where there isn't, the page says so rather than filling the gap." },
  { t: "Every Topic Treated the Same", d: "Each topic gets the same sourcing, context and caveats, whichever side of a debate its figures might seem to help." },
];

const AREAS = [
  {
    area: "Economy and money",
    topics: [
      { name: "Key economic indicators", href: "/tax-fiscal-spending-key-economic-indicators-page", why: "Inflation, growth, interest rates and debt shape prices, mortgages and public finances.", freq: "Monthly (ONS), Bank Rate 8 times a year, gilt yields daily" },
      { name: "Jobs, pay and prices", href: "/labour-welfare-unemployment-living-standards", why: "Whether people are in work and whether pay is keeping up with prices.", freq: "Monthly (ONS)" },
      { name: "Tax", href: "/tax-page", why: "How much tax is collected and from what.", freq: "Monthly (HMRC)" },
      { name: "Spending", href: "/spending-page", why: "Where public money goes, department by department.", freq: "Yearly (HM Treasury, each July)" },
      { name: "Welfare and benefits", href: "/welfare-benefits", why: "What benefits cost and how many people claim them.", freq: "Yearly and quarterly (DWP)" },
      { name: "Business", href: "/business-page", why: "How many firms there are, start-ups, closures and investment.", freq: "Monthly to yearly (DBT, Insolvency Service, ONS)" },
      { name: "UK vs the world", href: "/uk-vs-the-world", why: "How the UK compares with other major economies.", freq: "Twice a year (IMF)" },
      { name: "Cost of living by capital", href: "/cost-of-living-by-capital", why: "Pay, tax and prices in the UK against other countries.", freq: "Yearly (OECD)" },
    ],
  },
  {
    area: "Public services",
    topics: [
      { name: "NHS and adult social care", href: "/nhs-adult-social-care", why: "Waiting times and care are among the things people ask about most.", freq: "Monthly (NHS England)" },
      { name: "Education and schools", href: "/education-schools-page", why: "Pupil numbers, results, attendance and funding.", freq: "Yearly (DfE)" },
      { name: "Justice and policing", href: "/justice-policing", why: "Crime, police numbers, courts and prisons.", freq: "Quarterly (ONS, Home Office, MoJ)" },
      { name: "Transport and infrastructure", href: "/transport-infrastructure-page", why: "Roads, rail, buses and road safety.", freq: "Quarterly to yearly (DfT, ORR)" },
      { name: "Defence and resilience", href: "/defence-resilience-page", why: "Armed forces numbers and defence spending.", freq: "Quarterly to yearly (MoD)" },
      { name: "Civil service", href: "/civil-service-headcount-page", why: "How many people work for central government.", freq: "Quarterly (Cabinet Office, ONS)" },
    ],
  },
  {
    area: "Immigration",
    topics: [
      { name: "Immigration", href: "/immigration", why: "Net migration, visas, asylum and returns are some of the most debated figures in the UK.", freq: "Quarterly (Home Office), twice a year (ONS net migration)" },
      { name: "Small boat crossings", href: "/small-boat-channel-crossings", why: "Asked about daily, so shown daily, with the full series since 2018.", freq: "Daily (Home Office)" },
      { name: "Foreign nationals and crime", href: "/foreign-nationals-and-crime", why: "Widely quoted and often misread, so shown with what the figures do and do not cover.", freq: "Quarterly (MoJ, Home Office)" },
      { name: "UK foreign aid", href: "/international-aid-overseas-spend", why: "What the UK spends on aid and where it goes.", freq: "Yearly (FCDO)" },
    ],
  },
  {
    area: "Politics and where you live",
    topics: [
      { name: "Parliament and politics", href: "/parliament-polling-legislation-tracker-page", why: "Seats, bills and opinion polls, with polls labelled as surveys.", freq: "As Parliament sits; polls as published" },
      { name: "MP financial interests", href: "/mp-financial-interests-disclosures-page", why: "What MPs have declared, as declared, with a link to the register.", freq: "About every two weeks (UK Parliament)" },
      { name: "Your MP", href: "/your-mp", why: "Who represents you and how they have voted.", freq: "As Parliament sits" },
      { name: "Your council", href: "/councils", why: "Council spending, council tax, crime, jobs and schools where you live.", freq: "Quarterly to yearly (MHCLG and others)" },
    ],
  },
];

const NOT_YET = [
  { t: "Housing and homelessness", d: "House prices are covered. Rents, housebuilding and homelessness are not yet." },
  { t: "Energy bills and climate", d: "Fuel prices are covered. Household energy bills and emissions are not yet." },
  { t: "Scotland, Wales and Northern Ireland services", d: "Health, schools and councils are run separately in each nation, and their figures are published separately. Most service pages cover England only, and say so." },
];

export default function Block() {
  const title = useTextSetting({ name: "page-title", label: "Title", initialValue: "How I Choose What to Cover" });
  const subtitle = useTextSetting({
    name: "page-subtitle",
    label: "Subtitle",
    initialValue: "Every topic on Civic 10DS, why it is here and how often its source publishes new figures. Civic 10DS is run by one person, Jason, so this is how I decide what goes on the site.",
  });
  const updated = useTextSetting({ name: "page-updated", label: "Last updated", initialValue: "Last updated 19 November 2026" });
  const contact = useNavigationSetting({
    name: "contact-link",
    label: "Suggest a topic link",
    initialValue: { action: "OPEN_PAGE", destination: "/get-in-touch", openIn: "SELF" },
  });

  return (
    <div className="container py-8 md:py-10">
      <div className="content space-y-10">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">About</p>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-foreground">{title}</h1>
          <p className="max-w-3xl text-muted-foreground">{subtitle}</p>
          <p className="pt-1 text-xs text-muted-foreground">{updated}</p>
        </div>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">How a Topic Gets on the Site</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {RULES.map((r) => (
              <div key={r.t} className="min-w-0 rounded-xl border bg-card p-5 shadow-sm" style={{ borderTop: "4px solid var(--c-ink)" }}>
                <p className="font-semibold text-foreground">{r.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{r.d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-foreground">Every Topic, and Why It Is Here</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              "Updates" is how often the official source publishes. The site picks up new figures automatically, usually the same day. For exact dates, see{" "}
              <a href="/coming-up" className="font-medium text-foreground underline underline-offset-2">Coming up</a>.
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              To keep the site easy to find your way around, related topics share one menu entry, with tabs at the top of the page to move between them. For example, Tax, Spending, Benefits, Foreign aid and Defence are all under Tax and Spending.
            </p>
          </div>
          <div className="space-y-6">
            {AREAS.map((a) => (
              <div key={a.area} className="overflow-hidden rounded-xl border bg-card shadow-sm">
                <div className="bg-[var(--c-ink)] px-5 py-3 text-sm font-semibold text-white">{a.area}</div>
                <div className="hidden grid-cols-12 gap-4 border-b px-5 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid">
                  <span className="col-span-3">Topic</span>
                  <span className="col-span-6">Why it is here</span>
                  <span className="col-span-3">Updates</span>
                </div>
                <ul>
                  {a.topics.map((t, i) => (
                    <li key={t.name} className={"grid gap-1 px-5 py-3 md:grid-cols-12 md:gap-4 " + (i ? "border-t" : "")}>
                      <a href={t.href} className="text-sm font-semibold text-foreground underline underline-offset-2 md:col-span-3">{t.name}</a>
                      <span className="text-sm leading-relaxed text-muted-foreground md:col-span-6">{t.why}</span>
                      <span className="text-sm text-muted-foreground md:col-span-3"><span className="font-medium text-foreground md:hidden">Updates: </span>{t.freq}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0 rounded-xl border bg-card p-5 shadow-sm md:p-6">
            <h2 className="text-lg font-semibold text-foreground">Not Covered Yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">On the list, and added when they can be built properly from official sources.</p>
            <div className="mt-3 space-y-3">
              {NOT_YET.map((n) => (
                <div key={n.t}>
                  <p className="text-sm font-semibold text-foreground">{n.t}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{n.d}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="min-w-0 rounded-xl border bg-card p-5 shadow-sm md:p-6" style={{ borderTop: "4px solid var(--c-ink)" }}>
            <h2 className="text-lg font-semibold text-foreground">Keeping the Balance</h2>
            <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground">
              <p>Some topics get more attention than others on the homepage, in the app's Feed and on social media. Small boats, for example, update every day, so they appear more often.</p>
              <p>Every three months I review the balance of topics featured in those places and publish the result here, so you can see whether any subject is getting more or less attention than its updates justify.</p>
              <p className="text-xs">First review due February 2027.</p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-6 shadow-sm md:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-1">
              <h3 className="text-xl font-semibold text-foreground">Want a topic added?</h3>
              <p className="text-sm text-muted-foreground">Tell me what you would like to see and which official source it could come from. Every suggestion is read.</p>
            </div>
            <Button asChild>
              <NavigationAction navigation={contact}>Suggest a topic</NavigationAction>
            </Button>
          </div>
        </section>

        <p className="max-w-3xl text-sm text-muted-foreground">
          Part of how Civic 10DS applies the Code of Practice for Statistics voluntarily. This is not an assessment or endorsement by the Office for Statistics Regulation.{" "}
          <a href="/about-civic10ds#code-of-practice" className="font-medium text-foreground underline underline-offset-2">Our standards</a>
        </p>
      </div>
    </div>
  );
}
