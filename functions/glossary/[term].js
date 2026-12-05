// /glossary/<term>: the glossary opened at that term
import TERMS from "../_glossary.json";
import { servePage } from "../_lib/page.js";

export async function onRequestGet({ request, env, params }) {
  const t = TERMS.find((x) => x.id === String(params.term || "").toLowerCase());
  if (!t) return env.ASSETS.fetch(new URL("/404", request.url)).then((r) => new Response(r.body, { status: 404, headers: r.headers }));
  const short = t.term.replace(/\s*\(.*\)$/, "");
  return servePage({
    request, env, base: "/glossary",
    path: "/glossary/" + t.id,
    title: `What Is ${short}? Plain-English Meaning | Civic 10DS Glossary`,
    description: t.def.length > 300 ? t.def.slice(0, 297) + "..." : t.def,
    preset: { term: t.id },
    crumbs: [{ label: "Glossary", href: "/glossary" }, { label: t.term }],
    intro: `${t.term}: ${t.def}`,
    image: "/og/glossary/" + t.id + ".png",
  });
}
