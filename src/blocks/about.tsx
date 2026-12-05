import { useTextSetting, useNavigationSetting } from "@/lib/editable-settings";
import { NavigationAction } from "@/components/navigation-action";
import { Button } from "@/components/ui/button";
import {
  Landmark, Vote, Receipt, Coins, Wallet, HeartPulse, GraduationCap, Shield, Gavel, Bus,
  Briefcase, TrendingUp, MapPin, Building2, FolderKanban, Ship, Globe, Database, RefreshCw,
  FileCheck, ShieldCheck, ArrowRight, Search, Gauge, Scale, Banknote, BadgeCheck,
} from "lucide-react";

const TQV = [
  {
    title: "Trustworthiness",
    lead: "Independent and open about how we work.",
    points: [
      "Civic 10DS is independent. It is not linked to any political party, campaign or government department.",
      "It is kept free by voluntary donations. Donors have no say over what we publish or how figures are presented.",
      "We publish official figures as they were released. We do not adjust them to tell a story, and we treat every party and position the same way.",
      "If you report an error, we check it against the source and fix confirmed mistakes promptly.",
    ],
  },
  {
    title: "Quality",
    lead: "Every number traceable to its official source.",
    points: [
      "Every figure names its official source and date, with a link where one exists.",
      "Most data is collected automatically from the source publication on a schedule, and every update is logged.",
      "An automated check runs every morning for failed updates, out-of-date dates and broken pages, and the site is reviewed for accuracy each month.",
      "Provisional figures and later revisions are flagged. Where we work something out ourselves, such as a share, a total or people per boat, we say how.",
    ],
  },
  {
    title: "Value",
    lead: "Useful to anyone, not just experts.",
    points: [
      "Free to use, with no paywall and no advertising.",
      "Plain-English explanations of what each figure covers and what it leaves out.",
      "Designed to work on a phone as well as a computer, so figures can be checked and shared anywhere.",
      "We act on feedback from users, and many recent improvements came directly from it.",
    ],
  },
];

const GUARD = [
  { title: "Context with every headline figure", text: "A figure is shown with its date, its source and what it is being compared with, so it is not read on its own." },
  { title: "What a figure covers", text: "Pages say what is counted, what is left out, and how a figure differs from similar measures you may have seen elsewhere." },
  { title: "Estimates and provisional figures", text: "Figures that are estimates, provisional or likely to be revised are labelled, and polling is shown as a survey, not a result." },
  { title: "Corrections in the open", text: "When a figure on the site was wrong, the correction is listed with the date, what was wrong and what changed." },
];

