import React, { useState } from "react";
import { Check } from "lucide-react";
import { api } from "../../lib/api";
import { decimal, cents } from "../../lib/format";
import { Button, Field, ErrorBox } from "../../components/legacy";
import FiscalHelp, { FiscalReadiness } from "../tax/FiscalHelp";

export default function Profile({ user, onSave }) {
  const [profile, setProfile] = useState({
      regime: "unknown",
      vat_regime: "unknown",
      irpf_required: "unknown",
      previous_net: null,
      previous_net_year: new Date().getFullYear() - 1,
      ...user.profile,
    }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [priorText, setPriorText] = useState(
    profile.previous_net === null ? "" : decimal(profile.previous_net),
  );
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      onSave(
        await api("/profile", {
          method: "PUT",
          body: JSON.stringify({
            ...profile,
            previous_net: priorText === "" ? null : cents(priorText),
            previous_net_year: Number(profile.previous_net_year),
          }),
        }),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="settings-form" onSubmit={submit}>
      <h2>Cómo tributa tu actividad</h2>
      <p>
        Indica cómo estás dado de alta en Hacienda. Estas opciones sirven para
        calcular tus previsiones; guardarlas aquí no cambia tu alta fiscal.
      </p>
      <FiscalHelp topic="start" />
      <Field label="Régimen de IRPF">
        <select
          aria-describedby="fiscal-irpf-hint"
          value={profile.regime}
          onChange={(e) => setProfile({ ...profile, regime: e.target.value })}
        >
          <option value="unknown">Pendiente de confirmar</option>
          <option value="direct_normal">Estimación directa normal</option>
          <option value="direct_simplified">
            Estimación directa simplificada
          </option>
          <option value="modules">Estimación objetiva (módulos)</option>
        </select>
      </Field>
      <FiscalHelp topic="irpf" value={profile.regime} />
      <Field label="Régimen de IVA">
        <select
          aria-describedby="fiscal-vat-hint"
          value={profile.vat_regime}
          onChange={(e) =>
            setProfile({ ...profile, vat_regime: e.target.value })
          }
        >
          <option value="unknown">Pendiente de confirmar</option>
          <option value="general">
            Régimen general · operaciones nacionales ordinarias
          </option>
          <option value="special">Régimen especial / otras operaciones</option>
        </select>
      </Field>
      <FiscalHelp topic="vat" value={profile.vat_regime} />
      <Field
        label="Obligación de presentar Modelo 130"
      >
        <select
          aria-describedby="fiscal-model130-hint"
          value={profile.irpf_required}
          onChange={(e) =>
            setProfile({ ...profile, irpf_required: e.target.value })
          }
        >
          <option value="unknown">Pendiente de confirmar</option>
          <option value="yes">Sí, confirmada</option>
          <option value="no">No, exoneración confirmada</option>
        </select>
      </Field>
      <FiscalHelp topic="model130" value={profile.irpf_required} />
      <h3 className="profile-subheading">Rendimiento del año anterior · opcional</h3>
      <p className="profile-explanation">Es el rendimiento neto fiscal de tus actividades, no lo facturado ni el saldo de tu cuenta. Puedes consultarlo en la Renta del ejercicio indicado. Ayuda a calcular una posible minoración del pago fraccionado.</p>
      <Field label="Ejercicio del rendimiento anterior">
        <input
          type="number"
          min="1999"
          max="2099"
          required
          value={profile.previous_net_year}
          onChange={(e) =>
            setProfile({ ...profile, previous_net_year: e.target.value })
          }
        />
      </Field>
      <Field
        label="Rendimiento neto de ese ejercicio (€)"
        hint={`Déjalo vacío si no lo conoces: no equivale a cero. Este dato solo se usará para la minoración de ${Number(profile.previous_net_year) + 1}.` }
      >
        <input
          type="number"
          step="0.01"
          value={priorText}
          onChange={(e) => setPriorText(e.target.value)}
        />
      </Field>
      <FiscalReadiness profile={profile} />
      <ErrorBox message={error} />
      <Button className="primary" disabled={busy} icon={Check}>
        {busy ? "Guardando…" : "Guardar perfil"}
      </Button>
    </form>
  );
}
