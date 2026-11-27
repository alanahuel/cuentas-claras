import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, FileText, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, Notice, SectionHeader } from "@/components/app/primitives";
import { useLedger } from "@/app/ledger";
import { paths } from "@/app/routes";
import ReserveCard from "@/features/home/ReserveCard";
import PeriodFigures from "@/features/home/PeriodFigures";
import AnnualChart from "@/features/home/AnnualChart";
import TaxPaymentsSheet from "@/features/home/TaxPaymentsSheet";
import RecordList from "@/features/invoices/RecordList";
import type { MonthRow } from "@/features/home/yearData";

export default function HomePage() {
  const { periodSummary: summary, periodInvoices, period, reload, online, openEditor } = useLedger();
  const [paymentsOpen, setPaymentsOpen] = useState(false);
  if (!summary) return <HomeSkeleton />;
  const { year, quarter } = period;
  const months = summary.months as MonthRow[];
  const pending = summary.pending;
  const recent = periodInvoices.slice(0, 5);

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <ReserveCard key={`${year}-${quarter}`} summary={summary} online={online} reload={reload} />

        <div className="flex flex-col gap-5 sm:gap-6">
          {pending > 0 ? (
            <Notice
              tone="warning"
              action={
                <Button asChild size="sm">
                  <Link to={paths.pending}>
                    Revisar documentos <ArrowRight data-icon="inline-end" aria-hidden="true" />
                  </Link>
                </Button>
              }
            >
              <p className="font-semibold text-foreground">{pending === 1 ? "1 documento por revisar" : `${pending} documentos por revisar`}</p>
              <p className="text-muted-foreground">No cuentan en tus impuestos hasta que los confirmes.</p>
            </Notice>
          ) : (
            <Notice
              tone="info"
              action={
                <Button size="sm" variant="outline" onClick={() => openEditor({ upload: true })}>
                  <Upload data-icon="inline-start" aria-hidden="true" /> Subir una factura
                </Button>
              }
            >
              <p className="font-semibold">Todo revisado</p>
              <p className="text-muted-foreground">Sube una foto o un PDF de tu próxima factura.</p>
            </Notice>
          )}
          <PeriodFigures rows={months} year={year} quarter={quarter} onRecordPayments={() => setPaymentsOpen(true)} />
        </div>
      </div>

      <section aria-labelledby="recent-title" className="flex flex-col gap-3">
        <SectionHeader
          id="recent-title"
          title="Últimos movimientos"
          description={`T${quarter} ${year}`}
          action={
            recent.length > 0 && (
              <Button asChild variant="ghost" size="sm" className="text-primary">
                <Link to={paths.invoices}>
                  Ver todos <ArrowRight data-icon="inline-end" aria-hidden="true" />
                </Link>
              </Button>
            )
          }
        />
        {recent.length ? (
          <RecordList items={recent} onOpen={openEditor} />
        ) : (
          <EmptyState
            icon={FileText}
            title="Aquí empieza tu registro"
            action={
              <Button variant="outline" onClick={() => openEditor({})}>
                Añadir un documento
              </Button>
            }
          >
            Añade una factura o un gasto de este trimestre y aparecerá aquí para revisarlo.
          </EmptyState>
        )}
      </section>

      <AnnualChart key={`${year}-${quarter}`} rows={months} year={year} quarter={quarter} />

      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        Solo los registros revisados cuentan en tus estimaciones. Tú decides qué entra en tus cuentas.
      </p>

      {paymentsOpen && (
        <TaxPaymentsSheet
          open={paymentsOpen}
          onOpenChange={setPaymentsOpen}
          rows={months}
          year={year}
          initialMonth={quarter * 3}
          online={online}
          reload={reload}
        />
      )}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Cargando tu trimestre">
      <Skeleton className="h-64 rounded-2xl" />
      <Skeleton className="h-20 rounded-xl" />
      <Skeleton className="h-48 rounded-2xl" />
    </div>
  );
}