const TOPICS = [
  { icon: Vote, name: "Parliament & Politics", href: "/parliament-polling-legislation-tracker-page", text: "Seats, working majority, polling and bills" },
  { icon: Landmark, name: "MP Financial Interests", href: "/mp-financial-interests-disclosures-page", text: "What every MP has declared on the register" },
  { icon: Gauge, name: "Key Economic Indicators", href: "/tax-fiscal-spending-key-economic-indicators-page", text: "Inflation, growth, interest rates, debt and house prices" },
  { icon: Receipt, name: "Tax", href: "/tax-page", text: "What HMRC collects, tax by tax" },
  { icon: Coins, name: "Spending", href: "/spending-page", text: "Where government money goes (HM Treasury)" },
  { icon: Wallet, name: "Welfare & Benefits", href: "/welfare-benefits", text: "Benefit spending and claimants (DWP)" },
  { icon: HeartPulse, name: "NHS & Adult Social Care", href: "/nhs-adult-social-care", text: "Waiting times, A&E, cancer and care" },
  { icon: GraduationCap, name: "Education & Schools", href: "/education-schools-page", text: "Pupils, results, attendance and funding" },
  { icon: Shield, name: "Defence & Resilience", href: "/defence-resilience-page", text: "Forces, equipment, spending and risks" },
  { icon: Gavel, name: "Justice & Policing", href: "/justice-policing", text: "Crime, police, courts, prisons, probation" },
  { icon: Bus, name: "Transport & Infrastructure", href: "/transport-infrastructure-page", text: "Roads, rail, buses, flying and vehicles" },
  { icon: Briefcase, name: "Business", href: "/business-page", text: "Firms, start-ups, insolvencies, investment" },
  { icon: TrendingUp, name: "Jobs, Pay & Prices", href: "/labour-welfare-unemployment-living-standards", text: "Work, earnings and inflation (ONS)" },
  { icon: MapPin, name: "Regional Profiles", href: "/regional-profiles-page", text: "Who lives where, from the census" },
  { icon: Building2, name: "Civil Service", href: "/civil-service-headcount-page", text: "Headcount by department" },
  { icon: FolderKanban, name: "Major Government Projects", href: "/major-capital-projects", text: "Cost and delivery confidence (NISTA)" },
  { icon: Ship, name: "Small Boat Crossings", href: "/small-boat-channel-crossings", text: "Channel crossings (Home Office)" },
  { icon: Search, name: "Council Directory", href: "/councils", text: "Search any English council: MPs, spending, council tax, crime, jobs, schools" },
  { icon: Scale, name: "UK vs the World", href: "/uk-vs-the-world", text: "How the UK compares with eight other major economies (IMF)" },
  { icon: Banknote, name: "Cost of Living by Capital", href: "/cost-of-living-by-capital", text: "Take-home pay, tax and prices across 37 capitals (OECD)" },
  { icon: Globe, name: "UK Foreign Aid", href: "/international-aid-overseas-spend", text: "Where UK aid goes and what it buys" },
];

const STEPS = [
  { icon: Database, title: "Official Sources", text: "Every figure comes from a published official source such as the ONS, HMRC, NHS England, the Department for Education or the Ministry of Defence." },
  { icon: RefreshCw, title: "Updated Automatically", text: "Data is collected on a schedule and loaded into the site, so pages refresh themselves when new figures are published." },
  { icon: FileCheck, title: "Sources Shown", text: "Each page names its sources and explains what the figures do and do not cover. The few numbers copied by hand are labelled as such." },
  { icon: ShieldCheck, title: "Checked Every Day", text: "An automated check looks for failed updates, out-of-date dates and broken pages every morning, and the whole site is reviewed for accuracy each month." },
];

const PRINCIPLES = [
  { title: "Official Figures Only", text: "Every number you see comes from a published official source, with a link so you can check it. Where there is no official figure, you are told so." },
  { title: "Plain English", text: "You don't need a statistics degree. Each figure tells you what it means and what it leaves out." },
  { title: "No Side", text: "You get the figures without a party, campaign or newspaper behind them. Every party and position is treated the same way." },
  { title: "Close to Home", text: "You can see national figures and your own council's figures side by side, because both affect your life." },
  { title: "Free to Everyone", text: "No paywall, no adverts and no sign-up. You shouldn't have to pay to be informed." },
  { title: "Corrections Welcome", text: "Spot something wrong? Tell us the page, the figure and where you saw a different number." },
];

const BAR = { borderTop: "4px solid #0B5D3B" };
const LINK = "font-medium text-foreground underline underline-offset-2";

