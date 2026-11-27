import React, { useState } from "react";
import { api } from "../../lib/api";
import { Button, Field, ErrorBox } from "../../components/legacy";

export default function PasswordForm() {
  const [current, setCurrent] = useState(""),
    [next, setNext] = useState(""),
    [confirm, setConfirm] = useState(""),
    [error, setError] = useState(""),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setDone(false);
    if (next !== confirm) {
      setError("Las contraseñas nuevas no coinciden.");
      return;
    }
    setBusy(true);
    try {
      await api("/password", {
        method: "PUT",
        body: JSON.stringify({ current_password: current, new_password: next }),
      });
      setCurrent("");
      setNext("");
      setConfirm("");
      setDone(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="settings-form password-form" onSubmit={submit}>
      <h2>Contraseña de acceso</h2>
      <p>Al cambiarla se cierran las otras sesiones de tu cuenta.</p>
      <Field label="Contraseña actual">
        <input
          required
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
      </Field>
      <Field label="Nueva contraseña" hint="Mínimo 12 caracteres.">
        <input
          required
          minLength="12"
          maxLength="256"
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
      </Field>
      <Field label="Repite la nueva contraseña">
        <input
          required
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </Field>
      <ErrorBox message={error} />
      {done && <p role="status">Contraseña actualizada.</p>}
      <Button disabled={busy} className="primary">
        Cambiar contraseña
      </Button>
    </form>
  );
}
