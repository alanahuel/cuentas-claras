import React, { useState } from "react";
import { Download, Search } from "lucide-react";
import InvoiceTable from "./InvoiceTable";

export default function InvoiceList({ items, onEdit, onNew, year, quarter }) {
  const [filter, setFilter] = useState("all"),
    [search, setSearch] = useState("");
  const shown = items.filter(
    (i) =>
      (filter === "all" || i.kind === filter || i.status === filter) &&
      `${i.party} ${i.number} ${i.nif}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <section className="invoice-list" aria-label={`Registros del ${quarter}.º trimestre de ${year}`}>
      <div className="list-tools">
        <div className="tabs" aria-label="Filtrar documentos">
          {[
            ["all", "Todos"],
            ["income", "Ingresos"],
            ["expense", "Gastos"],
            ["draft", "Por revisar"],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={filter === value}
              className={filter === value ? "active" : ""}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <a
          className="button"
          href={`/api/export?year=${year}&quarter=${quarter}`}
        >
          <Download size={16} /> Exportar CSV
        </a>
      </div>
      <label className="search">
        <Search size={18} />
        <input
          aria-label="Buscar facturas"
          placeholder="Buscar por tercero, número o NIF…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {items.length && !shown.length ? (
        <div className="empty">
          <h3>No hay coincidencias</h3>
          <p>Prueba con otra búsqueda o cambia el filtro.</p>
        </div>
      ) : (
        <InvoiceTable items={shown} onEdit={onEdit} onNew={onNew} />
      )}
    </section>
  );
}
