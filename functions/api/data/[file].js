// GET /api/data/<Sheet tab>.json -> the tab's rows in the shape the page blocks expect: [{ id, fields }]
// Reads the "Civic 10DS Website Data" Apps Script feed, keeps a copy for 15 minutes, and if the feed fails
// serves the last good copy (kept up to 7 days) so a Google hiccup never blanks the site.
import TYPES from "../../_types.json";

const FRESH = 900, STALE = 7 * 86400;

// Matches what Softr gave each column, so the page code sees the same values as before.
// want is the column's type from _types.json: "number", "string", "date", or "mixed:..." for columns with both.
function num(text) {
  const t = String(text).replace(/[,£$€%\s]/g, "");
  return t !== "" && !isNaN(Number(t)) ? Number(t) : null;
}
function pick(v, want) {
  const tagged = Array.isArray(v) && v.length === 3 && (v[0] === "D" || v[0] === "N");
  const textish = want === "string" || (typeof want === "string" && want.startsWith("mixed") && want.includes("string"));
  if (textish) return tagged ? v[2] : typeof v === "number" ? String(v) : v;
  if (want === "number") {
    if (tagged) return v[0] === "D" ? null : (num(v[2]) ?? v[1]);
    if (typeof v === "string") { const n = num(v); return n === null ? v : n; }
    return v;
  }
  if (want === "date") return tagged ? (v[0] === "D" ? v[1].slice(0, 10) : v[2]) : v;
  return tagged ? v[1] : v;
}

function shape(tab, out) {
  const types = TYPES[tab] || {};
  return out.items.map((it) => {
    const f = {};
    for (const k in it.fields) f[k] = pick(it.fields[k], types[k]);
    return { id: it.id, fields: f };
  });
}

export async function onRequestGet({ params, env, request, waitUntil }) {
  const tab = decodeURIComponent(String(params.file || "")).replace(/\.json$/, "");
  if (!tab || tab.length > 80) return new Response("Not found", { status: 404 });
  const cache = caches.default;
  const origin = new URL(request.url).origin;
  const freshKey = new Request(origin + "/__cache/fresh/" + encodeURIComponent(tab));
  const staleKey = new Request(origin + "/__cache/stale/" + encodeURIComponent(tab));
  const hit = await cache.match(freshKey);
  if (hit) return hit;
  const feed = env.FEED_URL;
  let body = null;
  try {
    const r = await fetch(feed + "?tab=" + encodeURIComponent(tab), { redirect: "follow", cf: { cacheTtl: 0 } });
    const out = await r.json();
    if (out && Array.isArray(out.items)) body = JSON.stringify(shape(tab, out));
    else if (out && out.error === "unknown tab") return new Response("Not found", { status: 404 });
  } catch (e) {}
  if (body) {
    const res = (age) => new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=" + age, "Access-Control-Allow-Origin": "*" } });
    waitUntil(Promise.all([cache.put(freshKey, res(FRESH)), cache.put(staleKey, res(STALE))]));
    return new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
  }
  const old = await cache.match(staleKey);
  if (old) return new Response(old.body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60", "Access-Control-Allow-Origin": "*" } });
  return new Response("[]", { status: 503, headers: { "Content-Type": "application/json" } });
}
