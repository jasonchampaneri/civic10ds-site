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
    <div className="container py-4 md:py-6">
      <div className="content">
        <div className="rounded-2xl bg-[var(--c-ink)] p-[18px] text-white md:rounded-[18px] md:p-7">
          <div className="grid gap-4 md:grid-cols-5 md:gap-10">
            <div className="md:col-span-2">
              <p className="hidden text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--c-raised)] md:block">Newsletter</p>
              <h2 className="text-[19px] font-bold tracking-tight text-white md:mt-1 md:text-2xl">Know What Happened in the UK This Week</h2>
              <p className="mt-1.5 text-sm text-[var(--c-raised)] md:mt-2 md:text-[15px]">
                Get one email a week with the official figures that changed, in plain English, each with its source.
                Independent, with no political spin. Unsubscribe any time.
              </p>
            </div>

            <div className="md:col-span-3">
              {state === "done" ? (
                <div className="rounded-xl bg-white/10 p-4">
                  <p className="font-semibold text-white">Thank you!</p>
                  <p className="mt-1 text-sm text-[var(--c-raised)]">
                    Check your inbox and click the link to confirm your sign-up. If it doesn't arrive in a few
                    minutes, look in your spam folder.
                  </p>
                </div>
              ) : (
                <form
                  action={ACTION}
                  method="post"
                  target="ml_hidden_frame"
                  className="space-y-3 md:space-y-4"
                  onSubmit={() => {
                    submitted.current = true;
                    setState("sending");
                  }}
                >
                  <div className="flex flex-col gap-2.5 sm:flex-row">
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
                      className="h-[46px] w-full min-w-0 shrink-0 sm:flex-1 rounded-xl border-0 bg-white px-3.5 text-base text-[var(--c-ink)] outline-none placeholder:text-[#5C615C] focus-visible:ring-2 focus-visible:ring-[var(--c-signal)]"
                    />
                    <button
                      type="submit"
                      disabled={state === "sending"}
                      className="h-[46px] shrink-0 rounded-xl bg-[var(--c-signal)] px-6 text-[15px] font-bold text-[var(--c-ink)] hover:bg-[#B8931F] disabled:opacity-60"
                    >
                      {state === "sending" ? "Sending..." : "Subscribe"}
                    </button>
                  </div>

                  <fieldset>
                    <legend className="text-[13px] font-medium text-[var(--c-raised)]">Topics you most want (optional)</legend>
                    <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1.5 lg:grid-cols-4">
                      {TOPICS.map((t) => (
                        <label key={t.id} className="flex cursor-pointer items-center gap-2 text-sm text-white">
                          <input type="checkbox" name="groups[]" value={t.id} className="h-4 w-4 accent-[var(--c-signal)]" />
                          {t.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <input type="hidden" name="ml-submit" value="1" />
                  <input type="hidden" name="anticsrf" value="true" />

                  <p className="text-[11px] leading-snug text-[var(--c-raised)] md:text-xs">
                    We use MailerLite to send the email. You'll get a confirmation email first, and your email
                    address and chosen topics are kept until you unsubscribe. See our{" "}
                    <a href="/privacy-policy" className="text-white underline">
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
