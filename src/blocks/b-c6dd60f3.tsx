import { useRef, useState } from "react";

const ACTION = "https://assets.mailerlite.com/jsonp/2739248/forms/202235841859290675/subscribe";

// To add a topic later: create the group in MailerLite, then add a line here with its group ID.
const TOPICS = [
  { id: "202235725602620663", label: "Small boats" },
  { id: "202235734956967803", label: "Economy & Budget" },
  { id: "202235757442631333", label: "NHS" },
  { id: "202235767333848656", label: "Tax & Spending" },
];

export default function Block() {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const submitted = useRef(false);

  return (
    <div className="container py-8 md:py-10">
      <div className="content">
        <div className="rounded-2xl border bg-card p-5 shadow-sm md:p-7">
          <div className="grid gap-6 md:grid-cols-5 md:gap-10">
            <div className="md:col-span-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Newsletter</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Know What Happened in the UK This Week</h2>
              <p className="mt-2 text-muted-foreground">
                Get one email a week with the official figures that changed, in plain English, each with its source.
                Independent, with no political spin. Unsubscribe any time.
              </p>
            </div>

            <div className="md:col-span-3">
              {state === "done" ? (
                <div className="rounded-xl border bg-muted/40 p-4">
                  <p className="font-semibold">Thank you!</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Check your inbox and click the link to confirm your sign-up. If it doesn't arrive in a few
                    minutes, look in your spam folder.
                  </p>
                </div>
              ) : (
                <form
                  action={ACTION}
                  method="post"
                  target="ml_hidden_frame"
                  className="space-y-4"
                  onSubmit={() => {
                    submitted.current = true;
                    setState("sending");
                  }}
                >
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <label htmlFor="nl-email" className="sr-only">
                      Email address
                    </label>
                    <input
                      id="nl-email"
                      type="email"
                      name="fields[email]"
                      required
                      autoComplete="email"
                      placeholder="Your email address"
                      className="h-11 w-full flex-1 rounded-lg border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                    <button
                      type="submit"
                      disabled={state === "sending"}
                      className="h-11 shrink-0 rounded-lg bg-[var(--c-ink)] px-6 text-base font-semibold text-white hover:opacity-90 disabled:opacity-60"
                    >
                      {state === "sending" ? "Sending..." : "Subscribe"}
                    </button>
                  </div>

                  <fieldset>
                    <legend className="text-sm font-medium">Topics you most want (optional)</legend>
                    <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 lg:grid-cols-3 xl:grid-cols-4">
                      {TOPICS.map((t) => (
                        <label key={t.id} className="flex cursor-pointer items-center gap-2 text-sm">
                          <input type="checkbox" name="groups[]" value={t.id} className="h-4 w-4 accent-[var(--c-ink)]" />
                          {t.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <input type="hidden" name="ml-submit" value="1" />
                  <input type="hidden" name="anticsrf" value="true" />

                  <p className="text-xs text-muted-foreground">
                    We use MailerLite to send the email. You'll get a confirmation email first, and your email
                    address and chosen topics are kept until you unsubscribe. See our{" "}
                    <a href="/privacy-policy" className="underline">
                      Privacy Policy
                    </a>
                    .
                  </p>
                </form>
              )}
            </div>
          </div>

          <iframe
            name="ml_hidden_frame"
            title="Sign-up submission"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onLoad={() => {
              if (submitted.current) setState("done");
            }}
          />
        </div>
      </div>
    </div>
  );
}
