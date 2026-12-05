import { cn } from "@/lib/utils";
const d = (base: string, slot: string) => ({ className, ...p }: React.ComponentProps<"div">) => <div data-slot={slot} className={cn(base, className)} {...p} />;
export const Card = d("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", "card");
export const CardHeader = d("grid auto-rows-min items-start gap-1.5 px-6", "card-header");
export const CardTitle = d("leading-none font-semibold", "card-title");
export const CardDescription = d("text-muted-foreground text-sm", "card-description");
export const CardContent = d("px-6", "card-content");
export const CardFooter = d("flex items-center px-6", "card-footer");
export const CardAction = d("col-start-2 row-span-2 row-start-1 self-start justify-self-end", "card-action");
