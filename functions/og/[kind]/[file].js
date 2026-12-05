// GET /og/<kind>/<name>.png: the 1200x630 picture shown when a page is shared (X, LinkedIn, WhatsApp, iMessage).
// It carries the latest figure, so a shared link always previews today's number. Kept for an hour at the edge.
import { ImageResponse, loadGoogleFont } from "workers-og";
import PAGES from "../../_pages.json";
import TERMS from "../../_glossary.json";
import { slug, rows } from "../../_lib/page.js";

const GREEN = "#0B5D3B", INK = "#1F2421", MUTED = "#4B4F4D", CREAM = "#F7F6F2";
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const num = (n, dp = 0) => Number(n).toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
function fmt(v, unit) {
  if (v === null || v === undefined || v === "") return "";
  if (unit === "percent") return num(v, 1) + "%";
  if (unit === "pence") return num(v, 1) + "p";
  if (unit === "gbp_bn") return "£" + num(v, 1) + "bn";
  if (unit === "minutes") return num(v, 1) + " min";
  return num(v);
}
// which live figure each page leads with (Homepage_Headlines metric ids)
const PAGE_FIGURE = {
  "/tax-fiscal-spending-key-economic-indicators-page": "cpi",
  "/labour-welfare-unemployment-living-standards": "unemployment",
  "/nhs-adult-social-care": "nhs_waiting",
  "/international-aid-overseas-spend": "uk_aid",
  "/major-capital-projects": "gmpp_red",
};

function card(s) {
  // the image renderer treats spaces between tags as text, so the markup is kept on one line
  return cardHtml(s).replace(/>\s+</g, "><").replace(/<div style="(?!display:flex)/g, '<div style="display:flex;').trim();
}
function cardHtml({ kicker, title, figure, figureLabel, text, foot }) {
  const big = figure ? `<div style="display:flex;flex-direction:column;margin-top:28px"><div style="font-size:${figure.length > 10 ? 96 : 120}px;font-weight:800;color:${GREEN};letter-spacing:-3px;line-height:1">${esc(figure)}</div><div style="font-size:30px;color:${MUTED};margin-top:12px">${esc(figureLabel)}</div></div>` : "";
  return `<div style="display:flex;flex-direction:column;justify-content:space-between;width:1200px;height:630px;background:${CREAM};padding:64px 72px;font-family:Inter">
  <div style="display:flex;flex-direction:column">
    <div style="font-size:24px;font-weight:700;color:${GREEN};text-transform:uppercase;letter-spacing:3px">${esc(kicker)}</div>
    <div style="font-size:${title.length > 60 ? 46 : 58}px;font-weight:800;color:${INK};margin-top:18px;line-height:1.1;letter-spacing:-1px">${esc(title)}</div>
    ${big}
    ${text ? `<div style="font-size:32px;color:${MUTED};margin-top:24px;line-height:1.4">${esc(text)}</div>` : ""}
  </div>
  <div style="display:flex;align-items:center;justify-content:space-between;border-top:2px solid rgba(0,0,0,0.1);padding-top:24px">
    <div style="display:flex;align-items:center"><div style="display:flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:12px;background:${GREEN};color:#fff;font-size:28px;font-weight:800">10</div><div style="display:flex;font-size:30px;font-weight:700;color:${INK};margin-left:16px">Civic 10DS</div></div>
    <div style="font-size:22px;color:${MUTED};max-width:700px;text-align:right">${esc(foot)}</div>
  </div>
</div>`;
}

let fonts;
async function getFonts() {
  if (!fonts) fonts = Promise.all([400, 700, 800].map(async (w) => ({ name: "Inter", data: await loadGoogleFont({ family: "Inter", weight: w }), weight: w, style: "normal" })));
  return fonts;
}

async function spec(request, kind, name) {
  if (kind === "page") {
    const route = name === "home" ? "/" : "/" + name;
    const p = PAGES.find((x) => x.route === route);
    if (!p) return null;
    const title = p.title.replace(/\s*\|\s*Civic 10DS$/, "");
    if (route === "/small-boat-channel-crossings") {
      const k = (await rows(request, "Small_boats_kpis")).find((r) => /Year-to-Date/i.test(r["Metric"] || ""));
      if (k) return { kicker: "Small boats", title: "Small boat arrivals this year", figure: num(k["Current Value"]), figureLabel: "people crossed the Channel in small boats in " + new Date().getFullYear(), foot: "Source: Home Office" };
    }
    const id = PAGE_FIGURE[route];
    if (id) {
      const h = (await rows(request, "Homepage_Headlines")).find((r) => r["Metric ID"] === id);
      if (h && h["Value"] !== null) return { kicker: title, title: h["Label"], figure: fmt(h["Value"], h["Unit"]), figureLabel: h["Period"] || "", foot: "Source: " + (h["Source"] || "official statistics") };
    }
    return { kicker: "The figures, without the spin", title, figure: "", figureLabel: "", foot: p.description.length > 110 ? p.description.slice(0, 107) + "..." : p.description };
  }
  if (kind === "council") {
    const c = (await rows(request, "Councils")).find((x) => slug(x["Council"]) === name);
    if (!c) return null;
    return { kicker: (c["Type"] || "Council") + " · " + (c["Region"] || ""), title: c["Council"], figure: c["Band D Bill Total"] ? "£" + num(c["Band D Bill Total"], 2) : "", figureLabel: "Band D council tax, " + (c["Tax Year"] || ""), foot: c["Party Control"] ? (c["Party Control"] === "No overall control" ? "No party in overall control" : c["Party Control"] + " control") : "" };
  }
  if (kind === "mp") {
    const m = (await rows(request, "MP_Dossier_Master")).find((x) => slug(x["Constituency"]) === name);
    if (!m) return null;
    const since = m["Member Since"] ? new Date(m["Member Since"]).getFullYear() : "";
    return { kicker: "MP for " + m["Constituency"], title: m["MP Name"], text: m["Party"] + (since ? " · MP since " + since : ""), foot: "How the seat was won, votes, interests and local figures" };
  }
  if (kind === "glossary") {
    const t = TERMS.find((x) => x.id === name);
    if (!t) return null;
    return { kicker: "Glossary", title: "What is " + t.term.replace(/\s*\(.*\)$/, "") + "?", text: t.def.length > 240 ? t.def.slice(0, 237) + "..." : t.def, foot: "Plain-English meanings of the terms behind official figures" };
  }
  return null;
}

export async function onRequestGet({ request, params, waitUntil }) {
  const cache = caches.default;
  const key = new Request(new URL(request.url).origin + "/__og/v3" + new URL(request.url).pathname);   // bump v3 when the design changes
  const hit = await cache.match(key);
  if (hit) return hit;
  const kind = String(params.kind || ""), name = String(params.file || "").replace(/\.png$/, "");
  const s = await spec(request, kind, name).catch(() => null);
  if (!s) return new Response("Not found", { status: 404 });
  const make = async () => new ImageResponse(card(s), { width: 1200, height: 630, fonts: await getFonts() }).arrayBuffer();
  let body;
  try { body = await make(); } catch (e) {
    // two images started at the same moment can race to set up the renderer; the second try finds it ready
    await new Promise((r) => setTimeout(r, 300));
    body = await make();
  }
  const res = new Response(body, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" } });
  waitUntil(cache.put(key, res.clone()));
  return res;
}
