// Writes one HTML file and one entry script per page from src/pages.config.json, so every page is its own
// static file with its own title, description and share card (good for Google and link previews).
import fs from "node:fs";
const pages = JSON.parse(fs.readFileSync("src/pages.config.json", "utf8"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
fs.rmSync("pages", { recursive: true, force: true }); fs.rmSync("src/entries", { recursive: true, force: true });
fs.mkdirSync("src/entries", { recursive: true });
const head = fs.readFileSync("src/head.html", "utf8");
for (const p of pages) {
  const slug = p.route === "/" ? "home" : p.route.replace(/^\//, "").replace(/[^a-z0-9-]/gi, "-");
  const imports = p.blocks.map((b, i) => `import B${i} from "@/blocks/${b}";\nimport M${i} from "@/blocks/${b}.meta.json";`).join("\n");
  const body = p.blocks.map((b, i) => `      <BlockHost name="${b}" meta={M${i} as any} Block={B${i}} />`).join("\n");
  fs.writeFileSync(`src/entries/${slug}.tsx`, `import "@/index.css";\nimport { createRoot } from "react-dom/client";\nimport { Header, Footer } from "@/shell/Shell";\nimport { BlockHost } from "@/BlockHost";\n${imports}\n\ncreateRoot(document.getElementById("root")!).render(\n  <>\n    <Header />\n    <main>\n${body}\n    </main>\n    <Footer />\n  </>\n);\n`);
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
${p.image ? `<meta property="og:image" content="${esc(p.image)}">\n<meta name="twitter:card" content="summary_large_image">` : `<meta name="twitter:card" content="summary">`}
${head}
</head>
<body>
<div id="root"></div>
<script type="module" src="../src/entries/${slug}.tsx"></script>
</body>
</html>
`);
}
// sitemap and robots for search engines (every page except the not-found page)
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync("public/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  pages.filter((p) => p.route !== "/404").map((p) => `  <url><loc>https://www.civic10ds.co.uk${p.route}</loc><lastmod>${today}</lastmod></url>`).join("\n") + "\n</urlset>\n");
fs.writeFileSync("public/robots.txt", "User-agent: *\nAllow: /\nSitemap: https://www.civic10ds.co.uk/sitemap.xml\n");
console.log("pages:", pages.length);
