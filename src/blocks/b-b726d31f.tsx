import { useState, useRef } from "react";
import { datasource, useRecordCreate, q } from "@/lib/datasource";
import { useTextSetting } from "@/lib/editable-settings";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { AlertCircle, Lightbulb, MessageSquare, CheckCircle2, ShieldCheck } from "lucide-react";

const ds = datasource.define({ messages: "messages" });

const fields = q.select({
  name: "Full Name",
  email: "Email",
  message: "Message",
});

const TOPICS = [
  { key: "Data correction", icon: AlertCircle, title: "Spotted Something Wrong", text: "Tell us which page and figure, and where you found a different number. A link to the official source helps most." },
  { key: "Suggestion", icon: Lightbulb, title: "Suggest a Topic or Dataset", text: "Is there something about the UK or your council that people should be able to know? Tell us the official figure and what question it answers." },
  { key: "General enquiry", icon: MessageSquare, title: "Anything Else", text: "Press, partnerships, feedback on how the site works, or a general question about Civic 10DS." },
];

export default function Block() {
  const title = useTextSetting({ name: "title", label: "Title", initialValue: "Get in Touch", required: true });
  const description = useTextSetting({
    name: "description",
    label: "Description",
    initialValue: "Questions, corrections or ideas for Civic 10DS? Send us a message.",
  });
  const privacyNote = useTextSetting({
    name: "privacy-note",
    label: "Privacy note",
    initialValue: "We only use your details to reply to your message.",
  });

  const [topic, setTopic] = useState(TOPICS[2].key);
  const formRef = useRef<HTMLFormElement>(null);
  const lock = useRef(false);
  // spam protection: bots fill the hidden field, or send within a couple of seconds of the page opening
  const opened = useRef(Date.now());
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const create = useRecordCreate({
    from: ds.messages,
    fields,
    onSuccess: () => {
      lock.current = false;
      setSent(true);
    },
    onError: () => {
      lock.current = false;
      setError("Sorry, your message could not be sent. Please try again in a moment.");
    },
  });

  const submit = () => {
    if (lock.current) return;
    setError("");
    const fd = new FormData(formRef.current ?? undefined);
    const name = String(fd.get("name") ?? "");
    const email = String(fd.get("email") ?? "");
    const message = String(fd.get("message") ?? "");
    const trap = String(fd.get("website") ?? "");
    if (trap.trim() || Date.now() - opened.current < 2500) {
      // looks automated: show the thank-you and send nothing
      setSent(true);
      return;
    }
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError("Please fill in your name, email and message.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (name.length > 120 || email.length > 200 || message.length > 4000) {
      setError("That is too long to send. Please shorten your message to 4,000 characters.");
      return;
    }
    if ((message.match(/https?:\/\//gi) || []).length > 5) {
      setError("Please include no more than five links.");
      return;
    }
    lock.current = true;
    create.mutate({
      name: name.trim(),
      email: email.trim(),
      message: "[" + topic + "] " + message.trim(),
    });
  };

  return (
    <div className="container py-8 md:py-10">
      <div className="content space-y-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-foreground">{title}</h1>
          {description && <p className="text-muted-foreground max-w-3xl">{description}</p>}
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-2">
            {TOPICS.map((t) => {
              const Icon = t.icon;
              const active = topic === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTopic(t.key)}
                  className={
                    "w-full text-left rounded-xl border p-4 flex gap-3 transition-colors " +
                    (active ? "border-primary bg-primary/5" : "bg-card hover:bg-muted/50")
                  }
                >
                  <div className={"mt-0.5 shrink-0 " + (active ? "text-primary" : "text-muted-foreground")}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{t.title}</p>
                    <p className="text-sm text-muted-foreground mt-1">{t.text}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-3">
            <div className="rounded-xl border bg-card p-6 md:p-8 shadow-sm">
              {sent ? (
                <div className="flex flex-col items-center text-center gap-3 py-10">
                  <CheckCircle2 className="h-10 w-10 text-primary" />
                  <h3 className="text-xl font-semibold text-foreground">Message sent</h3>
                  <p className="text-muted-foreground max-w-sm">Thank you for getting in touch.</p>
                  <Button variant="outline" onClick={() => setSent(false)}>Send another message</Button>
                </div>
              ) : (
                <form ref={formRef} noValidate onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-5">
                  <div>
                    <p className="text-sm font-medium text-foreground mb-2">What is it about?</p>
                    <div className="flex flex-wrap gap-2">
                      {TOPICS.map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setTopic(t.key)}
                          className={
                            "rounded-full border px-3 py-1 text-sm transition-colors " +
                            (topic === t.key
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background text-muted-foreground hover:bg-muted")
                          }
                        >
                          {t.key}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
                    <label>Leave this field empty<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
                  </div>

                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-foreground">Full name</label>
                      <Input name="name" autoComplete="name" placeholder="Your name" maxLength={120} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-foreground">Email</label>
                      <Input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={200} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-foreground">Message</label>
                    <Textarea
                      name="message"
                      placeholder="How can we help?"
                      rows={7}
                      maxLength={4000}
                    />
                  </div>

                  {error && <p className="text-sm text-destructive">{error}</p>}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {privacyNote ? (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <ShieldCheck className="h-4 w-4" />
                        {privacyNote}{" "}
                        <a href="/privacy-policy" className="underline">Privacy Policy</a>
                      </p>
                    ) : <span />}
                    <Button type="submit" disabled={create.isPending}>
                      {create.isPending ? "Sending..." : "Send Message"}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
