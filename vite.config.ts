import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";

// every pages/**/index.html is its own entry
function htmlInputs(dir: string, out: Record<string, string> = {}) {
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) htmlInputs(p, out);
    else if (f === "index.html") out[path.relative("pages", path.dirname(p)) || "home"] = path.resolve(p);
  }
  return out;
}
export default defineConfig({
  root: "pages",
  publicDir: path.resolve("public"),
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve("src") } },
  build: { outDir: path.resolve("dist"), emptyOutDir: true, rollupOptions: { input: htmlInputs("pages") } },
  server: { fs: { allow: [path.resolve(".")] } },
});
