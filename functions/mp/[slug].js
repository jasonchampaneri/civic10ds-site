// /mp/<constituency>: the Your MP page opened on that constituency
import { slug, rows, servePage } from "../_lib/page.js";

export async function onRequestGet({ request, env, params }) {
  const want = String(params.slug || "").toLowerCase();
  const list = await rows(request, "MP_Dossier_Master");
  const m = list.find((x) => slug(x["Constituency"]) === want);
  if (!m) return env.ASSETS.fetch(new URL("/404", request.url)).then((r) => new Response(r.body, { status: 404, headers: r.headers }));
  const since = m["Member Since"] ? new Date(m["Member Since"]).getFullYear() : "";
  const declared = m["Total Declared Value (£)"] && m["Total Declared Value (£)"] !== "£0" ? `, ${m["Total Declared Value (£)"]} declared in the Register of Interests` : "";
  const description = `${m["MP Name"]} (${m["Party"]}) is the MP for ${m["Constituency"]}${since ? ", an MP since " + since : ""}${declared}. See how they were elected, their latest votes and the local council's figures.`;
  return servePage({
    request, env, base: "/your-mp",
    path: "/mp/" + want,
    title: `${m["MP Name"]}, MP for ${m["Constituency"]}: Votes, Interests and Local Figures | Civic 10DS`,
    description,
    preset: { con: m["Constituency"] },
    crumbs: [{ label: "Your MP", href: "/your-mp" }, { label: m["Constituency"] }],
    intro: description,
    image: "/og/mp/" + want + ".png",
  });
}
