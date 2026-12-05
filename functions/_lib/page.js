// Serves one of the built pages under a new address with its own title, description, share card and a short
// intro line in the HTML itself (so search engines and link previews see the right content before any script runs).
export const slug = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function rows(request, tab) {
  const r = await fetch(new URL("/api/data/" + encodeURIComponent(tab) + ".json", request.url));
  if (!r.ok) return [];
  return (await r.json()).map((it) => it.fields);
}

export async function servePage({ request, env, base, title, description, path, preset, crumbs, intro, image }) {
  const res = await env.ASSETS.fetch(new URL(base, request.url));
  const url = "https://www.civic10ds.co.uk" + path;
  const img = image ? new URL(image, "https://www.civic10ds.co.uk").toString() : null;
  const set = (attr, value) => ({ element(e) { e.setAttribute(attr, value); } });
  const crumbHtml = crumbs.map((c, i) => (c.href ? `<a href="${esc(c.href)}" style="color:#0B5D3B;text-decoration:none">${esc(c.label)}</a>` : `<span>${esc(c.label)}</span>`)).join(' <span aria-hidden="true">›</span> ');
  return new HTMLRewriter()
    .on("title", { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', set("content", description))
    .on('meta[property="og:title"]', set("content", title))
    .on('meta[property="og:description"]', set("content", description))
    .on('meta[property="og:url"]', set("content", url))
    .on('link[rel="canonical"]', set("href", url))
    .on('meta[name="twitter:card"]', set("content", img ? "summary_large_image" : "summary"))
    .on("head", {
      element(e) {
        e.append(`<script>window.__c10q=${JSON.stringify(preset || {}).replace(/</g, "\\u003c")};window.__c10meta=${JSON.stringify({ crumbs, intro }).replace(/</g, "\\u003c")};</script>`, { html: true });
        if (img) e.append(`<meta property="og:image" content="${esc(img)}"><meta name="twitter:image" content="${esc(img)}">`, { html: true });
      },
    })
    .on("#root", {
      // inside #root: shown as-is before the page script runs (search engines, link previews), then the page
      // replaces it and draws the breadcrumb under the header from window.__c10meta
      element(e) {
        e.prepend(`<nav aria-label="Breadcrumb" style="max-width:1140px;margin:0 auto;padding:12px 16px 0;font:500 13px/1.5 Inter,system-ui,sans-serif;color:#4B4F4D">${crumbHtml}<p style="margin:4px 0 0;font-weight:400">${esc(intro)}</p></nav>`, { html: true });
      },
    })
    .transform(new Response(res.body, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } }));
}
