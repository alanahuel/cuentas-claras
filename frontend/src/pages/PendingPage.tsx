import { CheckCircle2 } from "lucide-react";
import { useLedger } from "@/app/ledger";
import { EmptyState } from "@/components/app/primitives";
import RecordList from "@/features/invoices/RecordList";
import UnattachedDocuments from "@/features/invoices/UnattachedDocuments";

export default function PendingPage() {
  const { user, invoices, unattached, openEditor, reload } = useLedger();
  const drafts = invoices.filter((i) => i.status === "draft");
  return (
    <div className="flex flex-col gap-6">
      {unattached.length > 0 && (
        <UnattachedDocuments key={`unattached-${user.id}`} items={unattached} onOpen={(d) => openEditor({ document_id: d.id, reextract: true })} onDeleted={reload} />
      )}
      {drafts.length ? (
        <RecordList items={drafts} onOpen={openEditor} groupByMonth />
      ) : (
        <EmptyState icon={CheckCircle2} title="No tienes nada pendiente">Todos tus documentos están revisados.</EmptyState>
      )}
    </div>
  );
}
