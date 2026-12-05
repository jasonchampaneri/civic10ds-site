// Compatibility layer: the same names Softr's blocks import from "@/lib/datasource", backed by our own data.
// Each block says which Sheet tab each of its datasource ids reads (see BlockProvider). Rows are fetched once
// per tab from /data/<tab> and then sorted and paged in the browser, the way Softr's API does it.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

type Row = { id: string; fields: Record<string, unknown> };
type Select = { __select: Record<string, string> };
type Order = { field: string; dir: "asc" | "desc" } | { field: string; dir: "asc" | "desc" }[];

export const datasource = {
  /** alias -> datasource id; Softr passes the alias's value as `from` */
  define<T extends Record<string, string>>(map: T): T { return map; },
};

export const q = {
  select<T extends Record<string, string>>(map: T): Select & { __shape?: T } { return { __select: map }; },
  asc: (field: string) => ({ field, dir: "asc" as const }),
  desc: (field: string) => ({ field, dir: "desc" as const }),
};

/** Which Sheet tab each datasource id of the current block reads, set by the page for every block. */
export const BlockData = createContext<Record<string, string>>({});

const DATA_BASE = (import.meta as any).env?.VITE_DATA_BASE || "/data/";
const cache = new Map<string, Promise<Row[]>>();
export function loadTab(tab: string): Promise<Row[]> {
  if (!cache.has(tab)) {
    cache.set(tab, fetch(DATA_BASE + encodeURIComponent(tab) + ".json").then((r) => {
      if (!r.ok) throw new Error("Could not load " + tab);
      return r.json();
    }).catch((e) => { cache.delete(tab); throw e; }));
  }
  return cache.get(tab)!;
}

const ISO = /^\d{4}-\d{2}-\d{2}/;
function compare(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined || a === "") return 1; // blanks last, as Softr does
  if (b === null || b === undefined || b === "") return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  const sa = String(a), sb = String(b);
  if (ISO.test(sa) && ISO.test(sb)) return sa < sb ? -1 : 1;
  const na = Number(sa), nb = Number(sb);
  if (sa.trim() !== "" && sb.trim() !== "" && !isNaN(na) && !isNaN(nb)) return na - nb;
  return sa.localeCompare(sb, "en-GB", { numeric: true });
}

function useTabName(from?: string): string {
  const map = useContext(BlockData);
  const ids = Object.keys(map);
  if (from) {
    if (!map[from]) throw new Error(`No data source "${from}" for this block`);
    return map[from];
  }
  if (ids.length !== 1) throw new Error("This block has more than one data source, so `from` is needed");
  return map[ids[0]];
}

type Args = { from?: string; select: Select; count?: number; orderBy?: Order; where?: unknown; enabled?: boolean };

export function useRecords(args: Args) {
  const tab = useTabName(args.from);
  const count = Math.max(1, Math.min(args.count ?? 6, 600));
  const enabled = args.enabled !== false;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [pagesLoaded, setPagesLoaded] = useState(1);
  const [n, setN] = useState(0);
  const sel = args.select.__select;
  const orderKey = JSON.stringify(args.orderBy || null);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    loadTab(tab).then((r) => { if (live) { setRows(r); setError(null); } }).catch((e) => { if (live) setError(e); });
    return () => { live = false; };
  }, [tab, enabled, n]);

  const mapped = useMemo(() => {
    if (!rows) return null;
    let out = rows.map((r) => {
      const fields: Record<string, unknown> = {};
      for (const k in sel) fields[k] = r.fields[sel[k]] ?? null;
      return { id: r.id, fields };
    });
    const orders = args.orderBy ? (Array.isArray(args.orderBy) ? args.orderBy : [args.orderBy]) : [];
    if (orders.length) {
      out = out.slice().sort((a, b) => {
        for (const o of orders) {
          const c = compare(a.fields[o.field], b.fields[o.field]);
          if (c !== 0) return o.dir === "desc" ? -c : c;
        }
        return 0;
      });
    }
    return out;
  }, [rows, orderKey]);

  const total = mapped ? mapped.length : 0;
  const pages = useMemo(() => {
    if (!mapped) return [];
    const ps = [];
    for (let i = 0; i < pagesLoaded && i * count < Math.max(total, 1); i++) {
      const items = mapped.slice(i * count, (i + 1) * count);
      ps.push({ items, total, offset: (i + 1) * count < total ? String((i + 1) * count) : null });
    }
    return ps;
  }, [mapped, pagesLoaded, count]);

  const hasNextPage = !!mapped && pagesLoaded * count < total;
  // react-query flips isFetching true then false around each page; blocks that load every page in an effect rely on that flip
  const [fetching, setFetching] = useState(false);
  useEffect(() => { if (fetching) { const t = setTimeout(() => setFetching(false), 0); return () => clearTimeout(t); } }, [fetching, pagesLoaded]);
  const fetchNextPage = useCallback(() => { setFetching(true); setPagesLoaded((p) => p + 1); return Promise.resolve(); }, []);
  const refetch = useCallback(() => { cache.delete(tab); setN((x) => x + 1); return Promise.resolve(); }, [tab]);
  const status: "pending" | "success" | "error" = error ? "error" : mapped ? "success" : "pending";
  return {
    data: mapped ? { pages, pageParams: pages.map((_, i) => i) } : undefined,
    status, error, isLoading: status === "pending", isPending: status === "pending", isSuccess: status === "success", isError: status === "error",
    fetchNextPage, hasNextPage, isFetching: fetching, isFetchingNextPage: fetching, refetch, isRefetching: false, isRefetchError: false,
  } as any;
}

/** One record: the first row, or the row with a given id. */
export function useRecord(args: { from?: string; select: Select; recordId?: string }) {
  const res = useRecords({ ...args, count: 600 });
  const items = res.data ? res.data.pages.flatMap((p: any) => p.items) : [];
  const item = args.recordId ? items.find((i: Row) => i.id === args.recordId) : items[0];
  return { ...res, data: res.data ? item ?? null : undefined };
}

/** Form submissions (Get in Touch). Posts to the site's /submit function, which writes to the Sheet. */
export function useRecordCreate(args: { from?: string; fields: Select; onSuccess?: (r: any) => void; onError?: (e: Error) => void }) {
  const map = useContext(BlockData);
  const tab = args.from ? map[args.from] : map[Object.keys(map)[0]];
  const [status, setStatus] = useState<"idle" | "pending" | "success" | "error">("idle");
  const [error, setError] = useState<Error | null>(null);
  const [data, setData] = useState<any>(null);
  const sel = args.fields.__select;
  const cb = useRef(args); cb.current = args;
  const mutateAsync = async (values: Record<string, unknown>) => {
    setStatus("pending"); setError(null);
    const fields: Record<string, unknown> = {};
    for (const k in values) fields[sel[k] || k] = values[k];
    try {
      const r = await fetch("/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tab, fields }) });
      if (!r.ok) throw new Error("Could not send. Please try again.");
      const out = await r.json().catch(() => ({}));
      setData(out); setStatus("success"); cb.current.onSuccess && cb.current.onSuccess(out);
      return out;
    } catch (e: any) {
      setError(e); setStatus("error"); cb.current.onError && cb.current.onError(e); throw e;
    }
  };
  return { enabled: !!tab, mutate: (v: Record<string, unknown>) => { mutateAsync(v).catch(() => {}); }, mutateAsync, data, status, error, reset: () => { setStatus("idle"); setError(null); } };
}
