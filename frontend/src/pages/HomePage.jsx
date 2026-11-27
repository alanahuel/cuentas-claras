import React from "react";
import { useNavigate } from "react-router";
import { ArrowRight, Check, FileText, ShieldCheck, Upload } from "lucide-react";
import { Button } from "../components/ui";
import { money } from "../lib/format";
import { useLedger } from "../app/ledger";
import { paths } from "../app/routes";
import FinancialDashboard from "../features/home/FinancialDashboard";
import SavingsTracker from "../features/home/SavingsTracker";
import InvoiceTable from "../features/invoices/InvoiceTable";

export default function HomePage() {
  const go = useNavigate();
  const { periodSummary: summary, periodInvoices, period, reload, online, openEditor } = useLedger();
  const { year, quarter } = period;
  if (!summary) return null;
  return (
    <>
    <section className={`next-step ${summary.pending ? "has-pending" : ""}`} aria-label="Siguiente paso">
      <div className="step-icon" aria-hidden="true">
        {summary.pending ? <FileText size={24} /> : <Check size={24} />}
      </div>
      <div>
        <h2>
          {summary.pending
            ? `${summary.pending} ${summary.pending === 1 ? "documento por revisar" : "documentos por revisar"}`
            : "Todo revisado"}
        </h2>
        <p>
          {summary.pending
            ? "Comprueba los datos extraídos antes de incorporarlos a tus cuentas. Hasta entonces no cuentan en tus impuestos."
            : "Sube una foto o un PDF de tu próxima factura y revisa su información desde aquí."}
        </p>
      </div>
      <Button
        className={summary.pending ? "primary" : ""}
        icon={summary.pending ? undefined : Upload}
        iconEnd={summary.pending ? ArrowRight : undefined}
        onClick={() =>
          summary.pending
            ? go(paths.pending)
            : openEditor({ upload: true })
        }
      >
        {summary.pending
          ? "Revisar documentos"
          : "Subir una factura"}
      </Button>
    </section>
    <FinancialDashboard summary={summary} year={year} quarter={quarter} reload={reload} online={online}>
      <div className="tax-preview">
        <h2>Previsión de impuestos<span className="tax-period">{quarter}.º trimestre · {year}</span></h2>
        <div className="tax-number">
          {summary.reserve_complete
            ? money(summary.tax_reserve)
            : summary.vat_reserve !== null ||
                summary.irpf_reserve !== null
              ? money(summary.known_reserve)
              : "Por configurar"}
        </div>
        <p>
          {summary.reserve_complete
            ? "Objetivo de reserva para este trimestre"
            : "Previsión parcial · faltan datos fiscales"}
        </p>
        <dl className="reserve-breakdown">
          <div>
            <dt>IVA a ingresar</dt>
            <dd>
              {summary.vat_reserve === null
                ? "Por configurar"
                : money(summary.vat_reserve)}
            </dd>
          </div>
          <div>
            <dt>IRPF · pago fraccionado</dt>
            <dd>
              {summary.irpf_reserve === null
                ? "Por configurar"
                : summary.irpf_required === "no"
                  ? "Exoneración indicada"
                  : money(summary.irpf_reserve)}
            </dd>
          </div>
        </dl>
        <button
          className="text-button"
          onClick={() =>
            go(summary.reserve_complete ? paths.tax : paths.account)
          }
        >
          {summary.reserve_complete
            ? "Ver el detalle"
            : "Completar perfil fiscal"}
          <ArrowRight size={17} />
        </button>
        <small>
          Estimación de IVA y pago fraccionado de IRPF. No incluye
          la Renta anual ni otras obligaciones. Los saldos negativos
          de IVA no reducen la reserva de IRPF.
        </small>
      </div>
    </FinancialDashboard>
    <SavingsTracker
      key={`${year}-${quarter}`}
      summary={summary}
      year={year}
      quarter={quarter}
      reload={reload}
      online={online}
    />
    <section className="recent-records">
      <div className="section-label">
        <h2>Últimos movimientos</h2>
        <button
          className="text-button"
          onClick={() => go(paths.invoices)}
        >
          Ver todos <ArrowRight size={16} />
        </button>
      </div>
      <InvoiceTable
        items={periodInvoices.slice(0, 6)}
        onEdit={openEditor}
        onNew={() => openEditor({})}
      />
    </section>
    <div className="footnote">
      <ShieldCheck size={16} />
      <p>
        Solo los registros revisados actualizan tus estimaciones. Tú
        decides qué entra en tus cuentas.
      </p>
    </div>
    </>
  );
}
