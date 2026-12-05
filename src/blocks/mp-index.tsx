import { useMemo, useState } from "react";
import { datasource, useRecords, q } from "@/lib/datasource";

// Every constituency A to Z, each linking to its MP page (/mp/<constituency>)
const ds = datasource.define({ mps: "mps" });
const sel = q.select({ name: "MP Name", con: "Constituency", party: "Party" });
const slug = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function Block() {
  const { data } = useRecords({ from: ds.mps, select: sel, count: 600 });
  const [open, setOpen] = useState(false);
  const list = useMemo(() => (data ? data.pages.flatMap((p: any) => p.items).map((i: any) => i.fields).filter((c: any) => c.con) : []).sort((a: any, b: any) => a.con.localeCompare(b.con)), [data]);
  if (!list.length) return null;
  const shown = open ? list : list.slice(0, 60);
  return (
    <div className="container py-8">
      <section className="content">
        <h2 className="text-xl font-semibold text-foreground">Every MP, by Constituency</h2>
        <p className="mt-1 text-sm text-muted-foreground">Each MP has a page with how the seat was won, their latest votes, what they have declared and the local council's figures.</p>
        <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((c: any) => (
            <li key={c.con} className="min-w-0 truncate text-sm"><a href={"/mp/" + slug(c.con)} className="text-foreground underline-offset-2 hover:text-primary hover:underline">{c.con}</a> <span className="text-muted-foreground">{c.name}</span></li>
          ))}
        </ul>
        {list.length > 60 ? <button type="button" onClick={() => setOpen((o) => !o)} className="mt-4 text-sm font-medium text-primary underline underline-offset-2">{open ? "Show fewer" : `Show all ${list.length} constituencies`}</button> : null}
      </section>
    </div>
  );
}
