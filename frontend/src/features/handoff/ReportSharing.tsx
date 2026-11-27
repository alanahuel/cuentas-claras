import { useEffect, useState, type FormEvent } from "react";
import { Copy, ExternalLink, FileBarChart, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage } from "@/lib/api";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import HandoffCard from "./HandoffCard";

interface Share { id: string; created: number; expires: number }
interface CreatedShare extends Share { url: string }
const when = (seconds: number) => new Date(seconds * 1000).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" });

/** Printable report for the accountant, and temporary links to share a dated copy of it. */
export default function ReportSharing({ year, quarter, online }: { year: number; quarter: number; online: boolean }) {
  const query = `?year=${year}&quarter=${quarter}`;
  const [hours, setHours] = useState(72);
  const [shares, setShares] = useState<Share[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [created, setCreated] = useState<CreatedShare | null>(null);
  const [notice, setNotice] = useState("");
  const { busy, error, run } = useAsyncAction();

  const load = async () => {
    setLoading(true);
    setListError("");
    try {
      setShares(await api<Share[]>(`/reports/shares${query}`));
    } catch (e) {
      setListError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    let active = true;
    api<Share[]>(`/reports/shares${query}`)
      .then((data) => active && setShares(data))
      .catch((e) => active && setListError(errorMessage(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [query]);

  const create = (event: FormEvent) => {
    event.preventDefault();
    setNotice("");
    run(async () => {
      const result = await api<CreatedShare>("/reports/shares", { method: "POST", body: JSON.stringify({ year, quarter, hours }) });
      setCreated({ ...result, url: new URL(result.url, window.location.origin).href });
      setNotice("Enlace creado. Copia el enlace para compartir esta versión del informe.");
      await load();
    });
  };

  return (
    <HandoffCard
      icon={FileBarChart}
      titleId="report-sharing-title"
      title="Informe contable para tu gestor"
      description="Resumen, cálculos, ajustes, pagos anotados y fichas con justificantes. Incluye un anexo desde enero para comprobar el IRPF acumulado."
    >
      <Button asChild variant="outline">
        <a href={`/api/reports/preview${query}`} target="_blank" rel="noreferrer">
          <ExternalLink data-icon="inline-start" aria-hidden="true" /> Ver informe / Imprimir<span className="sr-only"> (se abre en otra pestaña)</span>
        </a>
      </Button>

      <div className="rounded-xl bg-muted/60 p-4">
        <h4 className="flex items-center gap-2 text-sm font-semibold"><Link2 className="size-4" aria-hidden="true" /> Compartir con un enlace temporal</h4>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Crea una copia fechada: quien tenga el enlace podrá leerla y descargar los justificantes sin iniciar sesión. Puedes revocarlo cuando quieras; las copias ya descargadas no se borran.
        </p>
        <form onSubmit={create} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label htmlFor="share-hours" className="mb-1.5 block text-sm">El enlace caduca en</Label>
            <select id="share-hours" value={hours} onChange={(e) => setHours(Number(e.target.value))} className="h-11 w-full rounded-lg border border-input bg-card px-3 sm:h-10">
              <option value={1}>1 hora</option>
              <option value={24}>24 horas</option>
              <option value={72}>3 días</option>
              <option value={168}>7 días</option>
              <option value={720}>30 días</option>
            </select>
          </div>
          <Button type="submit" disabled={busy || !online}>{busy ? "Procesando…" : "Crear enlace temporal"}</Button>
        </form>

        {created && (
          <div className="mt-3 flex flex-col gap-2">
            <Label htmlFor="share-url" className="text-sm">Enlace para compartir</Label>
            <div className="flex gap-2">
              <Input id="share-url" readOnly value={created.url} onFocus={(e) => e.target.select()} className="font-mono text-xs" />
              <Button
                variant="outline"
                aria-label="Copiar enlace"
                onClick={() =>
                  run(async () => {
                    await navigator.clipboard.writeText(created.url);
                    setNotice("Enlace copiado.");
                  })
                }
              >
                <Copy aria-hidden="true" /> <span className="hidden sm:inline">Copiar</span>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Caduca el {when(created.expires)}. El enlace solo se muestra ahora.</p>
          </div>
        )}
        {notice && <p role="status" className="mt-2 text-sm font-medium text-income">{notice}</p>}
        {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
      </div>

      <div>
        <h4 className="text-sm font-semibold">Enlaces activos de T{quarter} {year}</h4>
        {loading ? (
          <p role="status" className="mt-1 text-sm text-muted-foreground">Cargando enlaces…</p>
        ) : listError ? (
          <div className="mt-1 flex items-center gap-2">
            <p role="alert" className="text-sm text-destructive">{listError}</p>
            <Button size="sm" variant="outline" onClick={load}>Reintentar carga de enlaces</Button>
          </div>
        ) : shares.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">No hay enlaces activos.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
            {shares.map((share) => (
              <li key={share.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
                <span className="text-muted-foreground">
                  Creado el {when(share.created)}
                  <br />
                  Caduca el {when(share.expires)}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  disabled={busy}
                  aria-label={`Revocar enlace creado el ${new Date(share.created * 1000).toLocaleString("es-ES")}`}
                  onClick={() =>
                    run(async () => {
                      await api(`/reports/shares/${share.id}`, { method: "DELETE" });
                      if (created?.id === share.id) setCreated(null);
                      setNotice("Acceso revocado. El enlace y sus justificantes ya no están disponibles.");
                      await load();
                    })
                  }
                >
                  Revocar enlace
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </HandoffCard>
  );
}
