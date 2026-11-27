import React from "react";
import { useLedger } from "../app/ledger";
import InvoiceTable from "../features/invoices/InvoiceTable";
import UnattachedDocuments from "../features/invoices/UnattachedDocuments";

export default function PendingPage() {
  const { user, invoices, unattached, openEditor, reload } = useLedger();
  return (
    <>
      {unattached.length > 0 && (
        <UnattachedDocuments key={`unattached-${user.id}`} items={unattached} onOpen={(d) => openEditor({ document_id: d.id, reextract: true })} onDeleted={reload} />
      )}
      <InvoiceTable items={invoices.filter((i) => i.status === "draft")} onEdit={openEditor} onNew={() => openEditor({})} />
    </>
  );
}
