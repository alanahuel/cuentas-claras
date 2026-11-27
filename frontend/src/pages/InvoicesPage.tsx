import { useLedger } from "@/app/ledger";
import { SectionHeader } from "@/components/app/primitives";
import InvoiceBrowser from "@/features/invoices/InvoiceBrowser";
import UnattachedDocuments from "@/features/invoices/UnattachedDocuments";
import QuarterPacket from "@/features/handoff/QuarterPacket";
import ReportSharing from "@/features/handoff/ReportSharing";
import InvoiceChecks from "@/features/handoff/InvoiceChecks";

export default function InvoicesPage() {
  const { user, period, periodInvoices, invoices, unattached, online, openEditor, reload } = useLedger();
  const { year, quarter } = period;
  return (
    <div className="flex flex-col gap-8">
      {unattached.length > 0 && (
        <UnattachedDocuments key={`unattached-${user.id}`} items={unattached} onOpen={(d) => openEditor({ document_id: d.id, reextract: true })} onDeleted={reload} />
      )}
      <InvoiceBrowser items={periodInvoices} year={year} quarter={quarter} onOpen={openEditor} onNew={() => openEditor({})} />
      <section aria-labelledby="handoff-title" className="flex flex-col gap-4 border-t border-border pt-8">
        <SectionHeader
          id="handoff-title"
          title={`Para tu gestor · T${quarter} ${year}`}
          description="Lo que le entregas: la carpeta del trimestre, un informe para compartir y la comprobación con los originales."
        />
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <QuarterPacket year={year} quarter={quarter} online={online} />
          <ReportSharing key={`${year}-${quarter}`} year={year} quarter={quarter} online={online} />
          <InvoiceChecks key={`invoice-checks-${user.id}`} items={invoices} online={online} onEdit={openEditor} onCorrected={reload} />
        </div>
      </section>
    </div>
  );
}
