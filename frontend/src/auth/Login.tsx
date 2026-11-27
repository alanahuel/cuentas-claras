import { useState, type FormEvent } from "react";
import { ArrowRight, Check, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/app/FormField";
import { Notice } from "@/components/app/primitives";
import { api } from "@/lib/api";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import type { Account } from "@/app/ledger";

const promises = ["Cuánto apartar cada trimestre para IVA e IRPF", "Facturas y gastos leídos desde una foto o un PDF", "La carpeta lista para tu gestor"];

export default function Login({ onLogin, online }: { onLogin: (account: Account) => void; online: boolean }) {
  const [registering, setRegistering] = useState(() => new URLSearchParams(window.location.search).get("registro") === "1");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const { busy, error, setError, run } = useAsyncAction();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (registering && password !== confirmation) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    run(async () =>
      onLogin(
        await api<Account>(registering ? "/register" : "/login", {
          method: "POST",
          body: JSON.stringify(registering ? { name, email, password } : { email, password }),
        }),
      ),
    );
  };

  return (
    <main className="min-h-dvh bg-background lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="bg-primary px-5 pb-8 pt-6 text-primary-foreground sm:px-8 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="" className="size-9 rounded-lg bg-white/10 p-0.5" />
          <span className="text-xl font-semibold tracking-tight">Cuentas</span>
        </div>
        <div className="mt-8 lg:mt-0">
          <h1 className="text-[2.1rem] font-semibold leading-[1.1] tracking-tight text-balance sm:text-5xl">
            Menos papeles.
            <br />
            Más claridad.
          </h1>
          <p className="mt-3 max-w-md text-primary-foreground/80 sm:text-lg">Lleva tus cuentas de autónomo o pyme sin sorpresas.</p>
          <ul className="mt-6 hidden flex-col gap-3 sm:flex">
            {promises.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-primary-foreground/90">
                <Check className="mt-0.5 size-5 shrink-0 rounded-full bg-white/15 p-0.5" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="hidden text-sm text-primary-foreground/60 lg:block">Tus documentos se guardan en tu servidor y solo los ve tu cuenta.</p>
      </section>

      <section className="flex justify-center px-5 py-8 sm:px-8 lg:items-center lg:py-12">
        <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{registering ? "Crea tu cuenta" : "Entra en tus cuentas"}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {registering ? "Un espacio propio para tus facturas, gastos e impuestos." : "Accede a tu espacio personal."}
            </p>
          </div>
          {registering && (
            <FormField label="Tu nombre">
              {(props) => <Input {...props} required minLength={2} maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
            </FormField>
          )}
          <FormField label="Correo electrónico">
            {(props) => <Input {...props} type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />}
          </FormField>
          <FormField label="Contraseña" hint={registering ? "Al menos 12 caracteres." : undefined}>
            {(props) => (
              <Input
                {...props}
                type="password"
                autoComplete={registering ? "new-password" : "current-password"}
                minLength={registering ? 12 : undefined}
                maxLength={256}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </FormField>
          {registering && (
            <FormField label="Repite la contraseña">
              {(props) => <Input {...props} required type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />}
            </FormField>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          {!online && <Notice tone="offline">Necesitas conexión para iniciar sesión.</Notice>}
          <Button type="submit" size="lg" disabled={busy || !online} className="w-full">
            {busy ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : null}
            {busy ? (registering ? "Creando cuenta…" : "Entrando…") : registering ? "Crear cuenta" : "Entrar"}
            {!busy && <ArrowRight data-icon="inline-end" aria-hidden="true" />}
          </Button>
          <div className="flex flex-col items-center gap-2 border-t border-border pt-4 text-sm">
            <span className="text-muted-foreground">{registering ? "¿Ya tienes cuenta?" : "¿Aún no tienes cuenta?"}</span>
            <Button
              type="button"
              variant={registering ? "link" : "outline"}
              className="w-full"
              disabled={busy}
              onClick={() => {
                setRegistering(!registering);
                setError("");
                setPassword("");
                setConfirmation("");
              }}
            >
              {registering ? "Iniciar sesión" : "Crear una cuenta"}
            </Button>
          </div>
          <p className="text-center text-xs leading-relaxed text-muted-foreground">
            {registering
              ? "Tus registros quedan separados de los de otras cuentas. El correo identifica tu acceso; no se envía mensaje de verificación."
              : "Si necesitas recuperar el acceso, contacta con el administrador del servidor."}
          </p>
        </form>
      </section>
    </main>
  );
}
