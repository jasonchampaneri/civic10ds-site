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
  const dir = p.route === "/" ? "pages" : `pages${p.route}`;
  fs.mkdirSync(dir, { recursive: true });
  const url = "https://www.civic10ds.co.uk" + p.route;
  fs.writeFileSync(`${dir}/index.html`, `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${url}">
<meta property="og:type" content="website">
${p.image ? `<meta property="og:image" content="${esc(p.image)}">\n<meta name="twitter:card" content="summary_large_image">` : `<meta name="twitter:card" content="summary">`}
${head}
</head>
<body>
<div id="root"></div>
<script type="module" src="${"../".repeat(p.route === "/" ? 1 : p.route.split("/").length)}src/entries/${slug}.tsx"></script>
</body>
</html>
`);
}
console.log("pages:", pages.length);
