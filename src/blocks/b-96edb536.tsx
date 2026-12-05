import { useTextSetting, useNavigationSetting } from "@/lib/editable-settings";
import { NavigationAction } from "@/components/navigation-action";

const SECTIONS = [
  {
    t: "About these terms",
    b: [
      "These terms apply to your use of civic10ds.co.uk and the Civic 10DS app (together, the site). By using the site you agree to them. If you do not agree, please do not use it. Our Privacy Policy explains how we handle personal information.",
    ],
  },
  {
    t: "Information only, not advice",
    b: [
      "The site presents public data about the UK for general information. Nothing on it is financial, legal, tax, investment or other professional advice, and you should not rely on it as such. Any forecast, estimate or projection comes from the official body named alongside it and is not a promise of what will happen.",
    ],
  },
  {
    t: "Data and accuracy",
    b: [
      [
        "Our figures are taken from official publications such as GOV.UK, the Office for National Statistics, the Bank of England, HMRC and other public bodies. Where possible they are updated automatically.",
        "Official data is revised, delayed or reclassified from time to time, so a figure here may be out of date or differ from the latest release.",
        "We check the site for accuracy regularly and log our audits on the homepage, but we cannot promise that it is complete or error-free.",
      ],
      "If you think something is wrong, please tell us:",
      "__CONTACT__",
    ],
  },
  {
    t: "Using the site",
    b: [
      "You may use the site for personal, educational, journalistic and other lawful purposes, and you are welcome to quote figures with a link back to Civic 10DS. You must not:",
      [
        "use the site unlawfully, or in a way that harms, overloads or disrupts it;",
        "try to gain unauthorised access to the site, its data or other users' accounts;",
        "use automated tools in a way that puts unreasonable load on the site;",
        "pretend to be Civic 10DS or suggest we endorse you without our agreement.",
      ],
    ],
  },
  {
    t: "Accounts",
    b: [
      "You can use the dashboards without an account. If you create one, keep your login details safe and tell us if you think someone else has used them. We may suspend or close an account that is used in breach of these terms.",
    ],
  },
  {
    t: "Donations",
    b: [
      "Donations are voluntary and help cover the costs of running the site. They are made through Stripe, which handles your payment. A donation does not buy any product, service or special access. If something goes wrong with a donation, contact us as described in section 3. If you change your mind, tell us within 14 days and we will refund it in full. You can cancel a monthly donation at any time, and no further payments will be taken.",
    ],
  },
  {
    t: "Content and licences",
    b: [
      "Much of the data shown is published by government bodies under the Open Government Licence v3.0 or similar licences, and keeps its original licence and copyright. We credit the source on each page.",
      "The design, layout, wording and code of Civic 10DS belong to us. Please do not copy them without asking.",
    ],
  },
  {
    t: "Our responsibility",
    b: [
      "We provide the site \"as is\". We will not be liable for loss or damage arising from your use of it or from relying on its content, including any errors or gaps in the data, to the extent the law allows. Nothing in these terms limits liability for death or personal injury caused by negligence, for fraud, or for anything else that cannot legally be limited. The site may be unavailable at times, and we may change or remove content without notice.",
    ],
  },
  {
    t: "Links to other sites",
    b: [
      "The site links to official sources and other websites. We do not control them and are not responsible for their content.",
    ],
  },
  {
    t: "Changes and governing law",
    b: [
      "We may update these terms and will change the date at the top when we do. Continuing to use the site means you accept the updated terms.",
      "These terms are governed by the law of England and Wales, and the courts of England and Wales have jurisdiction over any dispute, although this does not affect any rights you have as a consumer to bring a claim where you live.",
    ],
  },
];

const SUMMARY = [
  "Civic 10DS is free to read and is provided for information only. It is not professional advice.",
  "We take care to get the figures right, but they come from official sources and can change. Check the original source before relying on anything important.",
  "Please use the site lawfully and fairly. If you spot a mistake, tell us.",
];

export default function Block() {
  const title = useTextSetting({ name: "page-title", label: "Title", initialValue: "Terms and Conditions" });
  const subtitle = useTextSetting({ name: "page-subtitle", label: "Subtitle", initialValue: "The rules for using Civic 10DS, in plain English." });
  const updated = useTextSetting({ name: "page-updated", label: "Last updated", initialValue: "Last updated 10 November 2026" });
  const contact = useNavigationSetting({
    name: "contact-link",
    label: "Contact link",
    initialValue: { action: "OPEN_PAGE", destination: "/get-in-touch", openIn: "SELF" },
  });

  const renderBlock = (b, i) => {
    if (Array.isArray(b)) {
      return (
        <ul key={i} className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
          {b.map((x, j) => <li key={j}>{x}</li>)}
        </ul>
      );
    }
    if (b === "__CONTACT__") {
      return (
        <p key={i} className="text-sm leading-relaxed text-muted-foreground">
          Use the{" "}
          <NavigationAction navigation={contact} className="font-medium text-foreground underline underline-offset-4">
            Get in Touch page
          </NavigationAction>{" "}
          and choose the topic that fits.
        </p>
      );
    }
    return <p key={i} className="text-sm leading-relaxed text-muted-foreground">{b}</p>;
  };

  return (
    <div className="container py-8 md:py-10">
      <div className="content space-y-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          <p className="text-muted-foreground">{subtitle}</p>
          <p className="pt-1 text-xs text-muted-foreground">{updated}</p>
        </div>

        <div className="rounded-xl border bg-card p-5 md:p-6">
          <p className="mb-3 text-sm font-semibold">The short version</p>
          <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            {SUMMARY.map((s, i) => (
              <li key={i} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /><span>{s}</span></li>
            ))}
          </ul>
        </div>

        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          <nav className="hidden lg:block">
            <div className="sticky top-24 space-y-1">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contents</p>
              {SECTIONS.map((s, i) => (
                <a key={i} href={"#s" + (i + 1)} className="block rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
                  {i + 1}. {s.t}
                </a>
              ))}
            </div>
          </nav>
          <div className="space-y-8">
            {SECTIONS.map((s, i) => (
              <section key={i} id={"s" + (i + 1)} className="scroll-mt-24 space-y-3 border-b pb-8 last:border-b-0">
                <h3 className="text-lg font-semibold tracking-tight">{i + 1}. {s.t}</h3>
                {s.b.map(renderBlock)}
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
