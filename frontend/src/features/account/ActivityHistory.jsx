import React, { useState } from "react";
import { api } from "../../lib/api";
import { Button, ErrorBox } from "../../components/legacy";

const activityLabels = {
  login: "Inicio de sesión",
  logout: "Cierre de sesión",
  "account.register": "Cuenta creada",
  "invoice.save": "Registro guardado",
  "invoice.delete": "Factura o gasto eliminado",
  "draft.delete": "Borrador eliminado",
  "document.upload": "Documento subido",
  "document.delete": "Documento eliminado",
  "document.read": "Original consultado",
  "document.ai_requested": "Lectura con IA solicitada",
  "document.ai_extracted": "Documento leído con IA",
  "invoice.check_requested": "Comprobación de original solicitada",
  "invoice.checked": "Registro contrastado con su original",
  "review.corrected_from_original": "Discrepancias corregidas desde el original",
  "profile.update": "Perfil fiscal actualizado",
  "template.save": "Datos recurrentes guardados",
  "template.delete": "Datos recurrentes eliminados",
  "adjustments.update": "Ajustes fiscales actualizados",
  "savings.update": "Reserva actualizada",
  "tax_payments.update": "Impuestos pagados actualizados",
  "report.share": "Enlace de informe creado",
  export: "CSV descargado",
};
export default function ActivityHistory() {
  const [history, setHistory] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const show = async () => {
    setBusy(true);
    setError("");
    try {
      setHistory(await api("/activity"));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="settings-form">
      <h2>Actividad reciente</h2>
      <p>Últimas acciones de tu cuenta, con su fecha.</p>
      <ErrorBox message={error} />
      <Button disabled={busy} onClick={show}>
        Consultar últimas acciones
      </Button>
      {history && (
        <ul className="activity-list">
          {history.map((entry, index) => (
            <li key={index}>
              {activityLabels[entry.action] || entry.action}
              <small>{new Date(entry.at * 1000).toLocaleString("es-ES")}</small>
            </li>
          ))}
          {!history.length && <li>No hay acciones registradas.</li>}
        </ul>
      )}
    </section>
  );
}
