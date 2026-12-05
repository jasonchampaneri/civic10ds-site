import { useTextSetting, useNavigationSetting } from "@/lib/editable-settings";
import { NavigationAction } from "@/components/navigation-action";

const SECTIONS = [
  {
    t: "Who we are",
    b: [
      "Civic 10DS (civic10ds.co.uk) is an independent site that gives you official figures about the UK and its councils in plain English. For the purposes of UK data protection law, we are the controller of the personal information described below.",
      "We are registered with the Information Commissioner's Office (ICO) as a data controller. Registration number: ZC288480. You can check this on the ICO's public register at ico.org.uk.",
      "To contact us about anything in this policy:",
      "__CONTACT__",
      "You can also email info@civic10ds.co.uk or write to Civic10DS, 124 City Road, London, EC1V 2NX.",
    ],
  },
  {
    t: "What we collect",
    b: [
      [
        "Messages you send us. If you use the Get in Touch form we collect your name, email address and message, and the topic you chose. If you email us directly, for example to request data access, we keep your email address and message so that we can reply.",
        "Account details. If you sign up or log in, we collect the details needed to run your account, such as your name and email address.",
        "Technical information. Like most websites, our hosting provider receives your IP address, browser and device type and the pages requested. This is used to keep the site secure and working. With your consent, we also use Google Analytics to understand how many people visit and which pages are used. It collects usage data such as pages viewed, approximate location and device type.",
        "Newsletter. If you subscribe to our weekly email, we collect your email address, any topics you choose to tick, and the date you confirmed your subscription. MailerLite records whether you open and click our emails.",
        "Donations. If you donate, payment is taken by Stripe on its own page. We never see or store your card details.",
        "Find your MP. If you type a postcode, your browser sends it to postcodes.io (which uses Office for National Statistics data) to find your constituency and council, and then asks UK Parliament's public data services for your MP's details. Civic 10DS does not store or see the postcode you type, and it is not linked to you.",
        "The Civic 10DS app. The app has no account and collects no personal data. In My area you can type a postcode, or tap Use my location and allow it, to find your council and MP. The postcode, or your location rounded to about 100 metres, is sent once to postcodes.io for that lookup and is not stored by the app or by us. Your chosen council, constituency and chosen figures are kept on your phone only. The optional reminders are notifications set on your phone; they need no account and send nothing to us. To show your MP, the app asks the public data services of UK Parliament for their details, recent votes and official portrait. To show Bills in Parliament and Figures due out, the app asks UK Parliament's Bills service and GOV.UK's public release calendar for that public information. The figures themselves come from our data feed, which runs on Google Apps Script. Nothing about you is sent with these requests beyond what any website visit involves, such as your IP address.",
        "Anonymous totals in the app. If you tap a reaction such as \"Surprised\", share a figure, or answer the Daily Question, the app adds one to an anonymous running total so it can show how other people responded. Only the total is kept: which figure or answer, and how many. No name, account, device identifier or location is sent or stored with it, and it cannot be linked to you. Your own reactions, answers and streak are kept on your phone.",
      ],
      "We do not collect anything else about you, and every page of figures can be used without giving us any personal information.",
    ],
  },
  {
    t: "Why we use it",
    b: [
      [
        "To read and reply to your message, and to fix errors you report (legitimate interests, and steps you ask us to take).",
        "To run your account, if you have one (performing our agreement with you).",
        "To send you our weekly newsletter, only if you subscribe and confirm your email address (your consent). You can withdraw consent at any time using the unsubscribe link in every email.",
        "To keep the site secure and working properly (legitimate interests).",
        "To meet legal obligations where they apply.",
      ],
      "We do not use your information for advertising or profiling, and we do not sell, rent or trade it.",
    ],
  },
  {
    t: "Who else handles your information",
    b: [
      "We use a small number of service providers to run the site. They process information only to provide their service to us:",
      [
        "Softr hosts the website and runs sign-up and login.",
        "Google (Google Sheets) stores messages sent through the Get in Touch form.",
        "MailerLite sends our newsletter and stores the email addresses of subscribers.",
        "Google (Google Analytics) provides website usage statistics, only if you accept analytics cookies.",
        "Stripe processes donations, under its own privacy policy.",
        "postcodes.io looks up postcodes typed into Find your MP, and postcodes or locations used in the app's My area, under its own privacy policy. UK Parliament's public data services then provide the MP's details.",
        "Supabase stores the app's anonymous running totals on servers in London. Like most web services it briefly logs the IP address of each request for security. We do not use these logs.",
        "Google (Apps Script) serves the figures to the app.",
        "UK Parliament's Bills service and GOV.UK provide the bills and release dates shown in the app.",
      ],
      "Some of these providers are based outside the UK. Where that is the case, they rely on recognised safeguards for international transfers. We may also disclose information if the law requires us to.",
    ],
  },
  {
    t: "Cookies",
    b: [
      "Strictly necessary cookies keep the site working, such as keeping you logged in if you have an account. These do not need consent.",
      "Analytics cookies (Google Analytics) are used only if you accept them in the cookie banner. They help us see which pages are useful. We do not use advertising cookies and we do not share this data for advertising.",
      "You can change your choice at any time using the cookie settings link on this site, or by blocking or deleting cookies in your browser. Some features, such as logging in, may not work if you block all cookies. You can also opt out of Google Analytics at tools.google.com/dlpage/gaoptout.",
    ],
  },
  {
    t: "How long we keep it",
    b: [
      "We keep messages only for as long as needed to deal with them and to keep a record of corrections we have made. Account details are kept while your account is open. Newsletter subscribers are kept until you unsubscribe. You can ask us to delete either at any time, and we will do so unless the law requires us to keep it.",
    ],
  },
  {
    t: "Your rights",
    b: [
      "Under the UK GDPR you have the right to:",
      [
        "be told whether we hold your personal information, and to receive a copy;",
        "have inaccurate information corrected;",
        "have your information erased, in some circumstances;",
        "restrict or object to how we use it, in some circumstances.",
      ],
      "To use any of these rights, contact us as described in section 1. We aim to reply within one month.",
      "If you are unhappy with how we have handled your information you can complain to the Information Commissioner's Office at ico.org.uk or on 0303 123 1113.",
    ],
  },
  {
    t: "Changes to this policy",
    b: [
      "If we change how we use personal information we will update this page and the date at the top. Please check back from time to time.",
    ],
  },
];

const SUMMARY = [
  "Civic 10DS is a free, read-only site built from official public data. There are no adverts and we never sell your information.",
  "The only personal information we collect is what you choose to give us: a message through Get in Touch, your email address if you subscribe to the newsletter, or account details if you sign up.",
  "You can ask to see, correct or delete your information at any time.",
];

export default function Block() {
  const title = useTextSetting({ name: "page-title", label: "Title", initialValue: "Privacy Policy" });
  const subtitle = useTextSetting({ name: "page-subtitle", label: "Subtitle", initialValue: "What personal information Civic 10DS collects, why, and your rights over it." });
  const updated = useTextSetting({ name: "page-updated", label: "Last updated", initialValue: "Last updated 25 October 2026" });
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
