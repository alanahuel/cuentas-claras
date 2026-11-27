import { useId, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface ControlProps { id: string; "aria-describedby"?: string }

/** Label + control + optional hint, wired with id and aria-describedby. */
export function FormField({ label, hint, className, children }: { label: string; hint?: ReactNode; className?: string; children: (props: ControlProps) => ReactNode }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id} className="text-sm">{label}</Label>
      {children({ id, "aria-describedby": hintId })}
      {hint && <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Native select styled like the inputs (keeps the platform picker on phones). */
export const selectClass = "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-base sm:h-10";
