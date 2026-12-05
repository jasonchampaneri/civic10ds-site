// Writes one HTML file and one entry script per page from src/pages.config.json, so every page is its own
// static file with its own title, description and share card (good for Google and link previews).
import fs from "node:fs";
const pages = JSON.parse(fs.readFileSync("src/pages.config.json", "utf8"));
fs.writeFileSync("functions/_pages.json", JSON.stringify(pages.map(({ route, title, description }) => ({ route, title, description }))));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
fs.rmSync("pages", { recursive: true, force: true }); fs.rmSync("src/entries", { recursive: true, force: true });
fs.mkdirSync("src/entries", { recursive: true });
const head = fs.readFileSync("src/head.html", "utf8");
for (const p of pages) {
  const slug = p.route === "/" ? "home" : p.route.replace(/^\//, "").replace(/[^a-z0-9-]/gi, "-");
  const imports = p.blocks.map((b, i) => `import B${i} from "@/blocks/${b}";\nimport M${i} from "@/blocks/${b}.meta.json";`).join("\n");
  const body = p.blocks.map((b, i) => `      <BlockHost name="${b}" meta={M${i} as any} Block={B${i}} />`).join("\n");
  fs.writeFileSync(`src/entries/${slug}.tsx`, `import "@/index.css";\nimport { createRoot } from "react-dom/client";\nimport { Header, Footer, Crumbs } from "@/shell/Shell";\nimport { BlockHost } from "@/BlockHost";\n${imports}\n\ncreateRoot(document.getElementById("root")!).render(\n  <>\n${p.bare ? body : `    <Header />\n    <Crumbs />\n    <main>\n${body}\n    </main>\n    <Footer />`}\n  </>\n);\n`);
  // one file per page at the same address as on Softr, with no trailing slash: /about-civic10ds -> pages/about-civic10ds.html
  const file = p.route === "/" ? "pages/index.html" : `pages${p.route}.html`;
  fs.mkdirSync("pages", { recursive: true });
  const url = "https://www.civic10ds.co.uk" + p.route;
  fs.writeFileSync(file, `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
${p.route === "/404" ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${url}">
<meta property="og:type" content="website">
${p.route === "/404" ? `<meta name="twitter:card" content="summary">` : `<meta property="og:image" content="https://www.civic10ds.co.uk/og/page/${p.route === "/" ? "home" : p.route.slice(1)}.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">`}
${p.bare ? head.split("<!-- Cookie banner")[0] + '<meta name="robots" content="noindex">' : head}
</head>
<body>
<div id="root"></div>
<script type="module" src="../src/entries/${slug}.tsx"></script>
</body>
</html>
`);
}
// glossary terms for /glossary/<term> pages, read from the glossary block itself so there is one list
import vm from "node:vm";
const gsrc = fs.readFileSync("src/blocks/b-28348e37.tsx", "utf8");
const gstart = gsrc.indexOf("const TERMS: Term[] = ") + "const TERMS: Term[] = ".length;
const gend = gsrc.indexOf("\n];", gstart) + 2;
const TERMS = vm.runInNewContext("(" + gsrc.slice(gstart, gend) + ")");
fs.writeFileSync("functions/_glossary.json", JSON.stringify(TERMS.map(({ id, term, group, def }) => ({ id, term, group, def }))));

// councils and MPs for the sitemap (and share images): live from the feed, or the local copy when offline
const slug = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const FEED = (fs.readFileSync("wrangler.toml", "utf8").match(/FEED_URL = "([^"]+)"/) || [])[1];
async function tab(name) {
  try {
    const r = await fetch(FEED + "?tab=" + encodeURIComponent(name));
    const j = await r.json();
    if (Array.isArray(j.items)) return j.items.map((i) => i.fields);
  } catch (e) {}
  try { return JSON.parse(fs.readFileSync(`devdata/${name}.json`, "utf8")).map((i) => i.fields); } catch (e) { return []; }
}
const councils = (await tab("Councils")).filter((c) => c["Council"]);
const mps = (await tab("MP_Dossier_Master")).filter((m) => m["Constituency"]);
console.log("councils:", councils.length, "mps:", mps.length, "glossary:", TERMS.length);

// open data catalogue: every Sheet tab a page reads, grouped by that page (internal tabs left out)
const INTERNAL = /^(Audit_Log|Daily_Number|Site_Search|Site_Updates|MPX_Ids|Get in Touch)$|_Meta$/;
const catalogue = [];
for (const p of pages) {
  if (["/", "/daily-number", "/your-mp", "/404", "/data"].includes(p.route)) continue;
  for (const b of p.blocks) {
    let meta; try { meta = JSON.parse(fs.readFileSync(`src/blocks/${b}.meta.json`, "utf8")); } catch (e) { continue; }
    for (const d of meta.dataSources) {
      const t = d.resourceIdentifier && d.resourceIdentifier.sheet;
      if (!t || INTERNAL.test(t) || catalogue.some((c) => c.tab === t)) continue;
      catalogue.push({ tab: t, route: p.route, page: p.title.replace(/\s*\|\s*Civic 10DS$/, "") });
    }
  }
}
fs.writeFileSync("src/data-catalogue.json", JSON.stringify(catalogue));
console.log("open data tabs:", catalogue.length);

// sitemap and robots for search engines (every page except the not-found page)
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync("public/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  [...pages.filter((p) => p.route !== "/404" && !p.bare).map((p) => p.route),
   ...councils.map((c) => "/councils/" + slug(c["Council"])),
   ...mps.map((m) => "/mp/" + slug(m["Constituency"])),
   ...TERMS.map((t) => "/glossary/" + t.id)].map((r) => `  <url><loc>https://www.civic10ds.co.uk${r}</loc><lastmod>${today}</lastmod></url>`).join("\n") + "\n</urlset>\n");
fs.writeFileSync("public/robots.txt", "User-agent: *\nAllow: /\nSitemap: https://www.civic10ds.co.uk/sitemap.xml\n");
console.log("pages:", pages.length);