function RowLink({ href, title, text }: { href: string; title: string; text: string }) {
  return (
    <a href={href} className="group flex items-center justify-between gap-4 rounded-xl border bg-card p-5 no-underline shadow-sm transition-shadow hover:shadow-md">
      <div className="min-w-0">
        <p className="font-semibold text-foreground">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>
      </div>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}

export default function Block() {
  const title = useTextSetting({ name: "page-title", label: "Title", initialValue: "About Civic 10DS", required: true });
  const subtitle = useTextSetting({ name: "page-subtitle", label: "Subtitle", initialValue: "" });
  const contactLink = useNavigationSetting({ name: "contact-link", label: "Contact button link", initialValue: { destination: "/get-in-touch", openIn: "SELF" } });
  const donateLink = useNavigationSetting({ name: "donate-link", label: "Donate button link", initialValue: { destination: "/donate", openIn: "SELF" } });

  return (
    <div className="container py-8 md:py-10">
      <div className="content space-y-14">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-foreground">{title}</h1>
          {subtitle && <p className="text-muted-foreground max-w-3xl">{subtitle}</p>}
        </div>

        <section id="why" className="scroll-mt-24 overflow-hidden rounded-2xl bg-[#0B5D3B] p-6 text-white md:p-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B5D2C4]">Why it matters</p>
          <h2 className="mt-2 max-w-3xl text-2xl font-extrabold leading-tight tracking-tight md:text-4xl">What happens in the UK affects you. Now it's easy to see.</h2>
          <div className="mt-5 grid max-w-4xl gap-4 text-[15px] leading-relaxed text-white/90 md:grid-cols-2 md:gap-8 md:text-base">
            <p>The facts about the UK and your council affect your money, your services and your vote. But they are hard to find, and they usually reach you with a political spin.</p>
            <p>Here you get the official figures in one place, explained in plain English, with the source of every number. You can check them, share them and make up your own mind.</p>
          </div>
          <p className="mt-6 text-lg font-bold text-[#FFC629] md:text-xl">Know what's happening in the UK.</p>
        </section>

        <section className="space-y-5">
          <div>
            <h3 className="text-xl font-semibold text-foreground">What You Will Find Here</h3>
            <p className="text-sm text-muted-foreground mt-1">Twenty topic pages and a council directory, each built from the official publications for that area.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOPICS.map((t) => {
              const Icon = t.icon;
              return (
                <a key={t.name} href={t.href} className="group flex items-start gap-3 rounded-xl border bg-card p-4 no-underline transition-shadow hover:shadow-md">
                  <div className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary shrink-0"><Icon className="h-5 w-5" /></div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">{t.name}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">{t.text}</p>
                  </div>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </a>
              );
            })}
          </div>
        </section>

        <section className="space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">How it works</p>
            <h3 className="mt-1 text-xl font-semibold text-foreground md:text-2xl">Official Sources. <span className="text-primary">Sources Shown.</span></h3>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={s.title} className="rounded-xl border bg-card p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-primary/10 p-2 text-primary"><Icon className="h-5 w-5" /></div>
                    <span className="text-xs font-semibold text-muted-foreground tabular-nums">STEP {i + 1}</span>
                  </div>
                  <p className="font-semibold text-foreground">{s.title}</p>
                  <p className="text-sm text-muted-foreground">{s.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-5">
          <div>
            <h3 className="text-xl font-semibold text-foreground">What You Get</h3>
            <p className="mt-1 text-sm text-muted-foreground">On every page, chart and post.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {PRINCIPLES.map((p) => (
              <div key={p.title} className="min-w-0 rounded-xl border bg-card p-5 shadow-sm space-y-2" style={BAR}>
                <p className="font-semibold text-foreground">{p.title}</p>
                <p className="text-sm text-muted-foreground">{p.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="code-of-practice" className="space-y-5">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Our standards</p>
            <h3 className="mt-1 flex items-center gap-2 text-xl font-semibold text-foreground md:text-2xl">
              <BadgeCheck className="h-6 w-6 shrink-0 text-primary" />
              We Voluntarily Apply the Code of Practice for Statistics
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              The{" "}
              <a href="https://osr.statisticsauthority.gov.uk/the-code-of-practice-for-statistics/" target="_blank" rel="noopener noreferrer" className={LINK}>Code of Practice for Statistics</a>{" "}
              is published by the Office for Statistics Regulation (OSR). It sets the standards that official statistics must meet so the public can trust them, built on three pillars: trustworthiness, quality and value. Organisations outside government can choose to follow it. This is our own statement of how we do that. Civic 10DS is not an official statistics producer, and this statement is not an assessment or endorsement by the OSR.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {TQV.map((p) => (
              <div key={p.title} className="rounded-xl border bg-card p-5 shadow-sm" style={BAR}>
                <p className="text-lg font-semibold text-foreground">{p.title}</p>
                <p className="mt-0.5 text-sm font-medium text-primary">{p.lead}</p>
                <ul className="mt-3 space-y-2">
                  {p.points.map((pt) => (
                    <li key={pt} className="flex gap-2 text-sm text-muted-foreground">
                      <span className="mt-[7px] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div id="misuse" className="scroll-mt-24 rounded-xl border bg-card p-5 shadow-sm md:p-6">
            <p className="text-lg font-semibold text-foreground">How We Guard Against Figures Being Misread</p>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
              The way figures are presented here is informed by the Office for Statistics Regulation's action guide, Addressing misuse and misinterpretation of official statistics (September 2026). The guide is written for the people who produce official statistics. Civic 10DS reuses those statistics, and applies the guide voluntarily where it fits a site like this one. This is not an assessment or endorsement by the OSR.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {GUARD.map((g) => (
                <div key={g.title} className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{g.title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{g.text}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm"><a href="/corrections" className={LINK}>See corrections and how to challenge a figure</a></p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div id="funding" className="scroll-mt-24 min-w-0 rounded-xl border bg-card p-5 shadow-sm md:p-6" style={BAR}>
              <p className="text-lg font-semibold text-foreground">How Civic 10DS Is Funded</p>
              <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground">
                <p>Civic 10DS is run and paid for by its founder, Jason Champaneri. The running costs are the website platform, the domain, the app developer account, email and the software tools used to build and check the site. They come out of his own pocket.</p>
                <p>The only other income is voluntary donations from people who use the site. Donations are optional, and they don't buy anything: no say over which topics are covered, how figures are shown or what is said about them.</p>
                <p>Civic 10DS takes no money from political parties, campaigns, lobby groups or government, and has no advertising or sponsors.</p>
                <p>If that changes, for example if paid data access for organisations goes ahead, this section will be updated the same day. The same rule will apply: no customer, donor or partner can influence what is published or how. The figures on the website and in the app will stay free.</p>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Last updated 19 November 2026</p>
            </div>
            <a href="/how-ai-is-used" className="group flex min-w-0 flex-col justify-between rounded-xl border bg-card p-5 no-underline shadow-sm transition-shadow hover:shadow-md md:p-6" style={BAR}>
              <div>
                <p className="text-lg font-semibold text-foreground">How AI Is Used at Civic 10DS</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Civic 10DS is run by one person with help from an AI assistant. See what the AI does, what it doesn't do, how its work is checked, and what happens if the AI service stops working.</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-foreground">Read how AI is used <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
            </a>
          </div>
          <RowLink href="/coming-up" title="Coming Up: The Release Calendar" text="When the official figures behind each page are next due, from the government's own release calendar." />
          <RowLink href="/how-topics-are-chosen" title="How Topics Are Chosen" text="Every topic on the site, why it is here, how often its source updates, and what is not covered yet." />
          <div className="rounded-xl border bg-muted/40 p-5 text-sm text-muted-foreground space-y-2">
            <p className="font-semibold text-foreground">Data licences</p>
            <p>
              Contains public sector information licensed under the{" "}
              <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer" className={LINK}>Open Government Licence v3.0</a>. Contains Parliamentary information licensed under the{" "}
              <a href="https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/" target="_blank" rel="noopener noreferrer" className={LINK}>Open Parliament Licence v3.0</a>. International comparisons use IMF and OECD data under those organisations' own terms, as named on each page.
            </p>
            <p className="text-xs">Statement last reviewed 19 November 2026.</p>
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-6 md:p-8 shadow-sm">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1 max-w-xl">
              <h3 className="text-xl font-semibold text-foreground">Spotted something wrong, or want to help?</h3>
              <p className="text-sm text-muted-foreground">Send us a correction or an idea, or give a little to keep the facts free for everyone.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild><NavigationAction navigation={contactLink}>Get in Touch</NavigationAction></Button>
              <Button variant="outline" asChild><NavigationAction navigation={donateLink}>Donate</NavigationAction></Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
