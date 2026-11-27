import { useId } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/components/app/primitives";
import { cn } from "@/lib/utils";
import type { StoredInvoice } from "@/app/ledger";

const shortDate = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" });
const monthTitle = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" });

/**
 * Tappable rows: counterparty, number, date and total; drafts are flagged
 * "Por revisar". The row's accessible name is the counterparty and the rest
 * is its description. With `groupByMonth`, rows are split under month titles.
 */
export default function RecordList({ items, onOpen, groupByMonth = false, className }: { items: StoredInvoice[]; onOpen: (item: StoredInvoice) => void; groupByMonth?: boolean; className?: string }) {
  if (!groupByMonth) return <Rows items={items} onOpen={onOpen} className={className} />;
  const groups = new Map<string, StoredInvoice[]>();
  for (const item of items) {
    const key = item.date.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return (
    <div className={cn("flex flex-col gap-5", className)}>
      {[...groups.entries()].map(([key, rows]) => {
        const title = monthTitle.format(new Date(key + "-15T12:00:00"));
        return (
          <section key={key} aria-label={title}>
            <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
            <Rows items={rows} onOpen={onOpen} />
          </section>
        );
      })}
    </div>
  );
}

function Rows({ items, onOpen, className }: { items: StoredInvoice[]; onOpen: (item: StoredInvoice) => void; className?: string }) {
  return (
    <ul className={cn("divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card", className)}>
      {items.map((item) => <Row key={item.id} item={item} onOpen={onOpen} />)}
    </ul>
  );
}

function Row({ item, onOpen }: { item: StoredInvoice; onOpen: (item: StoredInvoice) => void }) {
  const id = useId();
  const income = item.kind === "income";
  const draft = item.status === "draft";
  const Icon = income ? ArrowDownLeft : ArrowUpRight;
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(item)}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-meta ${id}-total`}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
      >
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", income ? "bg-success-soft text-income" : "bg-destructive/10 text-expense")} aria-hidden="true">
          <Icon className="size-4.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span id={`${id}-name`} className="block truncate font-medium">{item.party || "Tercero por completar"}</span>
          <span id={`${id}-meta`} className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="sr-only">{income ? "Ingreso" : "Gasto"} ·</span>
            <span className="truncate">{item.number || "Sin número"}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={item.date} className="shrink-0">{shortDate.format(new Date(item.date + "T12:00:00"))}</time>
            {item.category && <span className="hidden truncate sm:inline">· {item.category}</span>}
          </span>
        </span>
        <span id={`${id}-total`} className="flex shrink-0 flex-col items-end gap-1">
          <Money value={item.total} className="font-semibold" />
          {draft ? (
            <Badge variant="outline" className="border-warning/30 bg-warning-soft text-warning">Por revisar</Badge>
          ) : (
            <span className="sr-only">Revisado</span>
          )}
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    </li>
  );
}
