import { useState } from "react";
import { useRecords, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { CalendarClock, ExternalLink, ArrowRight } from "lucide-react";

const select = q.select({
  date: "Date",
  day: "Day",
  time: "Time",
  release: "Release",
  topic: "Topic",
  page: "Page",
  pageLink: "Page link",
  publisher: "Publisher",
  status: "Status",
  link: "Link",
});

type Row = { id: string; date: string; day: string; time: string; release: string; topic: string; page: string; pageLink: string; publisher: string; status: string; link: string };

function str(v: any): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object" && "url" in v) return String((v as any).url || "");
  return String(v);
}

function isoOf(v: any): string {
  const s = str(v);
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toISOString().slice(0, 10);
}

export default function Block() {
  const title = useTextSetting({ name: "page-title", label: "Title", initialValue: "Coming up" });
  const subtitle = useTextSetting({
    name: "page-subtitle",
    label: "Subtitle",
    initialValue: "When the official figures behind Civic 10DS are next due, taken from the government's own release calendar and updated every morning.",
  });
  const [page, setPage] = useState("All");

  const { data, status, hasNextPage, fetchNextPage, isFetchingNextPage } = useRecords({ select, count: 100 });

  if (status === "pending") {
    return (
      <div className="container py-8 md:py-10"><div className="content"><p className="text-muted-foreground">Loading the release calendar…</p></div></div>
    );
  }
  if (status === "error") {
    return (
      <div className="container py-8 md:py-10"><div className="content"><p className="text-muted-foreground">The release calendar could not be loaded. Please try again later.</p></div></div>
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const all: Row[] = data.pages
    .flatMap((p: any) => p.items)
    .map((it: any) => ({
      id: it.id,
      date: isoOf(it.fields.date),
      day: str(it.fields.day),
      time: str(it.fields.time),
      release: str(it.fields.release),
      topic: str(it.fields.topic),
      page: str(it.fields.page),
      pageLink: str(it.fields.pageLink),
      publisher: str(it.fields.publisher),
      status: str(it.fields.status),
      link: str(it.fields.link),
    }))
    .filter((r: Row) => r.release && r.date >= todayIso)
    .sort((a: Row, b: Row) => (a.date + a.time).localeCompare(b.date + b.time));

  const pages = ["All", ...Array.from(new Set(all.map((r) => r.page))).sort()];
  const rows = page === "All" ? all : all.filter((r) => r.page === page);

  const groups: { day: string; date: string; items: Row[] }[] = [];
  rows.forEach((r) => {
    const g = groups[groups.length - 1];
    if (g && g.date === r.date) g.items.push(r);
    else groups.push({ day: r.day, date: r.date, items: [r] });
  });

  const weekAhead = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const next = all[0];

  return (
    <div className="container py-8 md:py-10">
      <div className="content space-y-8">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">About the figures</p>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-foreground">{title}</h1>
          <p className="max-w-3xl text-muted-foreground">{subtitle}</p>
        </div>

        {next && (
          <div className="rounded-2xl bg-[var(--c-ink)] p-5 text-white shadow-sm md:p-6">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--c-comp)]">
              <CalendarClock className="h-4 w-4" /> Next release
            </p>
            <p className="mt-2 text-xl font-bold leading-snug md:text-2xl">{next.topic}</p>
            <p className="mt-1 text-sm text-white/90">
              {next.day}{next.time ? ", " + next.time : ""} · {next.publisher}
            </p>
            <p className="mt-1 text-sm text-white/80">{next.release}</p>
            {next.pageLink && (
              <a href={next.pageLink} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-white underline underline-offset-2">
                {next.page} <ArrowRight className="h-4 w-4" />
              </a>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-foreground">Show:</span>
          {pages.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPage(p)}
              className={
                "rounded-full border px-3 py-1 text-sm transition-colors " +
                (page === p ? "border-[var(--c-ink)] bg-[var(--c-ink)] text-white" : "bg-card text-foreground hover:bg-muted")
              }
            >
              {p}
            </button>
          ))}
        </div>

        {groups.length === 0 ? (
          <p className="text-muted-foreground">Nothing is due for this page in the next ten weeks.</p>
        ) : (
          <div className="space-y-5">
            {groups.map((g) => (
              <section key={g.date} className="overflow-hidden rounded-xl border bg-card shadow-sm">
                <div className="flex items-center justify-between border-b bg-muted/40 px-5 py-2.5">
                  <p className="text-sm font-semibold text-foreground">{g.day}</p>
                  {g.date <= weekAhead && <span className="rounded-full bg-[var(--c-ink)]/10 px-2 py-0.5 text-xs font-medium text-[var(--c-ink)]">This week</span>}
                </div>
                <ul>
                  {g.items.map((r, i) => (
                    <li key={r.id} className={"grid gap-1 px-5 py-3 md:grid-cols-12 md:gap-4 " + (i ? "border-t" : "")}>
                      <span className="text-sm font-semibold tabular-nums text-foreground md:col-span-1">{r.time || "TBC"}</span>
                      <div className="min-w-0 md:col-span-8">
                        <p className="text-sm font-semibold text-foreground">{r.topic}</p>
                        <a href={r.link} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex items-start gap-1 text-sm text-muted-foreground underline underline-offset-2">
                          <span>{r.release}</span>
                          <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        </a>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {r.publisher}
                          {r.status === "Provisional date" ? " · Date not yet confirmed" : ""}
                        </p>
                      </div>
                      {r.pageLink && (
                        <a href={r.pageLink} className="text-sm font-medium text-foreground underline underline-offset-2 md:col-span-3 md:text-right">
                          {r.page}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {hasNextPage && (
          <button type="button" onClick={() => fetchNextPage()} className="rounded-lg border bg-card px-4 py-2 text-sm font-medium">
            {isFetchingNextPage ? "Loading…" : "Show more"}
          </button>
        )}

        <div className="max-w-3xl space-y-2 rounded-xl border bg-muted/40 p-5 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">About this calendar</p>
          <p>
            Dates and times come from the GOV.UK research and statistics release calendar, where official statistics are announced in advance. Bank Rate decisions come from the Bank of England. The list is rebuilt automatically every morning and covers the next ten weeks.
          </p>
          <p>
            Producers sometimes move a release. Dates marked "not yet confirmed" are provisional. Most figures appear on Civic 10DS the same day they are published.
          </p>
          <p>
            Part of how Civic 10DS applies the Code of Practice for Statistics voluntarily.{" "}
            <a href="/how-topics-are-chosen" className="font-medium text-foreground underline underline-offset-2">How topics are chosen</a>
          </p>
        </div>
      </div>
    </div>
  );
}
