// /councils/<council name>: the council page opened on that council
import { slug, rows, servePage } from "../_lib/page.js";
const gbp = (n) => (typeof n === "number" ? "£" + n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");
const bn = (n) => (typeof n === "number" ? (n >= 1e9 ? "£" + (n / 1e9).toFixed(2) + "bn" : "£" + Math.round(n / 1e6).toLocaleString("en-GB") + "m") : "");

export async function onRequestGet({ request, env, params }) {
  const want = String(params.slug || "").toLowerCase();
  const list = await rows(request, "Councils");
  const c = list.find((x) => slug(x["Council"]) === want);
  if (!c) return env.ASSETS.fetch(new URL("/404", request.url)).then((r) => new Response(r.body, { status: 404, headers: r.headers }));
  const name = c["Council"];
  const bits = [];
  if (c["Party Control"]) bits.push(c["Party Control"] === "No overall control" ? "no party in overall control" : c["Party Control"] + " control");
  if (c["Band D Bill Total"]) bits.push(`Band D council tax ${gbp(c["Band D Bill Total"])} in ${c["Tax Year"] || "the latest year"}`);
  if (c["Total Service Spend"]) bits.push(`${bn(c["Total Service Spend"])} spent on services`);
  const description = `${name} (${String(c["Type"] || "council").toLowerCase()}, ${c["Region"] || "England"}): ${bits.join(", ")}. Plus crime, jobs, schools and local MPs, all from official sources.`;
  return servePage({
    request, env, base: "/councils",
    path: "/councils/" + want,
    title: `${/council$/i.test(name) ? name : name + (/county/i.test(c["Type"] || "") ? " County Council" : " Council")}: Council Tax, Spending and Local Figures | Civic 10DS`,
    description,
    preset: { council: c["ONS Code"] },
    crumbs: [{ label: "Councils", href: "/councils" }, { label: name }],
    intro: description,
    image: "/og/council/" + want + ".png",
  });
}
