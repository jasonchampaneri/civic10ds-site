// Home page "Explore by Topic" (12 Dec 2026): a short list of topics in four groups, each linking to its page.
// Replaces the tabbed topic cards, which put too many figures on the home page.
const GROUPS: { title: string; items: [string, string, string][] }[] = [
  { title: "Money and the Economy", items: [["Economy", "Prices, jobs, growth and interest rates", "/tax-fiscal-spending-key-economic-indicators-page"], ["Tax and Spending", "Where the money comes from and goes", "/spending-page"], ["UK vs the World", "How the UK compares", "/uk-vs-the-world"]] },
  { title: "Public Services", items: [["NHS and Social Care", "Waiting lists and performance", "/nhs-adult-social-care"], ["Schools and Transport", "Pupils, results, rail and roads", "/education-schools-page"], ["Crime and Justice", "Crime, courts and prisons", "/justice-policing"]] },
  { title: "Immigration", items: [["Immigration", "Visas, asylum and net migration", "/immigration"], ["Small Boats", "Channel crossings", "/small-boat-channel-crossings"]] },
  { title: "Politics and Your Area", items: [["Parliament", "Voting intention, seats and new laws", "/parliament-polling-legislation-tracker-page"], ["Your MP and Council", "Who represents you, and what you pay", "/your-mp"]] },
];
const Chevron = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className="shrink-0 text-[var(--c-muted)]"><path d="M6 3l5 5-5 5" /></svg>
);
export default function Block() {
  return (
    <div className="container py-6 md:py-10">
      <section id="topics" className="content flex flex-col gap-4">
        <h2 className="text-[21px] font-bold tracking-tight md:text-2xl">Explore by Topic</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {GROUPS.map((g) => (
            <div key={g.title} className="flex flex-col gap-2.5">
              <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--c-muted)]">{g.title}</p>
              <div className="overflow-hidden rounded-[14px] border border-[var(--c-line)] bg-[var(--c-card)]">
                {g.items.map(([t, d, h]) => (
                  <a key={h} href={h} className="flex items-center justify-between gap-3 border-b border-[var(--c-line)] px-4 py-3.5 text-[var(--c-ink)] no-underline last:border-0 hover:bg-[var(--c-raised)]">
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-[15px] font-medium">{t}</span>
                      <span className="text-xs text-[var(--c-muted)]">{d}</span>
                    </span>
                    <Chevron />
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
