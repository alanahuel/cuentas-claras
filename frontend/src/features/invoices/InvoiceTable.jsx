import React from "react";
import { Plus, FileText, ChevronRight } from "lucide-react";
import { money } from "../../lib/format";
import { Button } from "../../components/legacy";

export default function InvoiceTable({ items, onEdit, onNew }) {
  if (!items.length)
    return (
      <div className="empty">
        <FileText size={32} />
        <h3>Aquí empieza tu registro</h3>
        <p>
          Añade tu primera factura o gasto. Aparecerá aquí para que puedas
          revisarlo.
        </p>
        <Button onClick={onNew} icon={Plus}>
          Añadir un documento
        </Button>
      </div>
    );
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Documento / tercero</th>
            <th className="col-date">Fecha</th>
            <th className="col-kind">Tipo</th>
            <th className="col-status">Estado</th>
            <th className="numeric">Total</th>
            <th className="col-action">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => {
            const date = new Date(i.date + "T12:00:00").toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" });
            const kind = i.kind === "income" ? "Ingreso" : "Gasto";
            const state = i.status === "draft" ? "Por revisar" : "Revisado";
            return (
            <tr key={i.id} className={i.status === "draft" ? "is-draft" : undefined}>
              <td>
                <button className="row-link" onClick={() => onEdit(i)}>
                  {i.party || "Tercero por completar"}
                </button>
                <small>
                  {i.number || "Sin número"} · {i.category}
                </small>
                <small className="row-meta">
                  {date} · <span className={"type " + i.kind}>{kind}</span> · <span className={"status " + i.status}>{state}</span>
                </small>
              </td>
              <td className="col-date">{date}</td>
              <td className="col-kind">
                <span className={"type " + i.kind}>{kind}</span>
              </td>
              <td className="col-status">
                <span className={"status " + i.status}>{state}</span>
              </td>
              <td className="numeric">
                <strong>{money(i.total)}</strong>
              </td>
              <td className="col-action">
                <button
                  className="icon-button"
                  aria-label={`Abrir ${i.number || "documento"} · ${i.party || "sin tercero"}`}
                  onClick={() => onEdit(i)}
                >
                  <ChevronRight size={18} />
                </button>
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
