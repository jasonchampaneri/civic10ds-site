// Section tabs: links between the pages that make up one topic. The same code on every page in a group;
// the group and the current tab come from the page address.
const GROUPS: { title: string; tabs: [string, string][] }[] = [
  { title: "Economy", tabs: [["/tax-fiscal-spending-key-economic-indicators-page", "Overview"], ["/labour-welfare-unemployment-living-standards", "Jobs, pay and prices"], ["/business-page", "Business"]] },
  { title: "Tax and Spending", tabs: [["/spending-page", "Spending"], ["/tax-page", "Tax"], ["/welfare-benefits", "Benefits"], ["/international-aid-overseas-spend", "Foreign aid"], ["/defence-resilience-page", "Defence"]] },
  { title: "Crime and Justice", tabs: [["/justice-policing", "Crime and justice"], ["/foreign-nationals-and-crime", "Foreign nationals"]] },
  { title: "Schools and Transport", tabs: [["/education-schools-page", "Schools"], ["/transport-infrastructure-page", "Transport"]] },
  { title: "Immigration", tabs: [["/immigration", "Immigration"], ["/small-boat-channel-crossings", "Small boats"]] },
  { title: "Parliament", tabs: [["/parliament-polling-legislation-tracker-page", "Parliament"], ["/civil-service-headcount-page", "Civil service"]] },
  { title: "Your MP and Council", tabs: [["/your-mp", "Your MP"], ["/councils", "Your council"], ["/mp-financial-interests-disclosures-page", "MPs' interests"]] },
  { title: "UK vs the World", tabs: [["/uk-vs-the-world", "G7 and more"], ["/cost-of-living-by-capital", "Capital cities"]] },
];

export default function Block() {
  const raw = typeof window !== "undefined" ? (new URLSearchParams(window.location.search).get("page") || window.location.pathname) : "/";
  const path = raw.replace(/\/+$/, "") || "/";
  const group = GROUPS.find((g) => g.tabs.some(([p]) => p === path));
  if (!group) return null;
  return (
    <div className="container" style={{ background: "var(--c-bg)" }}>
      <nav aria-label={group.title + " sections"} className="content pt-4 pb-1" style={{ color: "var(--c-ink)" }}>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--c-s2)" }}>{group.title}</div>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {group.tabs.map(([p, label]) => {
            const on = p === path;
            return (
              <a key={p} href={p} aria-current={on ? "page" : undefined}
                className="inline-flex min-h-[40px] shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors"
                style={on ? { background: "var(--c-ink)", borderColor: "var(--c-ink)", color: "var(--c-card)" } : { background: "var(--c-card)", borderColor: "var(--c-line)", color: "var(--c-ink)" }}>
                {label}
              </a>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
