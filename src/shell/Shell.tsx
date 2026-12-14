import { useEffect, useRef, useState } from "react";
import { getTheme, setTheme, type ThemeChoice } from "@/lib/theme";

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


// The gold C monogram (9 Dec 2026). The C is the signal gold, the letters follow the theme.
export const Mark = ({ size = 34 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ flex: "none" }}>
    <path d="M75.279 28.788 A33 33 0 1 0 75.279 71.212" fill="none" stroke="var(--c-signal)" strokeWidth="5" strokeLinecap="round" />
    <path d="M31.038 47.747H28.150000000000002V45.866H29.309Q30.544 45.866 31.0475 45.353Q31.551000000000002 44.84 31.551000000000002 43.51H33.508V57.0H31.038ZM35.693 50.274Q35.693 48.108000000000004 36.376999999999995 46.512Q37.061 44.916 38.334 44.061Q39.607 43.206 41.317 43.206Q43.027 43.206 44.2905 44.061Q45.554 44.916 46.238 46.512Q46.922 48.108000000000004 46.922 50.274Q46.922 52.421 46.238 54.0075Q45.554 55.594 44.2905 56.449Q43.027 57.304 41.317 57.304Q39.607 57.304 38.334 56.449Q37.061 55.594 36.376999999999995 54.0075Q35.693 52.421 35.693 50.274ZM44.376 50.274Q44.376 47.88 43.5875 46.6165Q42.799 45.353 41.317 45.353Q39.835 45.353 39.046499999999995 46.6165Q38.257999999999996 47.88 38.257999999999996 50.274Q38.257999999999996 52.668 39.046499999999995 53.912499999999994Q39.835 55.157 41.317 55.157Q42.799 55.157 43.5875 53.912499999999994Q44.376 52.668 44.376 50.274ZM48.613 43.51H53.096999999999994Q56.327 43.51 58.0655 45.2675Q59.803999999999995 47.025 59.803999999999995 50.274Q59.803999999999995 53.504 58.093999999999994 55.251999999999995Q56.384 57.0 53.211 57.0H48.613ZM57.257999999999996 50.274Q57.257999999999996 47.937 56.232 46.797Q55.205999999999996 45.657 53.096999999999994 45.657H51.083V54.853H53.096999999999994Q55.205999999999996 54.853 56.232 53.7225Q57.257999999999996 52.592 57.257999999999996 50.274ZM60.88699999999999 52.611 63.394999999999996 52.459Q63.584999999999994 53.789 64.37349999999999 54.4825Q65.16199999999999 55.176 66.54899999999999 55.176Q67.746 55.176 68.4015 54.7295Q69.05699999999999 54.283 69.05699999999999 53.428Q69.05699999999999 52.858000000000004 68.8005 52.478Q68.544 52.098 67.8315 51.7655Q67.119 51.433 65.77 51.11Q64.06 50.711 63.0625 50.2265Q62.065 49.742 61.6185 49.019999999999996Q61.172 48.298 61.172 47.196Q61.172 46.018 61.760999999999996 45.1155Q62.349999999999994 44.213 63.442499999999995 43.709500000000006Q64.535 43.206 66.036 43.206Q68.37299999999999 43.206 69.73149999999998 44.4315Q71.08999999999999 45.657 71.318 47.69L68.829 47.804Q68.696 46.664 67.96449999999999 45.999Q67.23299999999999 45.334 65.99799999999999 45.334Q64.934 45.334 64.30699999999999 45.8185Q63.67999999999999 46.303 63.67999999999999 47.101Q63.67999999999999 47.671 63.94599999999999 48.013000000000005Q64.21199999999999 48.355000000000004 64.8485 48.621Q65.485 48.887 66.72 49.172Q69.36099999999999 49.742 70.463 50.730000000000004Q71.565 51.718 71.565 53.295Q71.565 54.511 70.93799999999999 55.423Q70.31099999999999 56.335 69.17099999999999 56.819500000000005Q68.03099999999999 57.304 66.511 57.304Q64.02199999999999 57.304 62.53999999999999 56.031000000000006Q61.05799999999999 54.758 60.88699999999999 52.611Z" fill="var(--c-ink)" />
  </svg>
);
const Lockup = ({ size = 34 }: { size?: number }) => (
  <a href="/" aria-label="Civic 10DS home" className="flex shrink-0 items-center gap-2.5 text-[var(--c-ink)] no-underline">
    <Mark size={size} />
    <span className="flex flex-col gap-px">
      <span className="text-[18px] font-semibold leading-none tracking-[-0.02em]">Civic 10DS</span>
      <span className="text-[8.5px] font-medium tracking-[0.24em] text-[var(--c-signal)]">10 DOWNING STREET</span>
    </span>
  </a>
);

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
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1 px-2.5 py-2 text-sm font-medium text-[var(--c-ink-2)] hover:text-[var(--c-ink)]">
        {item.label}<Chevron open={open} />
      </button>
      {open ? (
        <div className="absolute left-0 top-full z-50 min-w-[220px] rounded-xl border border-[var(--c-line)] bg-[var(--c-card)] p-1.5 shadow-lg">
          {item.children!.map((c) => <a key={c.href} href={c.href} className="block rounded-md px-3 py-2 text-sm text-[var(--c-ink)] no-underline hover:bg-[var(--c-raised)]">{c.label}</a>)}
        </div>
      ) : null}
    </div>
  );
}

// Sign In / Account in the header (14 Dec 2026). Reads only whether a session is saved, so the sign-in code is not
// loaded on every page.
function AccountLink({ className }: { className: string }) {
  const [signed, setSigned] = useState(false);
  useEffect(() => { try { setSigned(!!localStorage.getItem("c10-auth")); } catch {} }, []);
  return <a href="/account" className={className}>{signed ? "Account" : "Sign In"}</a>;
}

