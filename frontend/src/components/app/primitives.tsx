import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, Info, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { money } from "@/lib/format";

/** An amount in cents, always with tabular figures so columns line up. */
export function Money({ value, className, ...props }: { value: number | null | undefined } & ComponentProps<"span">) {
  return (
    <span className={cn("tabular whitespace-nowrap", className)} {...props}>
      {money(value)}
    </span>
  );
}

/** A section title with an optional trailing action (e.g. "Ver todos"). */
export function SectionHeader({ title, description, action, id, className }: { title: string; description?: ReactNode; action?: ReactNode; id?: string; className?: string }) {
  return (
    <div className={cn("flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 id={id} className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** A labelled figure. `tone` colours the value for income/expense. */
export function Stat({ label, value, hint, tone = "default", className }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "default" | "income" | "expense" | "muted"; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-[0.8rem] text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "mt-1 text-xl font-semibold tracking-tight tabular",
          tone === "income" && "text-income",
          tone === "expense" && "text-expense",
          tone === "muted" && "text-muted-foreground",
        )}
      >
        {value}
      </dd>
      {hint && <p className="mt-1 text-xs leading-snug text-muted-foreground">{hint}</p>}
    </div>
  );
}

const noticeStyles = {
  info: { box: "border-border bg-card", icon: Info, iconClass: "text-primary" },
  warning: { box: "border-warning/25 bg-warning-soft", icon: AlertTriangle, iconClass: "text-warning" },
  offline: { box: "border-border bg-secondary", icon: WifiOff, iconClass: "text-muted-foreground" },
  error: { box: "border-destructive/30 bg-destructive/5", icon: AlertTriangle, iconClass: "text-destructive" },
} satisfies Record<string, { box: string; icon: LucideIcon; iconClass: string }>;

/** A full-width status message with an optional action button. */
export function Notice({ tone = "info", children, action, role, className }: { tone?: keyof typeof noticeStyles; children: ReactNode; action?: ReactNode; role?: "status" | "alert"; className?: string }) {
  const style = noticeStyles[tone];
  const Icon = style.icon;
  return (
    <div role={role ?? (tone === "error" ? "alert" : undefined)} className={cn("flex flex-col gap-3 rounded-xl border p-3.5 text-sm sm:flex-row sm:items-center", style.box, className)}>
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <Icon className={cn("mt-0.5 size-4.5 shrink-0", style.iconClass)} aria-hidden="true" />
        <div className="min-w-0 leading-relaxed">{children}</div>
      </div>
      {action && <div className="shrink-0 sm:ml-auto">{action}</div>}
    </div>
  );
}

/** Placeholder for a list or section with nothing in it yet. */
export function EmptyState({ icon: Icon, title, children, action, className }: { icon?: LucideIcon; title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card/60 px-5 py-8 text-center", className)}>
      {Icon && <Icon className="mb-1 size-7 text-muted-foreground" aria-hidden="true" />}
      <h3 className="text-base font-semibold">{title}</h3>
      {children && <p className="max-w-sm text-sm text-muted-foreground">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
