import { useMemo, useState } from "react";
import { datasource, useRecords, q } from "@/lib/datasource";

// Every council A to Z, each linking to its own page (/councils/<name>)
const ds = datasource.define({ councils: "councils" });
const sel = q.select({ name: "Council", type: "Type", region: "Region" });
const slug = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function Block() {
  const { data } = useRecords({ from: ds.councils, select: sel, count: 600 });
  const [open, setOpen] = useState(false);
  const list = useMemo(() => (data ? data.pages.flatMap((p: any) => p.items).map((i: any) => i.fields).filter((c: any) => c.name) : []).sort((a: any, b: any) => a.name.localeCompare(b.name)), [data]);
  if (!list.length) return null;
  const shown = open ? list : list.slice(0, 60);
  return (
    <div className="container py-8">
      <section className="content">
        <h2 className="text-xl font-semibold text-foreground">All Councils in England, A to Z</h2>
        <p className="mt-1 text-sm text-muted-foreground">Each council has its own page with council tax, spending, who runs it, crime, jobs, schools and local MPs.</p>
        <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((c: any) => (
            <li key={c.name} className="min-w-0 truncate text-sm"><a href={"/councils/" + slug(c.name)} className="text-foreground underline-offset-2 hover:text-primary hover:underline">{c.name}</a></li>
          ))}
        </ul>
        {list.length > 60 ? <button type="button" onClick={() => setOpen((o) => !o)} className="mt-4 text-sm font-medium text-primary underline underline-offset-2">{open ? "Show fewer" : `Show all ${list.length} councils`}</button> : null}
      </section>
    </div>
  );
}
