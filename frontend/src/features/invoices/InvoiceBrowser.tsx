import { useMemo, useState } from "react";
import { Download, FileText, Plus, Search, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { EmptyState, Money } from "@/components/app/primitives";
import type { StoredInvoice } from "@/app/ledger";
import RecordList from "./RecordList";

type Filter = "all" | "income" | "expense" | "draft";
const filters: Array<[Filter, string]> = [["all", "Todos"], ["income", "Ingresos"], ["expense", "Gastos"], ["draft", "Por revisar"]];
const matches = (item: StoredInvoice, filter: Filter) => filter === "all" || item.kind === filter || item.status === filter;

/** The quarter's records: search, filter, totals for what is shown, grouped by month. */
export default function InvoiceBrowser({ items, year, quarter, onOpen, onNew }: { items: StoredInvoice[]; year: number; quarter: number; onOpen: (item: StoredInvoice) => void; onNew: () => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((i) => matches(i, filter) && `${i.party} ${i.number} ${i.nif}`.toLowerCase().includes(query));
  }, [items, filter, search]);
  const totals = shown.reduce(
    (t, i) => (i.kind === "income" ? { ...t, income: t.income + i.total } : { ...t, expense: t.expense + i.total }),
    { income: 0, expense: 0 },
  );

  if (!items.length)
    return (
      <EmptyState icon={FileText} title="Aquí empieza tu registro" action={<Button variant="outline" onClick={onNew}><Plus data-icon="inline-start" aria-hidden="true" />Añadir un documento</Button>}>
        No hay facturas ni gastos en el {quarter}.º trimestre de {year}. Sube una foto o un PDF y revisa sus datos.
      </EmptyState>
    );

  return (
    <section aria-label={`Registros del ${quarter}.º trimestre de ${year}`} className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" aria-label="Buscar facturas" placeholder="Buscar por tercero, número o NIF" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        <ToggleGroup
          type="single"
          value={filter}
          onValueChange={(value) => value && setFilter(value as Filter)}
          aria-label="Filtrar documentos"
          spacing={0}
          className="w-full overflow-x-auto rounded-lg bg-muted p-0.5 [scrollbar-width:none] sm:w-auto"
        >
          {filters.map(([value, label]) => {
            const count = items.filter((i) => matches(i, value)).length;
            return (
              <ToggleGroupItem key={value} value={value} aria-label={label} className="h-9 flex-1 gap-1.5 whitespace-nowrap rounded-md px-3 text-sm data-[state=on]:bg-card data-[state=on]:shadow-sm sm:flex-none">
                {label}
                <span className="tabular text-xs text-muted-foreground" aria-hidden="true">{count}</span>
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
      </div>

      {shown.length ? (
        <>
          <p className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-sm text-muted-foreground" aria-live="polite">
            <span>{shown.length === 1 ? "1 registro" : `${shown.length} registros`}</span>
            {totals.income > 0 && <span>Ingresos <Money value={totals.income} className="font-semibold text-income" /></span>}
            {totals.expense > 0 && <span>Gastos <Money value={totals.expense} className="font-semibold text-expense" /></span>}
          </p>
          <RecordList items={shown} onOpen={onOpen} groupByMonth />
        </>
      ) : (
        <EmptyState icon={SearchX} title="No hay coincidencias">Prueba con otra búsqueda o cambia el filtro.</EmptyState>
      )}

      <div>
        <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
          <a href={`/api/export?year=${year}&quarter=${quarter}`}>
            <Download data-icon="inline-start" aria-hidden="true" /> Exportar CSV del trimestre
          </a>
        </Button>
      </div>
    </section>
  );
}