export function Header() {
  const [mobile, setMobile] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--c-line)] bg-[var(--c-bg)]/95 backdrop-blur">
      <Stripe />
      <div className="container">
        <div className="content flex h-16 items-center justify-between gap-4">
          <Lockup />
          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {MENU.map((m) => (m.children ? <Dropdown key={m.label} item={m} /> : <a key={m.label} href={m.href} className="px-2.5 py-2 text-sm font-medium text-[var(--c-ink-2)] no-underline hover:text-[var(--c-ink)]">{m.label}</a>))}
          </nav>
          <AccountLink className="hidden px-2.5 py-2 text-sm font-medium text-[var(--c-ink-2)] no-underline hover:text-[var(--c-ink)] lg:inline-flex" />
          <a href="https://apps.apple.com/gb/app/civic-10ds/id6826836419" className="hidden h-10 items-center rounded-full bg-[var(--c-ink)] px-4 text-sm font-medium text-[var(--c-bg)] no-underline lg:inline-flex">Get the App</a>
          <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--c-line)] lg:hidden" aria-label="Menu" aria-expanded={mobile} onClick={() => setMobile((o) => !o)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">{mobile ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
          </button>
        </div>
      </div>
      {mobile ? (
        <nav aria-label="Main" className="border-t border-[var(--c-line)] bg-[var(--c-bg)] px-4 pb-4 lg:hidden">
          {MENU.map((m) => (
            <div key={m.label} className="border-b border-[var(--c-line)] py-2">
              {m.children ? (
                <>
                  <div className="py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--c-muted)]">{m.label}</div>
                  {m.children.map((c) => <a key={c.href} href={c.href} className="block py-2 text-[15px] font-medium text-[var(--c-ink)] no-underline">{c.label}</a>)}
                </>
              ) : <a href={m.href} className="block py-2 text-[15px] font-medium text-[var(--c-ink)] no-underline">{m.label}</a>}
            </div>
          ))}
          <div className="py-2"><AccountLink className="block py-2 text-[15px] font-medium text-[var(--c-ink)] no-underline" /></div>
        </nav>
      ) : null}
    </header>
  );
}

// The polling stripe: party colours in the latest average, the one place every party appears together.
const POLL: [string, number][] = [["#E4003B", 28.9], ["#0087DC", 22], ["#12B6CF", 21], ["#FAA61A", 9.9], ["#02A95B", 9.1], ["#FDF38E", 2.6], ["#8B949E", 6.6]];
const Stripe = () => (
  <div aria-hidden="true" className="flex h-[3px] w-full">{POLL.map(([c, v]) => <div key={c} style={{ flex: v, background: c }} />)}</div>
);

function Appearance() {
  const [t, setT] = useState<ThemeChoice>("auto");
  useEffect(() => setT(getTheme()), []);
  const opts: [ThemeChoice, string][] = [["auto", "Automatic"], ["dark", "Dark"], ["light", "Light"]];
  return (
    <div role="radiogroup" aria-label="Appearance" className="inline-flex gap-1 rounded-[10px] bg-[var(--c-raised)] p-[3px]">
      {opts.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={t === v} onClick={() => { setTheme(v); setT(v); }}
          className={"rounded-[8px] px-3 py-1.5 text-[13px] font-medium " + (t === v ? "bg-[var(--c-ink)] text-[var(--c-bg)]" : "text-[var(--c-ink-2)]")}>{l}</button>
      ))}
    </div>
  );
}

const Social = () => (
  <div className="flex items-center gap-3 text-[var(--c-ink)]">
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
      <nav aria-label="Breadcrumb" className="content pt-4 text-[13px] text-[var(--c-muted)]">
        <ol className="flex flex-wrap items-center gap-1.5">
          {m.crumbs.map((c, i) => (
            <li key={i} className="flex items-center gap-1.5">
              {i > 0 ? <span aria-hidden="true">›</span> : null}
              {c.href ? <a href={c.href} className="font-medium text-[var(--c-ink)] no-underline hover:underline">{c.label}</a> : <span aria-current="page" className="font-medium text-[var(--c-ink)]">{c.label}</span>}
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--c-line)]">
      <div className="container">
        <div className="content flex flex-col gap-10 py-12 md:flex-row md:justify-between">
          <div className="flex max-w-[360px] flex-col gap-4">
            <Lockup size={40} />
            <p className="text-sm leading-relaxed text-[var(--c-ink-2)]">Official figures on the UK and your council, in plain English, with no political spin. Every number links to its source.</p>
            <span className="text-xs text-[var(--c-muted)]">Independent · Non-Partisan · Free · Not a government site</span>
            <Social />
          </div>
          <div className="flex max-w-[560px] flex-col gap-6 md:items-end">
            <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-3 md:justify-end">
              {FOOTER.map(([l, h]) => <a key={l} href={h} className="text-sm text-[var(--c-ink-2)] no-underline hover:text-[var(--c-ink)]">{l}</a>)}
            </nav>
            <div className="flex flex-wrap items-center gap-3 md:justify-end"><span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--c-muted)]">Appearance</span><Appearance /></div>
          </div>
        </div>
        <p className="content border-t border-[var(--c-line)] py-6 text-xs leading-relaxed text-[var(--c-muted)]">© 2026 Civic 10DS · Registered with the ICO: ZC288480 · 124 City Road, London EC1V 2NX · Contains public sector information licensed under the Open Government Licence v3.0.</p>
      </div>
    </footer>
  );
}
