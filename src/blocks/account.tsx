// Account page (14 Dec 2026): sign in with a code sent to your email, then see and change the figures you follow.
// The same account works in the app. Nothing here is required to use the site.
import { useEffect, useState } from "react";
import { FOLLOW_DEFAULT, FOLLOW_MAX, FOLLOW_OPTIONS, supabase, useSession } from "@/lib/auth";

type Head = { id: string; label: string; value: number | null; unit: string; change: number | null; period: string; source: string; link: string };

function fmt(h: Head): string {
  const v = h.value;
  if (v === null || v === undefined) return "–";
  if (h.unit === "percent") return v.toLocaleString("en-GB", { maximumFractionDigits: 2 }) + "%";
  if (h.unit === "count") return v >= 1e6 ? (v / 1e6).toLocaleString("en-GB", { maximumFractionDigits: 2 }) + "m" : v.toLocaleString("en-GB");
  if (h.unit === "gbp_bn") return "£" + v.toLocaleString("en-GB", { maximumFractionDigits: 1 }) + "bn";
  return v.toLocaleString("en-GB");
}
function changeWords(h: Head): string {
  const c = h.change;
  if (c === null || c === undefined || h.id === "small_boats_ytd") return "";
  if (c === 0) return "No change";
  const a = Math.abs(c);
  const body = h.unit === "percent" ? a.toLocaleString("en-GB", { maximumFractionDigits: 2 }) + " pts" : a.toLocaleString("en-GB");
  return (c > 0 ? "Up " : "Down ") + body;
}

const field = "h-12 w-full rounded-xl border border-[var(--c-line)] bg-[var(--c-card)] px-4 text-[16px] text-[var(--c-ink)] outline-none focus:border-[var(--c-ink)]";
const primary = "inline-flex h-11 items-center justify-center rounded-full bg-[var(--c-ink)] px-6 text-[15px] font-medium text-[var(--c-bg)] disabled:opacity-60";
const ghost = "inline-flex h-11 items-center justify-center rounded-full border border-[var(--c-line)] px-5 text-[15px] font-medium text-[var(--c-ink)]";

function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const em = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { setErr("Please check the email address."); return; }
    setBusy(true); setErr("");
    const { error } = await supabase.auth.signInWithOtp({ email: em, options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) setErr("We could not send a code just now. Please try again in a minute."); else setSent(true);
  };
  const verify = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const t = code.replace(/\D/g, "");
    if (t.length < 6) { setErr("The code has 6 digits."); return; }
    setBusy(true); setErr("");
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: t, type: "email" });
    setBusy(false);
    if (error) setErr("That code did not work. Check it, or send a new one.");
  };
  return (
    <div className="flex max-w-[440px] flex-col gap-4">
      <p className="m-0 text-[16px] leading-relaxed text-[var(--c-ink-2)]">Sign in to keep the figures you follow, here and in the Civic 10DS app. It is free, and you don't need an account to use the site. We'll email you a 6-digit code: there is no password.</p>
      {!sent ? (
        <form onSubmit={send} className="flex flex-col gap-3">
          <label htmlFor="acct-email" className="text-sm font-medium">Email address</label>
          <input id="acct-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} placeholder="you@example.com" />
          <button type="submit" disabled={busy} className={primary}>{busy ? "Sending…" : "Email Me a Code"}</button>
        </form>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-3">
          <p className="m-0 text-[15px]">We sent a code to <b>{email.trim()}</b>. It can take a minute to arrive; check your spam folder too.</p>
          <label htmlFor="acct-code" className="text-sm font-medium">6-digit code</label>
          <input id="acct-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} className={field + " text-center text-[22px] tracking-[0.4em]"} />
          <button type="submit" disabled={busy} className={primary}>{busy ? "Checking…" : "Sign In"}</button>
          <button type="button" onClick={() => { setSent(false); setCode(""); setErr(""); }} className="self-start text-sm text-[var(--c-muted)] underline">Use a different email, or send a new code</button>
        </form>
      )}
      {err ? <p role="alert" className="m-0 text-sm text-[var(--c-warn,#B42318)]">{err}</p> : null}
      <p className="m-0 text-[13px] leading-relaxed text-[var(--c-muted)]">We store your email address and the figures and alerts you choose, and nothing else. You can delete your account at any time on this page. See the <a href="/privacy-policy">Privacy Policy</a>.</p>
    </div>
  );
}

