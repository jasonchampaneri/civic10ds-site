import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import CATALOGUE from "@/data-catalogue.json";

// Open data: every table behind the site, as CSV (for spreadsheets) or JSON (for developers), grouped by page
const nice = (t: string) => t.replace(/_/g, " ").replace(/\bKpis\b/, "headline figures");

export default function Block() {
  const [q, setQ] = useState("");
  const groups = useMemo(() => {
    const n = q.trim().toLowerCase();
    const m = new Map<string, { route: string; page: string; tabs: string[] }>();
    for (const c of CATALOGUE as { tab: string; route: string; page: string }[]) {
      if (n && !(c.tab + " " + c.page).toLowerCase().includes(n)) continue;
      if (!m.has(c.route)) m.set(c.route, { route: c.route, page: c.page, tabs: [] });
      m.get(c.route)!.tabs.push(c.tab);
    }
    return [...m.values()].sort((a, b) => a.page.localeCompare(b.page));
  }, [q]);
  return (
    <div className="container py-8 md:py-10">
      <div className="content space-y-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Open data</p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">Download the Data Behind Every Page</h1>
          <p className="text-muted-foreground">Every table on Civic 10DS, free to download. CSV opens in Excel, Google Sheets or Numbers. JSON is for developers and updates automatically, so you can build on it. Each file is the same data the site shows, refreshed when the official source publishes.</p>
          <p className="text-sm text-muted-foreground">Contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">Open Government Licence v3.0</a> and Parliamentary information under the Open Parliament Licence. International tables use IMF and OECD data under their own terms. Please credit "Civic 10DS, from" followed by the original source named on the page.</p>
        </div>
        <label className="flex max-w-md items-center gap-2 rounded-lg border bg-card px-3 py-2">
          <Search className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">Search the tables</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, e.g. inflation, prisons, councils" className="w-full bg-transparent text-sm outline-none" />
        </label>
        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((g) => (
            <section key={g.route} className="rounded-xl border bg-card p-5 shadow-sm">
              <h2 className="text-base font-semibold text-foreground"><a href={g.route} className="no-underline hover:underline">{g.page}</a></h2>
              <ul className="mt-3 divide-y">
                {g.tabs.map((t) => (
                  <li key={t} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0 truncate text-foreground">{nice(t)}</span>
                    <span className="flex shrink-0 gap-2">
                      <a href={"/api/csv/" + encodeURIComponent(t) + ".csv"} className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium text-foreground no-underline hover:border-primary"><Download className="h-3.5 w-3.5" aria-hidden="true" />CSV<span className="sr-only"> for {nice(t)}</span></a>
                      <a href={"/api/data/" + encodeURIComponent(t) + ".json"} className="rounded-md border px-2 py-1 text-xs font-medium text-foreground no-underline hover:border-primary">JSON<span className="sr-only"> for {nice(t)}</span></a>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {!groups.length ? <p className="text-sm text-muted-foreground">No tables match that search.</p> : null}
      </div>
    </div>
  );
}
