import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A titled card for settings and information sections. */
export function Panel({ title, description, children, tone = "default", className, testId }: {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  tone?: "default" | "danger";
  className?: string;
  testId?: string;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      data-testid={testId}
      className={cn("flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6", tone === "danger" ? "border-destructive/25" : "border-border", className)}
    >
      <div>
        <h2 id={id} className={cn("text-base font-semibold tracking-tight", tone === "danger" && "text-destructive")}>{title}</h2>
        {description && <div className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</div>}
      </div>
      {children}
    </section>
  );
}
