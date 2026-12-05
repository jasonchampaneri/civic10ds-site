# Civic 10DS website

The new civic10ds.co.uk, built to run on Cloudflare Pages in place of Softr.

- `src/blocks/` holds each page section, copied from Softr with its settings in a `.meta.json` file.
- `src/pages.config.json` lists the pages, their titles and which sections they show.
- `npm run build` writes the finished site to `dist/`.

Cloudflare Pages settings: build command `npm run build`, output directory `dist`.
