import { useEffect, useState } from "react";
import { History, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/app/Panel";
import { Notice } from "@/components/app/primitives";
import { api } from "@/lib/api";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import type { Account } from "@/app/ledger";

const activityLabels: Record<string, string> = {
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

interface InstallPrompt extends Event { prompt: () => Promise<void>; userChoice: Promise<unknown> }

export function AccountInformation({ user }: { user: Account }) {
  return (
    <Panel title="Tu espacio en Cuentas">
      <dl className="grid gap-3 sm:grid-cols-3">
        {[["Nombre", user.name], ["Identificador de acceso", user.email], ["Versión", __APP_VERSION__]].map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-xl bg-muted/60 px-3.5 py-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 truncate text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-3 text-sm leading-relaxed">
        <div>
          <h3 className="font-semibold">Documentos y privacidad</h3>
          <p className="text-muted-foreground">
            Tus documentos solo los ve tu cuenta. Al subir una foto o un PDF se leen los datos; si el servidor tiene activada la lectura con IA, el documento se envía a OpenAI y el resultado se guarda para no repetir la lectura. Si no, se usa la lectura local.
          </p>
        </div>
        <div>
          <h3 className="font-semibold">Estimaciones fiscales</h3>
          <p className="text-muted-foreground">
            Son orientativas y solo incluyen registros revisados. Cuentas no presenta declaraciones a Hacienda. Confirma tu régimen en «Editar perfil» antes de usarlas.
          </p>
        </div>
        <div>
          <h3 className="font-semibold">Acceso a tu cuenta</h3>
          <p className="text-muted-foreground">Puedes cambiar la contraseña en «Editar perfil». Si pierdes el acceso, contacta con el administrador del servidor.</p>
        </div>
      </div>
    </Panel>
  );
}

export function ActivityHistory() {
  const [history, setHistory] = useState<Array<{ action: string; at: number }> | null>(null);
  const { busy, error, run } = useAsyncAction();
  return (
    <Panel title="Actividad reciente" description="Últimas acciones de tu cuenta, con su fecha.">
      {error && <Notice tone="error">{error}</Notice>}
      {!history ? (
        <Button variant="outline" className="self-start" disabled={busy} onClick={() => run(async () => setHistory(await api("/activity")))}>
          <History data-icon="inline-start" aria-hidden="true" /> Consultar últimas acciones
        </Button>
      ) : history.length ? (
        <ol className="divide-y divide-border rounded-xl border border-border">
          {history.map((entry, index) => (
            <li key={index} className="flex flex-col gap-0.5 px-3.5 py-2.5 text-sm sm:flex-row sm:justify-between sm:gap-4">
              <span>{activityLabels[entry.action] || entry.action}</span>
              <time className="text-xs text-muted-foreground sm:text-sm" dateTime={new Date(entry.at * 1000).toISOString()}>
                {new Date(entry.at * 1000).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" })}
              </time>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">No hay acciones registradas.</p>
      )}
    </Panel>
  );
}

export function InstallApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(() => (window.cuentasInstallPrompt as InstallPrompt | null) || null);
  const [installed, setInstalled] = useState(
    () => window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
  );
  useEffect(() => {
    const ready = () => setPrompt((window.cuentasInstallPrompt as InstallPrompt | null) || null);
    const done = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("cuentas-install-ready", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("cuentas-install-ready", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  return (
    <Panel title="Cuentas en tu móvil">
      {installed ? (
        <p className="text-sm text-muted-foreground">La app está abierta en modo instalado.</p>
      ) : (
        <>
          {prompt && (
            <Button
              className="self-start"
              onClick={async () => {
                await prompt.prompt();
                await prompt.userChoice;
                window.cuentasInstallPrompt = null;
                setPrompt(null);
              }}
            >
              <Smartphone data-icon="inline-start" aria-hidden="true" /> Instalar Cuentas
            </Button>
          )}
          <ul className="flex flex-col gap-2 text-sm">
            <li className="rounded-xl bg-muted/60 px-3.5 py-3"><strong>iPhone:</strong> abre esta web en Safari → Compartir → Añadir a la pantalla de inicio.</li>
            <li className="rounded-xl bg-muted/60 px-3.5 py-3"><strong>Android:</strong> menú del navegador → Instalar aplicación o Añadir a la pantalla de inicio.</li>
          </ul>
        </>
      )}
      <p className="text-sm text-muted-foreground">
        Puedes preparar borradores sin conexión mientras la app esté abierta. Para iniciar sesión, subir fotos, leer documentos o descargar el trimestre necesitas internet.
      </p>
    </Panel>
  );
}
