import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

/**
 * Amount in euros as text: the mobile keypad shows decimals and both "12,50"
 * and "12.50" are accepted. Parse with `cents()` from lib/format.
 */
export function MoneyInput({ className, ...props }: Omit<ComponentProps<typeof Input>, "type" | "inputMode">) {
  return (
    <div className="relative">
      <Input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        pattern="[0-9]+([.,][0-9]{0,2})?"
        className={cn("pr-8 text-right tabular", className)}
        {...props}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground" aria-hidden="true">€</span>
    </div>
  );
}
