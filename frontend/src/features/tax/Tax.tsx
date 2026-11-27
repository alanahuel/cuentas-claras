import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowRight, ExternalLink, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/app/FormField";
import { MoneyInput } from "@/components/app/MoneyInput";
import { Money, Notice } from "@/components/app/primitives";
import { api } from "@/lib/api";
import { cents, decimal } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { paths } from "@/app/routes";
import type { Account, Summary } from "@/app/ledger";

type AdjustmentKey = "box05" | "negative_prior" | "extra_expenses" | "vat_credit";
interface TaxSummary extends Summary {
  output_vat: number; input_vat: number; vat_balance: number; vat_credit_applied: number; vat_credit_remaining: number; vat_estimate: number;
  income: number; expenses: number; difficult_expenses: number; difficult_expenses_rate: number; withheld: number;
  box04: number; box05: number; reduction: number; box15: number; irpf_estimate: number;
  supported: boolean; irpf_required: string; adjustments: Record<AdjustmentKey, number>; adjustments_reviewed: boolean; assumptions: string[];
}

const adjustmentFields: Array<[AdjustmentKey, string, string]> = [
  ["box05", "Casilla 05 del Modelo 130 (€)", "Suma de casillas 07 positivas anteriores menos casillas 16; no es simplemente lo pagado."],
  ["negative_prior", "Negativos anteriores pendientes (€)", "Importe disponible para casilla 15, antes de limitarlo al resultado positivo."],
  ["extra_expenses", "Otros gastos deducibles acumulados (€)", "Amortizaciones y ajustes no incluidos ya en los registros. En simplificada no añadas aquí los gastos de difícil justificación: se calculan solos."],
  ["vat_credit", "IVA a compensar que aplicas (€)", "Introduce solo la compensación procedente que deseas aplicar."],
];

function Line({ label, value, minus = false, strong = false }: { label: ReactNode; value: ReactNode; minus?: boolean; strong?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-2.5", strong && "border-t border-border pt-3.5")}>
      <dt className={cn("text-sm", strong ? "font-semibold text-foreground" : "text-muted-foreground")}>{label}</dt>
      <dd className={cn("shrink-0 tabular", strong ? "text-lg font-semibold" : "text-sm font-medium")}>
        {minus && <span aria-hidden="true">− </span>}
        {minus && <span className="sr-only">menos </span>}
        {value}
      </dd>
    </div>
  );
}

