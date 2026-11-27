import { useEffect, useRef, useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Money, SectionHeader } from "@/components/app/primitives";
import { cn } from "@/lib/utils";
import { monthNames, type MonthRow } from "./yearData";

type View = "activity" | "profit" | "taxes";
const views: Record<View, { label: string; series: Array<{ key: "income" | "expenses" | "profit" | "tax_paid"; label: string; fill: string }> }> = {
  activity: {
    label: "Ingresos y gastos",
    series: [
      { key: "income", label: "Ingresos", fill: "fill-chart-1" },
      { key: "expenses", label: "Gastos", fill: "fill-chart-2" },
    ],
  },
  profit: { label: "Beneficio", series: [{ key: "profit", label: "Beneficio antes de impuestos", fill: "fill-chart-1" }] },
  taxes: { label: "Impuestos", series: [{ key: "tax_paid", label: "Impuestos pagados registrados", fill: "fill-chart-5" }] },
};
const compact = new Intl.NumberFormat("es-ES", { notation: "compact", maximumFractionDigits: 1 });

/** Twelve months of the selected year; tap a month for its exact figures. */
export default function AnnualChart({ rows, year, quarter }: { rows: MonthRow[]; year: number; quarter: number }) {
  const [view, setView] = useState<View>("activity");
  const [selected, setSelected] = useState(quarter * 3 - 1);
  const months = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Keep the chosen month visible in the scrollable strip on phones.
    const strip = months.current;
    const chip = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (strip && chip) strip.scrollLeft = chip.offsetLeft - strip.clientWidth / 2 + chip.offsetWidth / 2;
  }, [selected]);
  const { series } = views[view];
  const values = rows.flatMap((row) => series.map((s) => row[s.key]));
  const high = Math.max(100, ...values);
  const low = Math.min(0, ...values);
  const W = 600, H = 180, top = 10, bottom = 170;
  const y = (value: number) => bottom - ((value - low) / (high - low)) * (bottom - top);
  const slot = W / 12;
  const row = rows[selected];
  const hasRecords = rows.some((r) => (view === "taxes" ? r.payments_recorded : r.count > 0));

  return (
    <section aria-labelledby="evolution-title" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <SectionHeader id="evolution-title" title="Tu año, mes a mes" description={String(year)} />
      <ToggleGroup
        type="single"
        value={view}
        onValueChange={(value) => value && setView(value as View)}
        aria-label="Datos de la gráfica"
        spacing={0}
        className="mt-4 grid w-full grid-cols-3 rounded-lg bg-muted p-0.5 sm:w-auto sm:inline-grid"
      >
        {(Object.keys(views) as View[]).map((key) => (
          <ToggleGroupItem key={key} value={key} className="h-9 rounded-md px-2 text-[0.8rem] sm:px-3 sm:text-sm data-[state=on]:bg-card data-[state=on]:shadow-sm">
            {views[key].label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <svg className="size-2.5" aria-hidden="true"><rect width="10" height="10" rx="2" className={s.fill} /></svg>
            {s.label}
          </span>
        ))}
      </div>

      <div className="relative mt-3">
        {!hasRecords && (
          <p className="absolute inset-0 z-10 grid place-items-center px-6 text-center text-sm text-muted-foreground">
            {view === "taxes" ? "Aún no has registrado pagos de impuestos este año." : "Tu evolución aparecerá al confirmar documentos de este año."}
          </p>
        )}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={cn("h-44 w-full sm:h-52", !hasRecords && "opacity-30")}
          preserveAspectRatio="none"
          role="img"
          aria-label={`${views[view].series.map((s) => s.label).join(" y ")} por mes de ${year}. Los importes exactos están en el detalle y en la tabla.`}
        >
          {[high, (high + low) / 2, low].map((value, i) => (
            <line key={i} x1="0" x2={W} y1={y(value)} y2={y(value)} className="stroke-border" strokeDasharray={value === 0 ? undefined : "3 4"} vectorEffect="non-scaling-stroke" />
          ))}
          <rect x={selected * slot + 2} y={top - 6} width={slot - 4} height={bottom - top + 8} rx="6" className="fill-accent" />
          {rows.map((r, i) =>
            series.map((s, k) => {
              const width = series.length === 2 ? slot * 0.26 : slot * 0.4;
              const x = i * slot + slot / 2 + (series.length === 2 ? (k === 0 ? -width - 1 : 1) : -width / 2);
              const v = r[s.key];
              return <rect key={`${r.month}-${s.key}`} x={x} y={Math.min(y(0), y(v))} width={width} height={Math.max(Math.abs(y(v) - y(0)), v ? 1.5 : 0)} rx="2" className={v < 0 ? "fill-expense" : s.fill} />;
            }),
          )}
        </svg>
        <div className="pointer-events-none absolute inset-y-0 left-0 flex flex-col justify-between py-1 text-[0.65rem] text-muted-foreground tabular" aria-hidden="true">
          <span>{compact.format(high / 100)} €</span>
          <span>{compact.format(low / 100)} €</span>
        </div>
      </div>

      <div ref={months} role="group" aria-label="Consultar un mes" className="-mx-1 mt-3 flex snap-x gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {monthNames.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-label={`${name} de ${year}`}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
            className={cn(
              "h-9 min-w-11 shrink-0 snap-start rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted",
              selected === i && "bg-foreground text-background hover:bg-foreground",
            )}
          >
            {name.slice(0, 3)}
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-xl bg-muted/60 p-3.5" aria-live="polite" data-testid="month-detail">
        <p className="text-sm font-semibold">{monthNames[selected]}</p>
        <dl className="mt-2 grid gap-1.5">
          {series.map((s) => (
            <div key={s.key} className="flex items-baseline justify-between gap-3 text-sm">
              <dt className="text-muted-foreground">{s.label}</dt>
              <dd className="font-semibold">{view === "taxes" && !row.payments_recorded ? "Sin registrar" : <Money value={row[s.key]} />}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {view === "taxes" ? "Solo pagos que has registrado; un mes sin registrar no significa que no pagaras." : "Meses sin documentos revisados: 0 €. La gráfica muestra registros, no previsiones."}
      </p>

      <details className="group mt-4 border-t border-border pt-3">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary">Ver todos los importes del año</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[32rem] text-sm" data-testid="year-table">
            <caption className="sr-only">Registros de {year} · importes en euros</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Mes</th>
                <th className="py-2 pr-3 text-right font-medium">Ingresos</th>
                <th className="py-2 pr-3 text-right font-medium">Gastos</th>
                <th className="py-2 pr-3 text-right font-medium">Beneficio</th>
                <th className="py-2 text-right font-medium">Impuestos pagados</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.month} className="border-b border-border/60 last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-medium">{monthNames[i]}</th>
                  <td className="py-2 pr-3 text-right"><Money value={r.income} /></td>
                  <td className="py-2 pr-3 text-right"><Money value={r.expenses} /></td>
                  <td className="py-2 pr-3 text-right"><Money value={r.profit} /></td>
                  <td className="py-2 text-right">{r.payments_recorded ? <Money value={r.tax_paid} /> : "Sin registrar"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
