import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/app/FormField";
import { Notice } from "@/components/app/primitives";
import { Panel } from "@/components/app/Panel";
import { api } from "@/lib/api";
import { useAsyncAction } from "@/hooks/useAsyncAction";

/** Change the password; other sessions are closed by the server. */
export function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const { busy, error, setError, run } = useAsyncAction();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setDone(false);
    if (next !== confirm) {
      setError("Las contraseñas nuevas no coinciden.");
      return;
    }
    const ok = await run(() => api("/password", { method: "PUT", body: JSON.stringify({ current_password: current, new_password: next }) }));
    if (ok) {
      setCurrent("");
      setNext("");
      setConfirm("");
      setDone(true);
    }
  };
  return (
    <Panel title="Contraseña de acceso" description="Al cambiarla se cierran las otras sesiones de tu cuenta.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <FormField label="Contraseña actual">
          {(props) => <Input {...props} required type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Nueva contraseña" hint="Mínimo 12 caracteres.">
            {(props) => <Input {...props} required minLength={12} maxLength={256} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />}
          </FormField>
          <FormField label="Repite la nueva contraseña">
            {(props) => <Input {...props} required type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
          </FormField>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        {done && <p role="status" className="text-sm font-medium text-income">Contraseña actualizada.</p>}
        <Button type="submit" variant="outline" disabled={busy} className="self-start">Cambiar contraseña</Button>
      </form>
    </Panel>
  );
}

/** Permanent deletion behind the current password and typing ELIMINAR. */
export function DeleteAccountForm({ onDelete }: { onDelete: (body: { current_password: string; confirmation: string }) => Promise<void> }) {
  const [expanded, setExpanded] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const { busy, error, setError, run } = useAsyncAction();
  const reset = () => {
    setExpanded(false);
    setPassword("");
    setConfirmation("");
    setError("");
  };
  return (
    <Panel
      tone="danger"
      testId="delete-account"
      title="Eliminar mi cuenta"
      description="Se borran tu perfil, tus facturas, tus documentos y los importes apartados. No se puede deshacer."
    >
      {!expanded ? (
        <Button type="button" variant="destructive" className="self-start" onClick={() => setExpanded(true)}>Eliminar mi cuenta</Button>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(() => onDelete({ current_password: password, confirmation }));
          }}
        >
          <Notice tone="warning">
            Descarga antes los documentos que quieras conservar. También se borran los borradores sin sincronizar de este dispositivo. Las copias de seguridad cifradas caducan en 14 días como máximo.
          </Notice>
          <FormField label="Contraseña para eliminar la cuenta">
            {(props) => <Input {...props} autoFocus required type="password" autoComplete="current-password" maxLength={256} value={password} onChange={(e) => setPassword(e.target.value)} />}
          </FormField>
          <FormField label="Escribe ELIMINAR para confirmar">
            {(props) => <Input {...props} required pattern="ELIMINAR" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />}
          </FormField>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" disabled={busy} onClick={reset}>Cancelar</Button>
            <Button type="submit" variant="destructive" className="bg-destructive text-white hover:bg-destructive/90" disabled={busy || confirmation !== "ELIMINAR" || !password}>
              {busy ? "Eliminando…" : "Eliminar cuenta definitivamente"}
            </Button>
          </div>
        </form>
      )}
    </Panel>
  );
}
