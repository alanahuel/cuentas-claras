import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Money, SectionHeader, Stat } from "@/components/app/primitives";
import { quarterRows, sumOf, type MonthRow } from "./yearData";

/** Income, expenses, profit and taxes paid for the quarter or the whole year. */
export default function PeriodFigures({ rows, year, quarter, onRecordPayments }: { rows: MonthRow[]; year: number; quarter: number; onRecordPayments: () => void }) {
  const [scope, setScope] = useState<"quarter" | "year">("quarter");
  const selected = scope === "year" ? rows : quarterRows(rows, quarter);
  const paidMonths = selected.filter((r) => r.payments_recorded).length;
  const profit = sumOf(selected, "profit");
  return (
    <section aria-label="Resumen económico" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <SectionHeader
        title={scope === "year" ? `Resumen de ${year}` : `${quarter}.º trimestre de ${year}`}
        action={
          <ToggleGroup
            type="single"
            value={scope}
            onValueChange={(value) => value && setScope(value as "quarter" | "year")}
            aria-label="Periodo del resumen"
            spacing={0}
            className="rounded-lg bg-muted p-0.5"
          >
            <ToggleGroupItem value="quarter" className="h-9 rounded-md px-3 text-sm data-[state=on]:bg-card data-[state=on]:shadow-sm">Trimestre</ToggleGroupItem>
            <ToggleGroupItem value="year" className="h-9 rounded-md px-3 text-sm data-[state=on]:bg-card data-[state=on]:shadow-sm">Año completo</ToggleGroupItem>
          </ToggleGroup>
        }
      />
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5">
        <Stat label="Ingresos" value={<Money value={sumOf(selected, "income")} />} hint="Facturado sin IVA" tone="income" />
        <Stat label="Gastos" value={<Money value={sumOf(selected, "expenses")} />} hint="Bases de gastos revisados" tone="expense" />
        <Stat label="Beneficio antes de impuestos" value={<Money value={profit} />} hint="Ingresos − gastos, sin IVA" />
        <Stat
          label="Impuestos pagados"
          value={paidMonths ? <Money value={sumOf(selected, "tax_paid")} /> : "Sin registrar"}
          tone={paidMonths ? "default" : "muted"}
          hint={
            <>
              {paidMonths ? `${paidMonths} de ${selected.length} meses registrados` : "Añade los pagos de tus justificantes"}
              <Button variant="link" className="mt-0.5 block h-auto p-0 text-xs" onClick={onRecordPayments}>
                Registrar pagos
              </Button>
            </>
          }
        />
      </dl>
      <p className="mt-5 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
        Solo documentos revisados, por fecha de factura. El beneficio no incluye ajustes fiscales ni es el saldo del banco.
      </p>
    </section>
  );
}
