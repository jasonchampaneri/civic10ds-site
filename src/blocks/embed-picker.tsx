import { useMemo, useState } from "react";
import { datasource, useRecords, q } from "@/lib/datasource";
import { Button } from "@/components/ui/button";
import { Check, Copy } from "lucide-react";

// For Journalists: pick a live figure and copy the code to put it on your own site
const ds = datasource.define({ headlines: "headlines" });
const sel = q.select({ id: "Metric ID", label: "Label", order: "Order" });

export default function Block() {
  const { data } = useRecords({ from: ds.headlines, select: sel, count: 100 });
  const figures = useMemo(() => {
    const list = (data ? data.pages.flatMap((p: any) => p.items).map((i: any) => i.fields) : []).filter((f: any) => f.id && f.id !== "small_boats_ytd");
    return [{ id: "small_boats_ytd", label: "Small Boat Arrivals This Year" }, ...list.sort((a: any, b: any) => (a.order || 0) - (b.order || 0))];
  }, [data]);
  const [id, setId] = useState("cpi");
  const [dark, setDark] = useState(false);
  const [copied, setCopied] = useState(false);
  const src = `https://www.civic10ds.co.uk/embed?id=${id}${dark ? "&theme=dark" : ""}`;
  const label = figures.find((f: any) => f.id === id)?.label || "Live figure";
  const code = `<iframe src="${src}" title="${label.replace(/"/g, "&quot;")} (Civic 10DS)" width="320" height="170" style="border:0;border-radius:12px;max-width:100%" loading="lazy"></iframe>`;
  return (
    <div className="container py-8">
      <section className="content rounded-2xl border bg-card p-6 shadow-sm md:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Free to use</p>
        <h2 className="mt-1 text-xl font-semibold text-foreground md:text-2xl">Put a Live Figure on Your Site</h2>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Pick a figure and copy the code into your article or page. It updates itself when the official source publishes, shows its source and period, and links back here. No sign-up needed. You can also <a href="/data" className="font-medium text-foreground underline underline-offset-2">download the data behind every page</a>.</p>
        <div className="mt-5 grid gap-6 md:grid-cols-[1fr_auto]">
          <div className="space-y-3">
            <label className="block text-sm font-medium text-foreground">
              Figure
              <select value={id} onChange={(e) => setId(e.target.value)} className="mt-1 block w-full rounded-lg border bg-background px-3 py-2 text-sm">
                {figures.map((f: any) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground"><input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} /> Dark version</label>
            <textarea readOnly value={code} rows={4} aria-label="Embed code" className="block w-full rounded-lg border bg-muted/40 p-3 font-mono text-xs text-foreground" onFocus={(e) => e.currentTarget.select()} />
            <Button type="button" onClick={() => { navigator.clipboard?.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); }}>
              {copied ? <><Check className="mr-1 h-4 w-4" />Copied</> : <><Copy className="mr-1 h-4 w-4" />Copy embed code</>}
            </Button>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Preview</p>
            <iframe key={src} src={src.replace("https://www.civic10ds.co.uk", "")} title="Preview of the embedded figure" width={320} height={170} style={{ border: 0, borderRadius: 12, maxWidth: "100%" }} />
          </div>
        </div>
      </section>
    </div>
  );
}
