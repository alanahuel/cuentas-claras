import { ArrowDownLeft, ArrowUpRight, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/components/app/primitives";
import { cn } from "@/lib/utils";
import type { StoredInvoice } from "@/app/ledger";

const shortDate = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" });

/** Tappable rows: counterparty, number, date and total. Drafts are flagged "Por revisar". */
export default function RecordList({ items, onOpen, className }: { items: StoredInvoice[]; onOpen: (item: StoredInvoice) => void; className?: string }) {
  return (
    <ul className={cn("divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card", className)}>
      {items.map((item) => {
        const income = item.kind === "income";
        const draft = item.status === "draft";
        const Icon = income ? ArrowDownLeft : ArrowUpRight;
        return (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onOpen(item)}
              className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
            >
              <span
                className={cn("grid size-9 shrink-0 place-items-center rounded-full", income ? "bg-success-soft text-income" : "bg-destructive/10 text-expense")}
                aria-hidden="true"
              >
                <Icon className="size-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.party || "Tercero por completar"}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="truncate">{item.number || "Sin número"}</span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={item.date} className="shrink-0">{shortDate.format(new Date(item.date + "T12:00:00"))}</time>
                  <span className="sr-only">· {income ? "Ingreso" : "Gasto"}</span>
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <Money value={item.total} className={cn("font-semibold", income ? "text-foreground" : "text-foreground")} />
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
      })}
    </ul>
  );
}
