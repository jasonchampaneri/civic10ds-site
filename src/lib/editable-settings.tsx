// Compatibility layer for "@/lib/editable-settings". Softr let text be edited in Studio; here each block's
// current values (copied from Softr) are passed in by the page, and the block's own initialValue is the fallback.
import { createContext, useContext } from "react";

export const BlockSettings = createContext<Record<string, any>>({});
function useValue<T>(name: string, initialValue: T): T {
  const s = useContext(BlockSettings);
  return (name in s ? s[name] : initialValue) as T;
}
type Base<T> = { name: string; label?: string; initialValue: T; required?: boolean };
export const useTextSetting = (o: Base<string>) => useValue(o.name, o.initialValue);
export const useBooleanSetting = (o: Base<boolean>) => useValue(o.name, o.initialValue ?? true);
export const useColorSetting = (o: Base<string>) => useValue(o.name, o.initialValue);
export const useImageSetting = (o: Base<{ src: string; alt: string }>) => useValue(o.name, o.initialValue);
export const useVideoSetting = (o: Base<{ src: string }>) => useValue(o.name, o.initialValue);
export const useVibeCodingBlockIconSetting = (o: Base<{ icon: string }>) => useValue(o.name, o.initialValue);
export type Navigation = { action?: string; destination: string; openIn?: "SELF" | "TAB" | "MODAL" };
export function useNavigationSetting(o: Base<Navigation>): Navigation {
  const v = useValue<Navigation>(o.name, o.initialValue);
  return { openIn: "TAB", ...v, action: v.action || (String(v.destination || "").startsWith("/") ? "OPEN_PAGE" : "OPEN_URL") };
}
