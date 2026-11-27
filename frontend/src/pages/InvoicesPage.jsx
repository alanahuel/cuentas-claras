import React from "react";
import { useLedger } from "../app/ledger";
import InvoiceList from "../features/invoices/InvoiceList";
import QuarterPacket from "../features/invoices/QuarterPacket";
import UnattachedDocuments from "../features/invoices/UnattachedDocuments";
import ReportSharing from "../features/handoff/ReportSharing";
import InvoiceChecks from "../features/handoff/InvoiceChecks";

export default function InvoicesPage() {
  const { user, period, periodInvoices, invoices, unattached, online, openEditor, reload } = useLedger();
  const { year, quarter } = period;
  return (
    <>
      {unattached.length > 0 && (
        <UnattachedDocuments key={`unattached-${user.id}`} items={unattached} onOpen={(d) => openEditor({ document_id: d.id, reextract: true })} onDeleted={reload} />
      )}
      <InvoiceList items={periodInvoices} onEdit={openEditor} onNew={() => openEditor({})} year={year} quarter={quarter} />
      <section className="quarter-tools" aria-labelledby="quarter-tools-title">
        <div className="quarter-tools-heading">
          <h2 id="quarter-tools-title">Entregar y comprobar · T{quarter} {year}</h2>
          <p>Lo que llevas a tu gestor: la carpeta del trimestre, un informe para compartir y la comprobación con los originales.</p>
        </div>
        <div className="quarter-tools-grid">
          <QuarterPacket year={year} quarter={quarter} />
          <ReportSharing key={`${year}-${quarter}`} year={year} quarter={quarter} />
        </div>
        <InvoiceChecks key={`invoice-checks-${user.id}`} items={invoices} online={online} onEdit={openEditor} onCorrected={reload} />
      </section>
    </>
  );
}
