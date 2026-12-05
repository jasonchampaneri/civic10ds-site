import React from "react";
import type { Navigation } from "@/lib/editable-settings";
/** A link built from a navigation setting. Used with <Button asChild>. */
export const NavigationAction = React.forwardRef<HTMLAnchorElement, { navigation: Navigation; children?: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>>(
  ({ navigation, children, ...rest }, ref) => {
    const tab = navigation.openIn === "TAB" && navigation.action !== "OPEN_PAGE";
    return <a ref={ref} href={navigation.destination} {...(tab ? { target: "_blank", rel: "noopener noreferrer" } : {})} {...rest}>{children}</a>;
  });
export function navigate(n: Navigation) { if (n.openIn === "TAB") window.open(n.destination, "_blank", "noopener"); else window.location.href = n.destination; }
