// Website sign-in (14 Dec 2026, Jason): optional, by a 6-digit code sent to your email. It is the same account as in
// the app, so the figures you follow are the same in both. Uses the Supabase project civic10ds-counts; the key below
// is a publishable key, meant to be public, and row-level security means each account can only reach its own row.
import { createClient, type Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

export const supabase = createClient("https://wnwflxbkjnrhmoetcvrf.supabase.co", "sb_publishable_265ynUMROQZDWuactZU_ww_l-L2gglJ", {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "c10-auth" },
});

let current: Session | null = null;
const subs = new Set<(s: Session | null) => void>();
supabase.auth.getSession().then(({ data }) => { current = data.session; subs.forEach((f) => f(current)); });
supabase.auth.onAuthStateChange((_e, s) => { current = s; subs.forEach((f) => f(s)); });

/** undefined while checking, then the session or null */
export function useSession(): Session | null | undefined {
  const [s, setS] = useState<Session | null | undefined>(current ?? undefined);
  useEffect(() => { subs.add(setS); supabase.auth.getSession().then(({ data }) => setS(data.session)); return () => { subs.delete(setS); }; }, []);
  return s;
}

/** the figures you can follow, as in the app (ids from the headline figures) */
export const FOLLOW_OPTIONS: { id: string; name: string }[] = [
  { id: "cpi", name: "Prices (inflation)" }, { id: "small_boats_ytd", name: "Small boats" }, { id: "nhs_waiting", name: "NHS waiting list" },
  { id: "bank_rate", name: "Interest rate" }, { id: "unemployment", name: "Unemployment" }, { id: "gdp_qoq", name: "Economic growth" },
  { id: "debt_gdp", name: "Debt" }, { id: "ae_4hr", name: "A&E waits" },
];
export const FOLLOW_DEFAULT = ["cpi", "small_boats_ytd", "bank_rate", "unemployment", "nhs_waiting"];
export const FOLLOW_MAX = 8;
