import { Download, FolderArchive, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import HandoffCard from "./HandoffCard";

/** One PDF (or a ZIP with originals and data) with every record of the quarter. */
export default function QuarterPacket({ year, quarter, online }: { year: number; quarter: number; online: boolean }) {
  const { busy, error, run } = useAsyncAction();
  const download = (format: "pdf" | "zip") =>
    run(async () => {
      const response = await fetch(`/api/quarter-packet?year=${year}&quarter=${quarter}&format=${format}`);
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail || "No se pudo descargar el trimestre.");
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `cuentas-${year}-T${quarter}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
  return (
    <HandoffCard
      icon={FolderArchive}
      title="Carpeta del trimestre"
      description="Un PDF con fichas, notas y originales de todos los registros del trimestre, borradores incluidos. El ZIP añade los originales y los datos completos."
      footnote="No incluye documentos sin registrar ni borradores sin sincronizar."
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button disabled={busy || !online} onClick={() => download("pdf")} className="sm:flex-1">
          <Printer data-icon="inline-start" aria-hidden="true" /> {busy ? "Preparando…" : "PDF para imprimir"}
        </Button>
        <Button variant="outline" disabled={busy || !online} onClick={() => download("zip")} className="sm:flex-1">
          <Download data-icon="inline-start" aria-hidden="true" /> Descargar carpeta ZIP
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </HandoffCard>
  );
}
