import React, { useState } from "react";
import { Button, Field, ErrorBox } from "../../components/legacy";

export default function DeleteAccountForm({ onDelete }) {
  const [expanded, setExpanded] = useState(false),
    [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onDelete({ current_password: password, confirmation });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <section className="settings-form password-form delete-account">
      <h2>Eliminar mi cuenta</h2>
      <p>
        Se borrarán tu perfil, facturas, documentos y ahorros registrados. Esta
        acción no se puede deshacer.
      </p>
      {!expanded ? (
        <Button
          type="button"
          className="danger"
          onClick={() => setExpanded(true)}
        >
          Eliminar mi cuenta
        </Button>
      ) : (
        <form onSubmit={submit}>
          <p>
            Descarga antes los documentos que necesites conservar. También se
            borrarán los borradores sin sincronizar de este dispositivo. Las
            copias de seguridad cifradas caducan en un máximo de 14 días.
          </p>
          <Field label="Contraseña para eliminar la cuenta">
            <input
              autoFocus
              required
              type="password"
              autoComplete="current-password"
              maxLength={256}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Field label="Escribe ELIMINAR para confirmar">
            <input
              required
              pattern="ELIMINAR"
              autoComplete="off"
              spellCheck={false}
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </Field>
          <ErrorBox message={error} />
          <div className="form-actions">
            <Button
              type="button"
              disabled={busy}
              onClick={() => {
                setExpanded(false);
                setPassword("");
                setConfirmation("");
                setError("");
              }}
            >
              Cancelar
            </Button>
            <Button
              className="danger"
              disabled={busy || confirmation !== "ELIMINAR" || !password}
            >
              {busy ? "Eliminando…" : "Eliminar cuenta definitivamente"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
