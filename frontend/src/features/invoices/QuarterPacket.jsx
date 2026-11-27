import React, { useState } from "react";
import { Printer, Download } from "lucide-react";
import { Button, ErrorBox } from "../../components/legacy";

export default function QuarterPacket({ year, quarter }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const download = async (format) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/quarter-packet?year=${year}&quarter=${quarter}&format=${format}`,
      );
      if (!response.ok) {
        const body = await response.json();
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
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="quarter-packet">
      <div>
        <h3>Carpeta del trimestre</h3>
        <p>
          PDF único con fichas, notas y originales de todos los registros del
          trimestre, incluidos los borradores. El ZIP añade originales y datos
          completos.
        </p>
        <small>
          No incluye documentos sin asociar ni borradores sin sincronizar.
        </small>
      </div>
      <div className="packet-actions">
        <Button
          disabled={busy || !navigator.onLine}
          icon={Printer}
          onClick={() => download("pdf")}
        >
          {busy ? "Preparando…" : "PDF para imprimir"}
        </Button>
        <Button
          disabled={busy || !navigator.onLine}
          icon={Download}
          onClick={() => download("zip")}
        >
          Descargar carpeta ZIP
        </Button>
      </div>
      <ErrorBox message={error} />
    </section>
  );
}
