import React, { useState, useEffect } from "react";
import { api } from "../../lib/api";
import { money, decimal, cents } from "../../lib/format";
import { Button, Field, ErrorBox } from "../../components/ui";

export default function SavingsTracker({ summary, year, quarter, reload, online }) {
  const [amount, setAmount] = useState(decimal(summary.saved_amount));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    setAmount(decimal(summary.saved_amount));
  }, [summary.saved_amount]);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await api(`/savings/${year}/${quarter}`, {
        method: "PUT",
        body: JSON.stringify({ amount: cents(amount) }),
      });
      await reload();
      setSaved(true);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="savings-tracker" aria-label="Tu reserva para impuestos">
      <div className="savings-heading">
        <h2>Tu reserva para impuestos</h2>
        <p>
          Indica el total que ya has apartado para T{quarter} de {year}. Este
          registro no mueve dinero ni modifica tus impuestos.
        </p>
      </div>
      <div className="savings-layout">
        <form onSubmit={submit}>
          <Field label="Ya he apartado (€)">
            <input
              type="number"
              min="0"
              max="10000000"
              step="0.01"
              required
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setSaved(false);
              }}
            />
          </Field>
          <Button type="submit" disabled={busy || !online}>
            {busy ? "Guardando…" : "Actualizar reserva"}
          </Button>
        </form>
        <dl>
          <div>
            <dt>Guardado</dt>
            <dd>{money(summary.saved_amount)}</dd>
          </div>
          <div>
            <dt>
              {summary.reserve_complete
                ? "Te falta apartar"
                : "Pendiente de calcular"}
            </dt>
            <dd>
              {summary.remaining_to_save === null
                ? "—"
                : money(summary.remaining_to_save)}
            </dd>
          </div>
        </dl>
      </div>
      {!summary.adjustments_reviewed && (
        <p className="reserve-note">
          Revisa retenciones, pagos anteriores y ajustes en Resumen fiscal para
          afinar el objetivo.
        </p>
      )}
      {!summary.reserve_complete && (
        <p className="reserve-note">
          Completa el perfil fiscal para calcular el objetivo total. Tu ahorro
          queda guardado igualmente.
        </p>
      )}
      <ErrorBox message={error} />
      {saved && (
        <p className="save-status" role="status">
          Reserva actualizada.
        </p>
      )}
    </section>
  );
}