function Signed({ email, uid }: { email: string; uid: string }) {
  const [heads, setHeads] = useState<Head[]>([]);
  const [follow, setFollow] = useState<string[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    fetch("/api/data/Homepage_Headlines.json").then((r) => r.json()).then((rows: any[]) => setHeads(rows.map((r) => ({
      id: r.fields["Metric ID"], label: r.fields.Label, value: r.fields.Value, unit: r.fields.Unit, change: r.fields.Change, period: r.fields.Period, source: r.fields.Source, link: r.fields.Link,
    })))).catch(() => {});
    supabase.from("app_profiles").select("follow").eq("user_id", uid).maybeSingle().then(({ data }) => setFollow(data && Array.isArray(data.follow) && data.follow.length ? data.follow : FOLLOW_DEFAULT));
  }, [uid]);
  const save = async (next: string[]) => {
    setFollow(next);
    const { data } = await supabase.from("app_profiles").select("alerts").eq("user_id", uid).maybeSingle();
    const { error } = await supabase.from("app_profiles").upsert({ user_id: uid, follow: next, alerts: data ? data.alerts : [], updated_at: new Date().toISOString() });
    setMsg(error ? "Could not save just now. Please try again." : "Saved. Your app will show these too.");
  };
  const toggle = (id: string) => {
    if (!follow) return;
    if (follow.includes(id)) { if (follow.length > 1) save(follow.filter((x) => x !== id)); }
    else if (follow.length < FOLLOW_MAX) save([...follow, id]);
  };
  const del = async () => {
    if (!window.confirm("Delete your account? This removes your account and the figures saved to it. This cannot be undone.")) return;
    const { error } = await supabase.rpc("delete_my_account");
    if (error) { setMsg("Could not delete it just now. Please try again."); return; }
    await supabase.auth.signOut();
  };
  const mine = (follow || []).map((id) => heads.find((h) => h.id === id)).filter(Boolean) as Head[];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-[var(--c-ink-2)]">
        <span>Signed in as <b className="text-[var(--c-ink)]">{email}</b></span>
        <button type="button" onClick={() => supabase.auth.signOut()} className="text-sm font-medium underline">Sign out</button>
      </div>
      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="m-0 text-[21px] font-semibold tracking-tight">Your Watchlist</h2>
          <button type="button" onClick={() => { setEditing((e) => !e); setMsg(""); }} className="text-sm font-medium text-[var(--c-ink-2)] underline">{editing ? "Done" : "Edit"}</button>
        </div>
        {editing ? (
          <div className="overflow-hidden rounded-[14px] border border-[var(--c-line)] bg-[var(--c-card)]">
            {FOLLOW_OPTIONS.map((o) => {
              const on = !!follow && follow.includes(o.id);
              return (
                <label key={o.id} className="flex cursor-pointer items-center justify-between gap-3 border-b border-[var(--c-line)] px-4 py-3.5 last:border-0">
                  <span className="text-[15px] font-medium">{o.name}</span>
                  <input type="checkbox" checked={on} onChange={() => toggle(o.id)} className="h-5 w-5 accent-[var(--c-ink)]" />
                </label>
              );
            })}
          </div>
        ) : (
          <div className="overflow-hidden rounded-[14px] border border-[var(--c-line)] bg-[var(--c-card)]">
            {!heads.length || follow === null ? <p className="m-0 px-4 py-4 text-sm text-[var(--c-muted)]">Loading your figures…</p> : null}
            {mine.map((h) => (
              <a key={h.id} href={h.link || "/"} className="flex items-center justify-between gap-4 border-b border-[var(--c-line)] px-4 py-3.5 text-[var(--c-ink)] no-underline last:border-0 hover:bg-[var(--c-raised)]">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15px] font-medium">{h.label}</span>
                  <span className="text-xs text-[var(--c-muted)]">{[h.period, h.source].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="flex flex-col items-end gap-0.5">
                  <span className="text-[20px] font-semibold tracking-tight">{fmt(h)}</span>
                  <span className="text-xs text-[var(--c-ink-2)]">{changeWords(h)}</span>
                </span>
              </a>
            ))}
          </div>
        )}
        {msg ? <p role="status" className="m-0 text-sm text-[var(--c-ink-2)]">{msg}</p> : <p className="m-0 text-[13px] text-[var(--c-muted)]">The same list appears on the Watchlist in the Civic 10DS app when you sign in there with this email.</p>}
      </section>
      <section className="flex flex-col gap-2 border-t border-[var(--c-line)] pt-5">
        <h2 className="m-0 text-[17px] font-semibold">Delete Your Account</h2>
        <p className="m-0 text-sm text-[var(--c-muted)]">This removes your account and everything saved to it, here and in the app.</p>
        <button type="button" onClick={del} className={ghost + " self-start"}>Delete Account</button>
      </section>
    </div>
  );
}

export default function Block() {
  const s = useSession();
  return (
    <div className="container py-8 md:py-12">
      <div className="content flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <div className="h-[2px] w-7 rounded bg-[var(--c-signal,#C9A85C)]" />
          <h1 className="m-0 text-[32px] font-semibold tracking-tight md:text-[40px]">{s ? "Your Account" : "Sign In"}</h1>
        </div>
        {s === undefined ? <p className="text-[var(--c-muted)]">Loading…</p> : s ? <Signed email={s.user.email || "your Apple ID"} uid={s.user.id} /> : <SignIn />}
      </div>
    </div>
  );
}
