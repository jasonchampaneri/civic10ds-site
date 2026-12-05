import { useTextSetting, useNavigationSetting } from "@/lib/editable-settings";
import { NavigationAction } from "@/components/navigation-action";
import { Button } from "@/components/ui/button";

const CAN = [
  "Zoom the page up to 200% without text being cut off",
  "Use the site with a keyboard, without a mouse",
  "Use a screen reader on the main pages and figures",
  "Read every page on a phone as well as a computer",
  "Turn on your browser's dark mode or high contrast settings",
];

const DONE = [
  { d: "10 November 2026", t: "Automated check of 10 pages against WCAG 2.2 AA. Text contrast, logo labels and table markup needed work." },
  { d: "19 November 2026", t: "Automated check of 15 pages. Fixed: logo labels on every page, labels on the NHS page dropdowns, table rows on the small boats page, and tap target size on source links. Earlier contrast problems were already fixed." },
  { d: "30 November 2026", t: "Keyboard-only test of 11 pages, including the homepage, small boats, Parliament, councils, find your MP, the glossary and donate. Every link, button, menu and search box could be reached and used without a mouse, with no point where the keyboard got stuck. Fixed: the yearly rows on the small boats page now open with the keyboard and tell screen readers whether they are open." },
];

const LIMITS = [
  { t: "Charts", d: "Charts are drawn on screen. Each chart has its key figures written out in the text or table next to it, but some charts do not yet have a full text description." },
  { t: "Long tables", d: "Some tables, such as the MP interests and council tables, are long. They can be searched and sorted, but may be slow to read with a screen reader." },
  { t: "Things made by other companies", d: "The cookie banner (Iubenda) and the donation pages (Stripe) are run by other companies, and their accessibility is outside Civic 10DS's control." },
  { t: "Keyboard details", d: "The logo link at the top of each page does not show a clear outline when it is reached with the keyboard. Share menus close when you move away or click elsewhere, but not with the Escape key. Many buttons are simply called Share this, so a screen reader does not say which figure each one shares." },
  { t: "Testing by hand", d: "Keyboard use has been tested by hand. Testing with a screen reader is planned, and this page will be updated with the results." },
];

export default function Block() {
  const title = useTextSetting({ name: "page-title", label: "Title", initialValue: "Accessibility Statement" });
  const subtitle = useTextSetting({
    name: "page-subtitle",
    label: "Subtitle",
    initialValue: "Civic 10DS should be usable by everyone. This page explains how accessible the website is, what has been checked, what is not yet right, and how to tell me about a problem.",
  });
  const updated = useTextSetting({ name: "page-updated", label: "Last updated", initialValue: "Last reviewed 19 November 2026" });
  const contact = useNavigationSetting({
    name: "contact-link",
    label: "Report button link",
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

        <section className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0 rounded-xl border bg-card p-5 shadow-sm md:p-6" style={{ borderTop: "4px solid #0B5D3B" }}>
            <h2 className="text-lg font-semibold text-foreground">What You Should Be Able to Do</h2>
            <ul className="mt-3 space-y-2">
              {CAN.map((c) => (
                <li key={c} className="flex gap-2 text-sm text-muted-foreground">
                  <span className="mt-[7px] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 rounded-xl border bg-card p-5 shadow-sm md:p-6" style={{ borderTop: "4px solid #0B5D3B" }}>
            <h2 className="text-lg font-semibold text-foreground">The Standard</h2>
            <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground">
              <p>
                Civic 10DS aims to meet the{" "}
                <a href="https://www.w3.org/TR/WCAG22/" target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">Web Content Accessibility Guidelines (WCAG) 2.2</a>{" "}
                at level AA, the standard UK public sector websites must meet.
              </p>
              <p>Civic 10DS is not a public sector body, so that law does not apply to it, but it follows the same standard voluntarily.</p>
              <p className="font-medium text-foreground">Status: partly meets WCAG 2.2 AA, for the reasons listed below.</p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">What Has Been Checked</h2>
          <ul className="space-y-3">
            {DONE.map((x) => (
              <li key={x.d} className="rounded-xl border bg-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{x.d}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{x.t}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">What Is Not Yet Right</h2>
          <div className="space-y-4 rounded-xl border bg-card p-5 md:p-6">
            {LIMITS.map((l) => (
              <div key={l.t}>
                <p className="text-sm font-semibold text-foreground">{l.t}</p>
                <p className="mt-0.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{l.d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-6 shadow-sm md:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-1">
              <h2 className="text-xl font-semibold text-foreground">Found a Problem?</h2>
              <p className="text-sm text-muted-foreground">
                If something is hard to use, or you need a figure in a different format, get in touch and say which page. You should get a reply within 5 working days.
              </p>
            </div>
            <Button asChild>
              <NavigationAction navigation={contact}>Report a Problem</NavigationAction>
            </Button>
          </div>
        </section>

        <p className="max-w-3xl text-sm text-muted-foreground">
          This statement is reviewed at least every six months, alongside the{" "}
          <a href="/about-civic10ds#code-of-practice" className="font-medium text-foreground underline underline-offset-2">Code of Practice statement</a>.
        </p>
      </div>
    </div>
  );
}
