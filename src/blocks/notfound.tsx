import { Button } from "@/components/ui/button";
const LINKS: [string, string][] = [["Economy", "/tax-fiscal-spending-key-economic-indicators-page"], ["Tax and Spending", "/spending-page"], ["NHS and Social Care", "/nhs-adult-social-care"], ["Small Boats", "/small-boat-channel-crossings"], ["Your MP and Council", "/your-mp"], ["Glossary", "/glossary"]];
export default function Block() {
  return (
    <div className="container py-16 md:py-24">
      <div className="content max-w-2xl space-y-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Page not found</p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">We Can't Find That Page</h1>
        <p className="text-muted-foreground">It may have moved when the site was tidied up. Try one of these, or go back to the home page.</p>
        <div className="flex flex-wrap gap-2">
          {LINKS.map(([l, h]) => <a key={h} href={h} className="rounded-full border bg-card px-3 py-1.5 text-sm font-medium text-foreground no-underline hover:border-primary">{l}</a>)}
        </div>
        <Button asChild><a href="/">Go to the home page</a></Button>
      </div>
    </div>
  );
}
