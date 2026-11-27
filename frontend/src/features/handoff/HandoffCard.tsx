import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Card used for each thing you hand over to your accountant. */
export default function HandoffCard({ icon: Icon, title, description, footnote, children, className, titleId }: {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  footnote?: ReactNode;
  children: ReactNode;
  className?: string;
  titleId?: string;
}) {
  return (
    <section aria-labelledby={titleId} aria-label={titleId ? undefined : title} className={cn("flex flex-col gap-4 rounded-2xl border border-border bg-card p-5", className)}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary" aria-hidden="true">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <h3 id={titleId} className="text-base font-semibold tracking-tight">{title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
      {footnote && <p className="text-xs text-muted-foreground">{footnote}</p>}
    </section>
  );
}
