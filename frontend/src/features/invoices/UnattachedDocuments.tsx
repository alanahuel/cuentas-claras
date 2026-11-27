import { useState } from "react";
import { FileText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import type { UnattachedDocument } from "@/app/ledger";

type Selection = { all: true; ids: string[] } | (UnattachedDocument & { all?: false }) | null;
interface BulkResult { deleted_ids: string[]; skipped_ids: string[]; files_pending: number }

/** Uploaded originals not linked to any record: open one to register it, or delete it. */
export default function UnattachedDocuments({ items, onOpen, onDeleted }: { items: UnattachedDocument[]; onOpen: (document: UnattachedDocument) => void; onDeleted: () => Promise<void> }) {
  const [selected, setSelected] = useState<Selection>(null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const { busy, error, setError, run } = useAsyncAction();
  const visible = items.filter((d) => !removed.includes(d.id));
  if (!visible.length && !notice) return null;

  const choose = (next: Selection) => {
    setSelected(next);
    setError("");
    setNotice("");
  };
  const remove = () =>
    run(async () => {
      if (!selected) return;
      let deleted: string[] = [], skipped = 0, pending = 0;
      if (selected.all) {
        for (let start = 0; start < selected.ids.length; start += 1000) {
          const result = await api<BulkResult>("/documents/delete-unattached", { method: "POST", body: JSON.stringify({ document_ids: selected.ids.slice(start, start + 1000) }) });
          deleted = [...deleted, ...result.deleted_ids];
          skipped += result.skipped_ids.length;
          pending += result.files_pending;
          setRemoved((previous) => [...previous, ...result.deleted_ids]);
        }
      } else {
        const result = await api<{ file_pending: boolean }>(`/documents/${selected.id}`, { method: "DELETE" });
        deleted = [selected.id];
        pending = Number(result.file_pending);
        setRemoved((previous) => [...previous, selected.id]);
      }
      setNotice(
        `${deleted.length} ${deleted.length === 1 ? "documento eliminado" : "documentos eliminados"}.` +
          (skipped ? ` ${skipped} no se han eliminado porque ya no están disponibles o están asociados a un registro.` : "") +
          (pending ? " El servidor completará el borrado de los archivos pendientes." : ""),
      );
      setSelected(null);
      await onDeleted();
    });

  const confirmation = (bulk: boolean) => (
    <div role="group" aria-label={bulk ? "Confirmar eliminación de todos los documentos sin registrar" : "Confirmar eliminación de documento"} className="mt-2 rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-sm">
      <p>
        {bulk && selected?.all ? `¿Eliminar los ${selected.ids.length} documentos sin registrar?` : `¿Eliminar «${selected && !selected.all ? selected.name : ""}»?`} Se borran sus originales y lecturas guardadas; tus facturas y gastos registrados se conservan.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={busy} onClick={() => setSelected(null)}>Cancelar</Button>
        <Button size="sm" variant="destructive" disabled={busy} onClick={remove}>
          {busy ? "Eliminando…" : bulk ? "Eliminar todos los documentos" : "Eliminar archivo"}
        </Button>
      </div>
    </div>
  );

  return (
    <section data-testid="unattached" aria-labelledby="unattached-title" className="rounded-2xl border border-warning/25 bg-warning-soft/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="unattached-title" className="text-base font-semibold">Documentos sin registrar</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Ábrelos para registrarlos o elimina los que no necesites.</p>
        </div>
        {visible.length > 0 && (
          <Button size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={() => choose({ all: true, ids: visible.map((d) => d.id) })}>
            <Trash2 data-icon="inline-start" aria-hidden="true" /> Eliminar todos ({visible.length})
          </Button>
        )}
      </div>
      {selected?.all && confirmation(true)}
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}
      <ul className="mt-3 flex flex-col gap-2">
        {visible.map((d) => (
          <li key={d.id} data-testid="unattached-entry">
            <div className="flex items-center gap-1 rounded-xl bg-card pr-1 shadow-xs">
              <button type="button" disabled={busy} onClick={() => onOpen(d)} className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium hover:bg-muted/60">
                <FileText className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="truncate">{d.name}</span>
              </button>
              <Button size="icon" variant="ghost" disabled={busy} aria-label={`Eliminar ${d.name}`} onClick={() => choose(d)}>
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
            {selected && !selected.all && selected.id === d.id && confirmation(false)}
          </li>
        ))}
      </ul>
    </section>
  );
}
