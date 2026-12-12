import { useState } from "react";
import { Image as ImageIcon, BookOpen, Clock, Mail, AlertCircle, ArrowRight, Copy, Check, Database } from "lucide-react";

const GREEN = "var(--c-ink)";
const EMAIL = "info@civic10ds.co.uk";

const CARDS = [
  {
    icon: ImageIcon,
    title: "Use Our Charts",
    body: "Every card and chart on the site has a share button that makes a ready-to-use image, with the source and date on it. They are free to use in articles, newsletters and broadcasts. Please credit Civic 10DS and the original source shown on the image.",
  },
  {
    icon: BookOpen,
    title: "Where the Figures Come From",
    body: "Every figure names the organisation that published it, such as the ONS, HMRC, NHS England, the Home Office, the Bank of England, the IMF or the OECD, and links to it. In your story, please cite that original source. Civic 10DS is not an official statistics producer.",
  },
  {
    icon: Clock,
    title: "How Up to Date It Is",
    body: "Figures update automatically. Most are refreshed every morning, headline releases such as inflation, jobs, GDP and the interest rate the same day, and small boat figures are checked against the Home Office page every hour through the day. Each card shows the period it covers and when it was last updated.",
  },
  {
    icon: AlertCircle,
    title: "Spotted something wrong?",
    body: "Tell us and we will check it against the source, correct it and note the change in our updates. Accuracy matters more to us than anything else on the site.",
  },
];

const PAGES = [
  { label: "Small Boat Crossings", note: "Daily, weekly and yearly Home Office figures", href: "/small-boat-channel-crossings" },
  { label: "Your MP and Council", note: "Finances, council tax, crime, jobs and schools for every council in England", href: "/councils" },
  { label: "Economy", note: "Inflation, interest rates, GDP, debt and gilts", href: "/tax-fiscal-spending-key-economic-indicators-page" },
  { label: "NHS and Adult Social Care", note: "Waiting lists, A&E, cancer, ambulances, delayed discharges", href: "/nhs-adult-social-care" },
  { label: "Tax and Spending", note: "What the government collects and where it goes", href: "/spending-page" },
  { label: "MPs' Financial Interests", note: "From the Register of Members' Financial Interests", href: "/mp-financial-interests-disclosures-page" },
  { label: "UK vs the World", note: "The UK against the G7 and others, from IMF data", href: "/uk-vs-the-world" },
];

export default function Block() {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {}
  }

  return (
    <div className="container py-10 md:py-14">
      <div className="content mx-auto max-w-4xl space-y-10">
        <header className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: GREEN }}>
            Press and media
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">For journalists</h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Civic 10DS gives you the official figures on the UK and every council in England in one place, in plain English, with no political spin and every number linked to its source. If a figure or chart would help your story, just ask.
          </p>
        </header>

        <section className="rounded-2xl border bg-card p-5 shadow-sm md:p-7" style={{ borderTop: `6px solid ${GREEN}` }}>
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <Mail className="h-5 w-5" style={{ color: GREEN }} /> Need a figure or a chart?
              </h2>
              <p className="mt-2 text-muted-foreground">
                Email us with what you are working on and your deadline. We can point you to the right figure and its source, or send a chart. We try to reply the same day.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row md:flex-col md:items-stretch">
              <a href={`mailto:${EMAIL}?subject=Press%20enquiry`} className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 font-semibold text-white" style={{ backgroundColor: GREEN }}>
                {EMAIL}
              </a>
              <button type="button" onClick={copy} className="inline-flex items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold hover:bg-muted">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy Email Address"}
              </button>
            </div>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Post: Civic10DS, 124 City Road, London, EC1V 2NX. On X: <a href="https://x.com/Civic10DS" target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">@Civic10DS</a>
          </p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          {CARDS.map((c) => (
            <div key={c.title} className="rounded-2xl border bg-card p-5 shadow-sm">
              <c.icon className="h-5 w-5" style={{ color: GREEN }} />
              <h3 className="mt-3 text-lg font-bold">{c.title}</h3>
              <p className="mt-2 text-muted-foreground">{c.body}</p>
            </div>
          ))}
        </section>

        <a href={`mailto:${EMAIL}?subject=Data%20request`} className="flex items-center justify-between gap-4 rounded-2xl border bg-card p-5 shadow-sm hover:bg-muted/60">
          <span className="flex min-w-0 items-start gap-4">
            <Database className="mt-0.5 h-5 w-5 shrink-0" style={{ color: GREEN }} />
            <span className="min-w-0">
              <span className="block text-lg font-bold">Need the data itself?</span>
              <span className="block text-muted-foreground">Email us and we can send the tables behind a page, by council or by MP, for your own spreadsheets or charts.</span>
            </span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </a>

        <section>
          <h2 className="text-xl font-bold">Pages Reporters Use Most</h2>
          <div className="mt-4 divide-y rounded-2xl border bg-card">
            {PAGES.map((p) => (
              <a key={p.href} href={p.href} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-muted/60">
                <span className="min-w-0">
                  <span className="block font-semibold">{p.label}</span>
                  <span className="block text-sm text-muted-foreground">{p.note}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </a>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-muted/60 p-5 md:p-6">
          <h2 className="text-lg font-bold">About Civic 10DS</h2>
          <p className="mt-2 text-muted-foreground">
            Civic 10 Downing Street (Civic 10DS) is an independent website. It is not a government service and is not linked to any political party, campaign or newspaper. Figures come from official publications released under the Open Government Licence and other open licences.{" "}
            <a href="/about-civic10ds#code-of-practice" className="font-medium underline underline-offset-2" style={{ color: GREEN }}>
              Read our standards
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
