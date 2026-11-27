import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet } from "@/components/app/Sheet";
import { MoneyInput } from "@/components/app/MoneyInput";
import { api } from "@/lib/api";
import { cents, decimal } from "@/lib/format";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { monthNames, type MonthRow } from "./yearData";

const fields = [
  ["vat", "IVA pagado (€)"],
  ["irpf", "IRPF pagado (€)"],
  ["other", "Otros impuestos pagados (€)"],
] as const;
type Key = (typeof fields)[number][0];

function valuesFor(row: MonthRow): Record<Key, string> {
  return {
    vat: row.payments_recorded ? decimal(row.vat_paid) : "",
    irpf: row.payments_recorded ? decimal(row.irpf_paid) : "",
    other: row.payments_recorded ? decimal(row.other_paid) : "",
  };
}

/** Bottom sheet on phones (side panel on desktop) to record what was paid to the tax office each month. */
export default function TaxPaymentsSheet({ open, onOpenChange, rows, year, initialMonth, online, reload }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rows: MonthRow[];
  year: number;
  initialMonth: number;
  online: boolean;
  reload: () => Promise<void>;
}) {
  const [month, setMonth] = useState(initialMonth);
  const [values, setValues] = useState(() => valuesFor(rows[initialMonth - 1]));
  const [notice, setNotice] = useState("");
  const { busy, error, run } = useAsyncAction();

  const selectMonth = (next: number) => {
    setMonth(next);
    setValues(valuesFor(rows[next - 1]));
    setNotice("");
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setNotice("");
    const ok = await run(async () => {
      const body = Object.fromEntries(fields.map(([key]) => [key, cents(values[key])]));
      await api(`/tax-payments/${year}/${month}`, { method: "PUT", body: JSON.stringify(body) });
      await reload();
    });
    if (ok) setNotice(`Pagos de ${monthNames[month - 1].toLowerCase()} guardados.`);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Impuestos pagados"
      description="El total que pagaste a Hacienda cada mes, según tus justificantes. Guardar sustituye los importes de ese mes; usa 0 si no pagaste un concepto."
    >
        <form onSubmit={save} className="flex flex-col gap-4">
          <fieldset disabled={busy} className="flex flex-col gap-4">
            <legend className="sr-only">Pagos de impuestos de {year}</legend>
            <div>
              <Label htmlFor="payment-month" className="mb-1.5 block">Mes del pago · {year}</Label>
              <select
                id="payment-month"
                value={month}
                onChange={(e) => selectMonth(Number(e.target.value))}
                className="h-11 w-full rounded-lg border border-input bg-card px-3 sm:h-10"
              >
                {monthNames.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {fields.map(([key, label]) => (
                <div key={key}>
                  <Label htmlFor={`paid-${key}`} className="mb-1.5 block">{label}</Label>
                  <MoneyInput id={`paid-${key}`} required value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
                </div>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Incluye los ingresos directos a Hacienda. Las retenciones de tus facturas y la cuota de autónomos quedan fuera. Un pago de enero cuenta en enero, aunque corresponda al trimestre anterior. No cambia las estimaciones ni la reserva.
            </p>
          </fieldset>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {notice && <p role="status" className="text-sm font-medium text-income">{notice}</p>}
          <Button type="submit" disabled={busy || !online} className="w-full sm:w-auto sm:self-end">
            {busy ? "Guardando…" : "Guardar pagos del mes"}
          </Button>
        </form>
    </Sheet>
  );
}
