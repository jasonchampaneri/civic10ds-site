// Theme helpers for the Hemicycle look.
// 1. Block code now uses CSS variables such as "var(--c-ink)" for colours. A <canvas> cannot read
//    those, so fillStyle and strokeStyle turn any var(--x) into the colour it stands for right now.
// 2. The Appearance switch: "auto" follows the visitor's device, "dark" and "light" are stored.
const css = () => getComputedStyle(document.documentElement);
function resolve(v: unknown): unknown {
  if (typeof v !== "string" || v.indexOf("var(") < 0) return v;
  return v.replace(/var\((--[\w-]+)\)/g, (_m, name) => css().getPropertyValue(name).trim() || "#000");
}
if (typeof window !== "undefined" && (window as any).CanvasRenderingContext2D && !(window as any).__c10canvas) {
  (window as any).__c10canvas = true;
  const proto = CanvasRenderingContext2D.prototype as any;
  for (const prop of ["fillStyle", "strokeStyle", "shadowColor"]) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    if (d && d.set && d.get) {
      Object.defineProperty(proto, prop, { configurable: true, enumerable: d.enumerable, get: d.get, set(v: unknown) { d.set!.call(this, resolve(v)); } });
    }
  }
  const grad = proto.createLinearGradient;
  if (grad) {
    proto.createLinearGradient = function (...a: number[]) {
      const g = grad.apply(this, a);
      const add = g.addColorStop.bind(g);
      g.addColorStop = (o: number, c: string) => add(o, resolve(c) as string);
      return g;
    };
  }
}

export type ThemeChoice = "auto" | "dark" | "light";
export function getTheme(): ThemeChoice {
  try { const t = localStorage.getItem("c10-theme"); return t === "dark" || t === "light" ? t : "auto"; } catch { return "auto"; }
}
export function setTheme(t: ThemeChoice) {
  try { if (t === "auto") localStorage.removeItem("c10-theme"); else localStorage.setItem("c10-theme", t); } catch {}
  if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t);
}
