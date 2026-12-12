import { useTextSetting, useNavigationSetting } from "@/lib/editable-settings";
import { NavigationAction } from "@/components/navigation-action";
import { Button } from "@/components/ui/button";
import { Check, X, ShieldCheck, Power } from "lucide-react";

const DOES = [
  "It helped write the code that collects figures from official sources, and the pages and app that display them.",
  "It helps run the monthly accuracy audits, comparing what the site shows with what each source published.",
  "It helps draft wording, such as explanations of what a figure means, which is then checked before it goes live.",
];

const DOESNT = [
  "It doesn't create, estimate or change any figure. Every number comes straight from its official source.",
  "It doesn't decide what is published. Jason approves every new page, every correction and every change to how a figure is shown.",
  "It doesn't give opinions on parties, policies or whether a figure is good or bad.",
];

const CHECKS = [
  { t: "The Source Itself", d: "Audited figures are compared with the producer's own published page or data file." },
  { t: "Plain-Code Checks", d: "Every morning, a script with no AI in it fetches the headline figures (inflation, growth, unemployment, debt, the interest rate and gilt yields) straight from the ONS and the Bank of England and compares them with what the site shows. Any difference is emailed to Jason. Other scripts flag anything that should have updated but hasn't, and small boat figures are compared with the Home Office page every hour during the day." },
  { t: "A Person", d: "Jason reviews every audit and approves every correction. Errors are listed on the Corrections page." },
];

export default function Block() {
  const title = useTextSetting({ name: "page-title", label: "Title", initialValue: "How AI Is Used at Civic 10DS" });
  const subtitle = useTextSetting({
    name: "page-subtitle",
    label: "Subtitle",
    initialValue: "Civic 10DS is run by one person with help from an AI assistant, Claude, made by Anthropic. This page explains what the AI does, what it doesn't do and how its work is checked.",
  });
  const updated = useTextSetting({ name: "page-updated", label: "Last updated", initialValue: "Last updated 19 November 2026" });
  const contact = useNavigationSetting({
    name: "contact-link",
    label: "Contact button link",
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
          <div className="min-w-0 rounded-xl bg-[var(--c-ink)] p-5 text-white shadow-sm md:p-6">
            <p className="text-lg font-semibold">What the AI Does</p>
            <ul className="mt-3 space-y-3">
              {DOES.map((t) => (
                <li key={t} className="flex gap-2 text-sm leading-relaxed text-white/90">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--c-comp)]" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 rounded-xl border bg-card p-5 shadow-sm md:p-6" style={{ borderTop: "4px solid var(--c-ink)" }}>
            <p className="text-lg font-semibold text-foreground">What the AI Doesn't Do</p>
            <ul className="mt-3 space-y-3">
              {DOESNT.map((t) => (
                <li key={t} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="space-y-4">
          <div className="max-w-3xl">
            <h2 className="flex items-center gap-2 text-xl font-semibold text-foreground">
              <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
              How Its Work Is Checked
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              AI can make mistakes, and it shouldn't be the only one checking its own work. So the checks rely on things the AI didn't produce.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {CHECKS.map((c) => (
              <div key={c.t} className="min-w-0 rounded-xl border bg-card p-5 shadow-sm" style={{ borderTop: "4px solid var(--c-ink)" }}>
                <p className="font-semibold text-foreground">{c.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{c.d}</p>
              </div>
            ))}
          </div>
          <p className="text-sm">
            <a href="/corrections" className="font-medium text-foreground underline underline-offset-2">See the Corrections page</a>
          </p>
        </section>

        <section className="rounded-xl border bg-card p-5 shadow-sm md:p-6">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-foreground">
            <Power className="h-5 w-5 shrink-0 text-primary" />
            If the AI Service Stops Working
          </h2>
          <div className="mt-2 max-w-3xl space-y-2 text-sm leading-relaxed text-muted-foreground">
            <p>
              The figures are collected by ordinary scripts that run on a fixed timetable, with no AI involved. If the AI service went down or closed, the website and app would keep updating as normal. Only new features and the AI-assisted part of the audits would pause, and the audits would be done by hand. The app also keeps the last figures it downloaded, so it works offline.
            </p>
            <p>The code is ordinary and readable, so any developer could maintain it.</p>
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-6 shadow-sm md:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-1">
              <h3 className="text-xl font-semibold text-foreground">Questions</h3>
              <p className="text-sm text-muted-foreground">
                If you have a question about how AI is used here, or think something is wrong, get in touch.
              </p>
            </div>
            <Button asChild>
              <NavigationAction navigation={contact}>Get in Touch</NavigationAction>
            </Button>
          </div>
        </section>

        <p className="max-w-3xl text-sm text-muted-foreground">
          Part of how Civic 10DS applies the Code of Practice for Statistics voluntarily. This is not an assessment or endorsement by the Office for Statistics Regulation.{" "}
          <a href="/about-civic10ds#code-of-practice" className="font-medium text-foreground underline underline-offset-2">Our standards</a>
        </p>
      </div>
    </div>
  );
}
