import { useEffect, useRef, useState } from "react";

// The header menu and footer, rebuilt from the live Softr site (5 Dec 2026).
type Item = { label: string; href?: string; children?: { label: string; href: string }[] };
const MENU: Item[] = [
  { label: "Economy", children: [{ label: "Economy", href: "/tax-fiscal-spending-key-economic-indicators-page" }, { label: "UK vs the World", href: "/uk-vs-the-world" }] },
  { label: "Tax and Spending", href: "/spending-page" },
  { label: "Public Services", children: [{ label: "NHS and Social Care", href: "/nhs-adult-social-care" }, { label: "Schools and Transport", href: "/education-schools-page" }, { label: "Crime and Justice", href: "/justice-policing" }] },
  { label: "Immigration", children: [{ label: "Immigration", href: "/immigration" }, { label: "Small Boats", href: "/small-boat-channel-crossings" }] },
  { label: "Politics", children: [{ label: "Parliament", href: "/parliament-polling-legislation-tracker-page" }, { label: "Your MP and Council", href: "/your-mp" }] },
  { label: "Daily Question", href: "/daily-number" },
];
const FOOTER: [string, string][] = [
  ["Get the iPhone App", "https://apps.apple.com/gb/app/civic-10ds/id6826836419"],
  ["About Civic 10DS", "/about-civic10ds"], ["Get in Touch", "/get-in-touch"], ["Privacy Policy", "/privacy-policy"],
  ["Terms and Conditions", "/terms-and-conditions"], ["For Journalists", "/for-journalists"], ["Open Data", "/data"],
  ["How AI Is Used", "/how-ai-is-used"], ["Corrections", "/corrections"], ["Accessibility", "/accessibility"], ["Glossary", "/glossary"],
];

const Chevron = ({ open }: { open?: boolean }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }}><path d="M6 9l6 6 6-6" /></svg>
);

function Dropdown({ item }: { item: Item }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", close); return () => document.removeEventListener("click", close);
  }, []);
  return (
    <div ref={ref} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1 px-2.5 py-2 text-sm font-medium text-[#1F2421] hover:text-[#0B5D3B]">
        {item.label}<Chevron open={open} />
      </button>
      {open ? (
        <div className="absolute left-0 top-full z-50 min-w-[220px] rounded-lg border bg-white p-1.5 shadow-lg">
          {item.children!.map((c) => <a key={c.href} href={c.href} className="block rounded-md px-3 py-2 text-sm text-[#1F2421] no-underline hover:bg-[#F1F0EC]">{c.label}</a>)}
        </div>
      ) : null}
    </div>
  );
}

export function Header() {
  const [mobile, setMobile] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-white">
      <div className="container">
        <div className="content flex h-14 items-center justify-between gap-4">
          <a href="/" aria-label="Civic 10DS home" className="flex shrink-0 items-center"><img src="/logo.svg" alt="Civic 10DS" width={111} height={28} style={{ height: 28, width: "auto" }} /></a>
          <nav aria-label="Main" className="hidden items-center lg:flex">
            {MENU.map((m) => (m.children ? <Dropdown key={m.label} item={m} /> : <a key={m.label} href={m.href} className="px-2.5 py-2 text-sm font-medium text-[#1F2421] no-underline hover:text-[#0B5D3B]">{m.label}</a>))}
          </nav>
          <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-md lg:hidden" aria-label="Menu" aria-expanded={mobile} onClick={() => setMobile((o) => !o)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">{mobile ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
          </button>
        </div>
      </div>
      {mobile ? (
        <nav aria-label="Main" className="border-t border-black/5 bg-white px-4 pb-4 lg:hidden">
          {MENU.map((m) => (
            <div key={m.label} className="border-b border-black/5 py-2">
              {m.children ? (
                <>
                  <div className="py-1 text-xs font-semibold uppercase tracking-wider text-[#3E7D5C]">{m.label}</div>
                  {m.children.map((c) => <a key={c.href} href={c.href} className="block py-2 text-[15px] font-medium text-[#1F2421] no-underline">{c.label}</a>)}
                </>
              ) : <a href={m.href} className="block py-2 text-[15px] font-medium text-[#1F2421] no-underline">{m.label}</a>}
            </div>
          ))}
        </nav>
      ) : null}
    </header>
  );
}

const Social = () => (
  <div className="flex items-center gap-3 text-[#1F2421]">
    <a href="https://x.com/Civic10DS" aria-label="Civic 10DS on X" target="_blank" rel="noopener noreferrer"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" /></svg></a>
    <a href="https://www.linkedin.com/company/civic10ds" aria-label="Civic 10DS on LinkedIn" target="_blank" rel="noopener noreferrer"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 110-4.13 2.06 2.06 0 010 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" /></svg></a>
    <a href="https://www.instagram.com/civic10ds" aria-label="Civic 10DS on Instagram" target="_blank" rel="noopener noreferrer"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg></a>
  </div>
);

/** Breadcrumb and one-line intro for pages served under their own address (council, MP and glossary pages). */
export function Crumbs() {
  const m = (window as any).__c10meta as { crumbs: { label: string; href?: string }[]; intro: string } | undefined;
  const [path] = useState(() => window.location.pathname);
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    // picking another council or MP changes the address without reloading; the breadcrumb no longer applies then
    const t = setInterval(() => { if (window.location.pathname !== path) setMoved(true); }, 500);
    return () => clearInterval(t);
  }, [path]);
  if (!m || moved) return null;
  return (
    <div className="container">
      <nav aria-label="Breadcrumb" className="content pt-4 text-[13px] text-[#4B4F4D]">
        <ol className="flex flex-wrap items-center gap-1.5">
          {m.crumbs.map((c, i) => (
            <li key={i} className="flex items-center gap-1.5">
              {i > 0 ? <span aria-hidden="true">›</span> : null}
              {c.href ? <a href={c.href} className="font-medium text-[#0B5D3B] no-underline hover:underline">{c.label}</a> : <span aria-current="page" className="font-medium text-[#1F2421]">{c.label}</span>}
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="mt-10 border-t border-black/5">
      <div className="container">
        <div className="content flex flex-col gap-8 py-10 md:flex-row md:justify-between">
          <div className="flex flex-col justify-between gap-6">
            <a href="/" aria-label="Civic 10DS home"><img src="/logo.svg" alt="Civic 10DS" style={{ height: 28, width: "auto" }} /></a>
            <Social />
          </div>
          <div className="flex max-w-[560px] flex-col gap-4 md:items-end">
            <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-3 md:justify-end">
              {FOOTER.map(([l, h]) => <a key={l} href={h} className="text-sm font-medium text-[#1F2421] no-underline hover:text-[#0B5D3B]">{l}</a>)}
            </nav>
            <p className="text-xs leading-relaxed text-[#4B4F4D]">The figures, without the spin. © 2026 Civic 10DS. Independent and not a government site. Registered with the ICO: ZC288480. Contains public sector information licensed under the Open Government Licence v3.0.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
