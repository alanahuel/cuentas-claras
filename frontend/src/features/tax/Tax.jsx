import React, { useState, useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { api } from "../../lib/api";
import { money, decimal, cents } from "../../lib/format";
import { Button, Field, ErrorBox } from "../../components/legacy";

export default function Tax({ summary: s, user, year, quarter, reload, onSettings }) {
  const asText = (values) =>
    Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, decimal(value)]),
    );
  const [values, setValues] = useState(asText(s.adjustments)),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => setValues(asText(s.adjustments)), [s]);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/adjustments/${year}/${quarter}`, {
        method: "PUT",
        body: JSON.stringify(
          Object.fromEntries(
            Object.entries(values).map(([key, value]) => [key, cents(value)]),
          ),
        ),
      });
      await reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const irpf = s.supported && s.irpf_required === "yes";
  return (
    <>
      <p className="banner">
        Estimación orientativa. Revisa los registros y ajustes con tu gestoría
        antes de presentar. Esta app no envía declaraciones a Hacienda.
      </p>
      <div className="tax-columns">
        <section className="tax-sheet">
          <h2>IVA · Modelo 303</h2>
          <p>Operaciones del {quarter}.º trimestre</p>
          <dl>
            <div>
              <dt>IVA repercutido</dt>
              <dd>{money(s.output_vat)}</dd>
            </div>
            <div>
              <dt>IVA soportado deducible</dt>
              <dd>− {money(s.input_vat)}</dd>
            </div>
            <div>
              <dt>Saldo registrado</dt>
              <dd>{money(s.vat_balance)}</dd>
            </div>
            <div>
              <dt>Compensación indicada</dt>
              <dd>− {money(s.vat_credit_applied)}</dd>
            </div>
            <div className="total">
              <dt>Resultado orientativo</dt>
              <dd>
                {user.profile.vat_regime === "general"
                  ? money(s.vat_estimate)
                  : "Sin configurar"}
              </dd>
            </div>
          </dl>
          <small>
            Un saldo negativo no solicita automáticamente devolución. No incluye
            operaciones especiales. Compensación previa sin aplicar:{" "}
            {money(s.vat_credit_remaining)}.
          </small>
        </section>
        <section className="tax-sheet">
          <h2>IRPF · Modelo 130</h2>
          <p>Acumulado desde el 1 de enero</p>
          <dl>
            <div>
              <dt>Ingresos computados</dt>
              <dd>{money(s.income)}</dd>
            </div>
            <div>
              <dt>Gastos deducibles registrados</dt>
              <dd>− {money(s.expenses)}</dd>
            </div>
            <div>
              <dt>Otros gastos / amortización</dt>
              <dd>− {money(s.adjustments.extra_expenses)}</dd>
            </div>
            {s.difficult_expenses_rate > 0 && (
              <div>
                <dt>Difícil justificación · {s.difficult_expenses_rate} % (máx. 2.000 €/año)</dt>
                <dd>− {money(s.difficult_expenses)}</dd>
              </div>
            )}
            <div>
              <dt>Retenciones soportadas</dt>
              <dd>− {money(s.withheld)}</dd>
            </div>
            {irpf && (
              <>
                <div>
                  <dt>20 % del rendimiento positivo</dt>
                  <dd>{money(s.box04)}</dd>
                </div>
                <div>
                  <dt>Casilla 05</dt>
                  <dd>− {money(s.box05)}</dd>
                </div>
                <div>
                  <dt>Minoración</dt>
                  <dd>− {money(s.reduction)}</dd>
                </div>
                <div>
                  <dt>Negativos anteriores aplicados</dt>
                  <dd>− {money(s.box15)}</dd>
                </div>
              </>
            )}
            <div className="total">
              <dt>Resultado orientativo</dt>
              <dd>
                {irpf
                  ? money(s.irpf_estimate)
                  : s.irpf_required === "no"
                    ? "Exoneración indicada"
                    : "Por revisar"}
              </dd>
            </div>
          </dl>
          {!irpf && (
            <button className="text-button" onClick={onSettings}>
              Revisar perfil fiscal <ArrowRight size={16} />
            </button>
          )}
        </section>
      </div>
      <form className="adjustments" onSubmit={save}>
        <h2>Ajustes del periodo</h2>
        <p>
          {s.adjustments_reviewed
            ? "Hay ajustes guardados para este periodo."
            : "Aún no has revisado los ajustes de este periodo."}{" "}
          No se arrastran automáticamente de declaraciones anteriores.
        </p>
        <div className="form-grid">
          {[
            [
              "box05",
              "Casilla 05 del Modelo 130 (€)",
              "Suma de casillas 07 positivas anteriores menos casillas 16; no es simplemente lo pagado.",
            ],
            [
              "negative_prior",
              "Negativos anteriores pendientes (€)",
              "Importe disponible para casilla 15, antes de limitarlo al resultado positivo.",
            ],
            [
              "extra_expenses",
              "Otros gastos deducibles acumulados (€)",
              "Amortizaciones y ajustes no incluidos ya en los registros. En simplificada, no añadas aquí los gastos de difícil justificación: se calculan automáticamente.",
            ],
            [
              "vat_credit",
              "IVA a compensar que aplicas (€)",
              "Introduce solo la compensación procedente que deseas aplicar.",
            ],
          ].map(([key, label, hint]) => (
            <Field key={key} label={label} hint={hint}>
              <input
                type="number"
                step="0.01"
                min="0"
                value={values[key]}
                onChange={(e) =>
                  setValues({ ...values, [key]: e.target.value })
                }
              />
            </Field>
          ))}
        </div>
        <ErrorBox message={error} />
        <Button disabled={busy} className="primary">
          {busy ? "Guardando…" : "Guardar ajustes revisados"}
        </Button>
      </form>
      <details className="assumptions">
        <summary>Alcance y fuentes del cálculo</summary>
        <ul>
          {s.assumptions.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <a
          href="https://sede.agenciatributaria.gob.es/Sede/impuestos-tasas/impuesto-sobre-renta-personas-fisicas/modelo-130-irpf______esionales-estimacion-directa-fraccionado_/instrucciones.html"
          target="_blank"
          rel="noreferrer"
        >
          Consultar instrucciones oficiales del Modelo 130
        </a>
      </details>
    </>
  );
}