/** VAT (303) and IRPF (130) estimates for the period, with the expert adjustments folded away. */
export default function Tax({ summary, user, year, quarter, reload }: { summary: Summary; user: Account; year: number; quarter: number; reload: () => Promise<void> }) {
  const s = summary as TaxSummary;
  const [values, setValues] = useState<Record<AdjustmentKey, string>>(() => ({
    box05: decimal(s.adjustments.box05),
    negative_prior: decimal(s.adjustments.negative_prior),
    extra_expenses: decimal(s.adjustments.extra_expenses),
    vat_credit: decimal(s.adjustments.vat_credit),
  }));
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAsyncAction();
  const vatConfigured = user.profile.vat_regime === "general";
  const irpf = s.supported && s.irpf_required === "yes";

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    const ok = await run(async () => {
      const body = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, cents(value)]));
      await api(`/adjustments/${year}/${quarter}`, { method: "PUT", body: JSON.stringify(body) });
      await reload();
    });
    setSaved(ok);
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <section aria-label="Resultado orientativo del trimestre" className="grid grid-cols-2 gap-3">
        {[
          ["IVA · 303", vatConfigured ? <Money value={s.vat_estimate} /> : "Sin configurar", `Operaciones del ${quarter}.º trimestre`],
          ["IRPF · 130", irpf ? <Money value={s.irpf_estimate} /> : s.irpf_required === "no" ? "Exonerado" : "Por revisar", "Acumulado desde enero"],
        ].map(([label, value, hint]) => (
          <div key={String(label)} className="rounded-2xl bg-primary p-4 text-primary-foreground sm:p-5">
            <p className="text-xs text-primary-foreground/75 sm:text-sm">{label}</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular sm:text-3xl">{value}</p>
            <p className="mt-1 text-xs text-primary-foreground/70">{hint}</p>
          </div>
        ))}
      </section>

      <Notice tone="info">Estimación orientativa. Revisa los registros y ajustes con tu gestor antes de presentar; esta app no envía declaraciones a Hacienda.</Notice>

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <section aria-labelledby="vat-title" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h2 id="vat-title" className="text-base font-semibold">IVA · Modelo 303</h2>
          <p className="text-sm text-muted-foreground">Operaciones del {quarter}.º trimestre</p>
          <dl className="mt-3 divide-y divide-border/60">
            <Line label="IVA repercutido" value={<Money value={s.output_vat} />} />
            <Line label="IVA soportado deducible" value={<Money value={s.input_vat} />} minus />
            <Line label="Saldo registrado" value={<Money value={s.vat_balance} />} />
            <Line label="Compensación indicada" value={<Money value={s.vat_credit_applied} />} minus />
            <Line strong label="Resultado orientativo" value={vatConfigured ? <Money value={s.vat_estimate} /> : "Sin configurar"} />
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Un saldo negativo no pide la devolución automáticamente. No incluye operaciones especiales. Compensación previa sin aplicar: <Money value={s.vat_credit_remaining} />.
          </p>
        </section>

        <section aria-labelledby="irpf-title" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h2 id="irpf-title" className="text-base font-semibold">IRPF · Modelo 130</h2>
          <p className="text-sm text-muted-foreground">Acumulado desde el 1 de enero</p>
          <dl className="mt-3 divide-y divide-border/60">
            <Line label="Ingresos computados" value={<Money value={s.income} />} />
            <Line label="Gastos deducibles registrados" value={<Money value={s.expenses} />} minus />
            <Line label="Otros gastos / amortización" value={<Money value={s.adjustments.extra_expenses} />} minus />
            {s.difficult_expenses_rate > 0 && (
              <Line label={`Difícil justificación · ${s.difficult_expenses_rate} % (máx. 2.000 €/año)`} value={<Money value={s.difficult_expenses} />} minus />
            )}
            <Line label="Retenciones soportadas" value={<Money value={s.withheld} />} minus />
            {irpf && (
              <>
                <Line label="20 % del rendimiento positivo" value={<Money value={s.box04} />} />
                <Line label="Casilla 05" value={<Money value={s.box05} />} minus />
                <Line label="Minoración" value={<Money value={s.reduction} />} minus />
                <Line label="Negativos anteriores aplicados" value={<Money value={s.box15} />} minus />
              </>
            )}
            <Line strong label="Resultado orientativo" value={irpf ? <Money value={s.irpf_estimate} /> : s.irpf_required === "no" ? "Exoneración indicada" : "Por revisar"} />
          </dl>
          {!irpf && (
            <Button asChild variant="link" className="mt-2 h-11 px-0">
              <Link to={paths.account}>
                Revisar perfil fiscal <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Link>
            </Button>
          )}
        </section>
      </div>

      <details className="group rounded-2xl border border-border bg-card">
        <summary className="flex min-h-14 cursor-pointer items-center gap-3 px-5 sm:px-6">
          <SlidersHorizontal className="size-4.5 text-muted-foreground" aria-hidden="true" />
          <span className="font-semibold">Ajustes del periodo</span>
          <Badge variant="outline" className={cn("ml-auto", s.adjustments_reviewed ? "border-income/25 bg-success-soft text-income" : "border-warning/30 bg-warning-soft text-warning")}>
            {s.adjustments_reviewed ? "Revisados" : "Sin revisar"}
          </Badge>
        </summary>
        <form onSubmit={save} className="flex flex-col gap-4 border-t border-border p-5 sm:p-6">
          <p className="text-sm text-muted-foreground">
            Casilla 05, negativos anteriores, gastos no registrados y compensación de IVA. No se arrastran solos de declaraciones anteriores: revísalos cada trimestre con tu gestor.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {adjustmentFields.map(([key, label, hint]) => (
              <FormField key={key} label={label} hint={hint}>
                {(props) => <MoneyInput {...props} value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />}
              </FormField>
            ))}
          </div>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy}>{busy ? "Guardando…" : "Guardar ajustes revisados"}</Button>
            {saved && <p role="status" className="text-sm font-medium text-income">Ajustes guardados.</p>}
          </div>
        </form>
      </details>

      <details className="rounded-2xl border border-border bg-card text-sm">
        <summary className="flex min-h-12 cursor-pointer items-center px-5 font-medium text-muted-foreground sm:px-6">Alcance y fuentes del cálculo</summary>
        <div className="flex flex-col gap-3 border-t border-border p-5 sm:p-6">
          <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
            {s.assumptions.map((a) => <li key={a}>{a}</li>)}
          </ul>
          <a
            href="https://sede.agenciatributaria.gob.es/Sede/impuestos-tasas/impuesto-sobre-renta-personas-fisicas/modelo-130-irpf______esionales-estimacion-directa-fraccionado_/instrucciones.html"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
          >
            Consultar instrucciones oficiales del Modelo 130 <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </details>
    </div>
  );
}
