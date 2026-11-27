import { useEffect, useRef, useState } from "react";
import { ScanSearch } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApiError, api, errorMessage } from "@/lib/api";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StoredInvoice } from "@/app/ledger";
import HandoffCard from "./HandoffCard";

type Status = "matched" | "differences" | "incomplete" | "no_document" | "outdated" | "unchecked" | "error";
interface Difference { field: string; label: string; recorded: unknown; detected: unknown }
interface CheckResult {
  invoice_id: string;
  version: number;
  status: Status;
  check_id?: string;
  checked_at?: number;
  period_change?: { recorded: string; detected: string };
  differences?: Difference[];
  missing?: string[];
  warnings?: string[];
  correction_notes?: string[];
  correctable_fields?: string[];
  message?: string;
}
interface Row { item: StoredInvoice; result: CheckResult }

const labels: Record<Status, string> = {
  matched: "Sin diferencias detectadas",
  differences: "Diferencias detectadas",
  incomplete: "Lectura incompleta · revisar",
  no_document: "Sin original asociado",
  outdated: "Registro modificado · comprobar de nuevo",
  unchecked: "Pendiente de comprobar",
  error: "No se pudo comprobar",
};
const tone: Record<Status, string> = {
  matched: "border-income/25 bg-success-soft text-income",
  differences: "border-warning/30 bg-warning-soft text-warning",
  incomplete: "border-warning/30 bg-warning-soft text-warning",
  no_document: "border-border bg-muted text-muted-foreground",
  outdated: "border-border bg-muted text-muted-foreground",
  unchecked: "border-border bg-muted text-muted-foreground",
  error: "border-destructive/30 bg-destructive/5 text-destructive",
};
const blocking = (e: unknown) => !(e instanceof ApiError) || [401, 403, 429, 502, 503].includes(e.status);

function display(value: unknown, field: string): string {
  if (field === "lines" && Array.isArray(value))
    return value.map((line: { base: number; vat_rate: number; vat: number }) => `${money(line.base)} de base · IVA ${line.vat_rate} %: ${money(line.vat)}`).join("; ");
  if (["detected_total", "withholding"].includes(field)) return money(Number(value));
  if (field === "date" && typeof value === "string") return value.split("-").reverse().join("/");
  return String(value || "Sin indicar");
}

/** Independent AI reading of every original, compared with what was recorded. */
export default function InvoiceChecks({ items, online, onEdit, onCorrected }: { items: StoredInvoice[]; online: boolean; onEdit: (item: StoredInvoice) => void; onCorrected: () => Promise<void> }) {
  const [results, setResults] = useState<Record<string, CheckResult>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [correctionErrors, setCorrectionErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(10);
  const stopped = useRef(false);
  const running = useRef(false);
  const active = useRef(true);
  const sequence = useRef(0);
  const signature = items.map((i) => `${i.id}:${i.version}`).join(",");

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      stopped.current = true;
      ++sequence.current;
    };
  }, []);
  useEffect(() => {
    const id = ++sequence.current;
    api<CheckResult[]>("/invoice-checks")
      .then((rows) => {
        if (active.current && id === sequence.current) setResults(Object.fromEntries(rows.map((r) => [r.invoice_id, r])));
      })
      .catch((e) => {
        if (active.current && id === sequence.current) setError(errorMessage(e));
      })
      .finally(() => {
        if (active.current && id === sequence.current) setLoading(false);
      });
  }, [signature]);

  const run = async (selected: StoredInvoice[] = items, reread = false) => {
    if (running.current) return;
    running.current = true;
    stopped.current = false;
    ++sequence.current;
    setBusy(true);
    setLoading(false);
    setError("");
    let completed = 0;
    try {
      for (const item of selected) {
        if (stopped.current || !active.current) break;
        setProgress(`Comprobando ${completed + 1} de ${selected.length} · ${item.number || item.date}`);
        try {
          const result = await api<CheckResult>(`/invoices/${item.id}/check${reread ? "?reread=true" : ""}`, { method: "POST" });
          if (!active.current) break;
          setResults((previous) => ({ ...previous, [item.id]: result }));
          completed++;
        } catch (e) {
          if (!active.current) break;
          setResults((previous) => ({ ...previous, [item.id]: { invoice_id: item.id, version: item.version, status: "error", message: errorMessage(e) } }));
          if (blocking(e)) {
            setError(errorMessage(e));
            break;
          }
          completed++;
        }
      }
    } finally {
      running.current = false;
      if (active.current) {
        setBusy(false);
        setProgress(`${completed} de ${selected.length} registros procesados.`);
        if (selected === items) setExpanded(false);
      }
    }
  };

  const correct = async (selected: Row[]) => {
    if (running.current) return;
    running.current = true;
    stopped.current = false;
    ++sequence.current;
    setBusy(true);
    setCorrecting(true);
    setError("");
    setCorrectionErrors({});
    let completed = 0, failed = 0;
    try {
      for (const { item, result } of selected) {
        if (stopped.current || !active.current) break;
        setProgress(`Corrigiendo ${completed + failed + 1} de ${selected.length} · ${item.number || item.date}`);
        try {
          const response = await api<{ check: CheckResult }>(`/invoices/${item.id}/apply-check`, { method: "POST", body: JSON.stringify({ version: item.version, check_id: result.check_id }) });
          completed++;
          if (!active.current) break;
          setResults((previous) => ({ ...previous, [item.id]: response.check }));
        } catch (e) {
          failed++;
          if (!active.current) break;
          setCorrectionErrors((previous) => ({ ...previous, [item.id]: errorMessage(e) }));
          if (blocking(e)) {
            setError(errorMessage(e));
            break;
          }
        }
      }
    } finally {
      if (active.current) {
        await onCorrected();
        if (active.current) {
          setBusy(false);
          setCorrecting(false);
          setProgress(`${completed} registros corregidos · ${selected.length - completed} sin corregir en esta ejecución. Los impuestos se han actualizado.`);
        }
      }
      running.current = false;
    }
  };

  const rows: Row[] = items.map((item) => {
    const stored = results[item.id];
    const result: CheckResult = stored && stored.version !== item.version ? { ...stored, status: "outdated" } : stored || { invoice_id: item.id, version: item.version, status: "unchecked" };
    return { item, result };
  });
  const issues = rows.filter(({ result }) => !["matched", "unchecked"].includes(result.status));
  const withoutOriginal = rows.filter(({ result }) => result.status === "no_document").length;
  const toReview = issues.length - withoutOriginal;
  const matched = rows.filter((r) => r.result.status === "matched").length;
  const unchecked = rows.filter(({ result }) => ["unchecked", "outdated", "error"].includes(result.status)).length;
  const visible = showAll ? rows : issues;
  const correctable = rows.filter(({ result }) => result.status === "differences" && result.check_id && result.correctable_fields?.length);

  return (
    <HandoffCard
      icon={ScanSearch}
      titleId="invoice-checks-title"
      title="Comprobar registros con sus originales"
      description="Una lectura independiente con IA contrasta fecha, número, tercero, bases, IVA, retención y total de todos tus registros."
      className="lg:col-span-2"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button disabled={busy || loading || !online || !items.length} onClick={() => run()}>
          {busy && !correcting ? "Comprobando originales…" : "Comprobar todas las facturas"}
        </Button>
        {(correctable.length > 0 || correcting) && (
          <Button variant="outline" disabled={busy || loading || !online || !correctable.length} onClick={() => correct(correctable)}>
            {correcting ? "Corrigiendo discrepancias…" : `Corregir todas las discrepancias (${correctable.length})`}
          </Button>
        )}
        {busy && (
          <Button
            variant="ghost"
            onClick={() => {
              stopped.current = true;
              setProgress("Se detendrá al terminar el registro actual.");
            }}
          >
            Detener después de esta factura
          </Button>
        )}
      </div>
      {!online && <p className="text-sm text-muted-foreground">Conéctate a internet para comprobar los originales.</p>}
      <p className="text-sm" role="status" aria-live="polite" data-testid="checks-status">
        {loading
          ? "Cargando comprobaciones guardadas…"
          : progress || [`${matched} sin diferencias`, `${toReview} para revisar`, ...(withoutOriginal ? [`${withoutOriginal} sin original`] : []), `${unchecked} pendientes de comprobar o repetir`].join(" · ")}
      </p>
      {error && <p role="alert" className="text-sm text-destructive" data-testid="checks-error">{error}</p>}

      {items.length > 0 && (
        <details className="group rounded-xl border border-border" open={expanded} onToggle={(e) => setExpanded(e.currentTarget.open)}>
          <summary data-testid="check-details-toggle" className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium text-primary">
            Ver resultados · {toReview} para revisar{withoutOriginal > 0 ? ` · ${withoutOriginal} sin original` : ""}{unchecked > 0 ? ` · ${unchecked} pendientes` : ""}
          </summary>
          <div className="flex flex-col gap-3 border-t border-border p-3 sm:p-4">
            {!loading && (
              <label className="flex min-h-11 items-center gap-2.5 text-sm">
                <input type="checkbox" className="size-4.5 accent-primary" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
                Mostrar también coincidencias y pendientes
              </label>
            )}
            <ul className="flex flex-col gap-3" data-testid="check-results">
              {visible.slice(0, visibleCount).map(({ item, result }) => {
                const current = result.status !== "outdated";
                return (
                  <li key={item.id} className="rounded-xl border border-border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="font-semibold">{item.number || "Sin número"} · {item.party || "Sin tercero"}</h4>
                      <Badge variant="outline" className={cn("whitespace-normal", tone[result.status])}>{labels[result.status]}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Fecha registrada: {display(item.date, "date")}
                      {result.checked_at ? ` · Comprobado: ${new Date(result.checked_at * 1000).toLocaleString("es-ES")}` : ""}
                    </p>
                    {result.period_change && current && (
                      <p className="mt-2 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning" data-testid="check-period">
                        Posible cambio de trimestre: {result.period_change.recorded} → {result.period_change.detected}. Comprueba la fecha de emisión en el original.
                      </p>
                    )}
                    {current && result.differences && result.differences.length > 0 && (
                      <dl className="mt-3 flex flex-col gap-2" data-testid="check-differences">
                        {result.differences.map((d) => (
                          <div key={d.field} className="rounded-lg bg-muted/60 px-3 py-2 text-sm">
                            <dt className="font-medium">{d.label}</dt>
                            <dd className="mt-0.5 grid gap-0.5 text-muted-foreground sm:grid-cols-2">
                              <span>Registrado: <span className="text-foreground">{display(d.recorded, d.field)}</span></span>
                              <span>Original según IA: <span className="text-foreground">{display(d.detected, d.field)}</span></span>
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {current && result.missing && result.missing.length > 0 && <p className="mt-2 text-sm text-muted-foreground">No se pudo contrastar: {result.missing.join(", ")}.</p>}
                    {current && result.warnings?.map((warning, i) => <p key={i} className="mt-2 text-sm text-muted-foreground">{warning}</p>)}
                    {result.status === "differences" && result.correction_notes?.map((note, i) => <p key={`n-${i}`} className="mt-2 text-sm text-muted-foreground">{note}</p>)}
                    {correctionErrors[item.id] && <p role="alert" className="mt-2 text-sm text-destructive">{correctionErrors[item.id]}</p>}
                    {result.message && <p role="alert" className="mt-2 text-sm text-destructive">{result.message}</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {result.status === "differences" && (
                        <Button size="sm" disabled={busy || !online || !result.check_id || !result.correctable_fields?.length} onClick={() => correct([{ item, result }])}>
                          Corregir discrepancias
                        </Button>
                      )}
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => onEdit(item)}>Revisar registro</Button>
                      {item.document_id && (
                        <>
                          <Button asChild size="sm" variant="outline">
                            <a href={`/api/documents/${item.document_id}`} target="_blank" rel="noreferrer">Ver original</a>
                          </Button>
                          <Button size="sm" variant="ghost" disabled={busy || !online} onClick={() => run([item], true)}>Volver a leer original</Button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {visible.length > visibleCount && (
              <Button variant="outline" onClick={() => setVisibleCount((count) => count + 10)}>
                Mostrar más resultados ({visible.length - visibleCount} restantes)
              </Button>
            )}
          </div>
        </details>
      )}

      <details className="text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-muted-foreground">Cómo funciona la comprobación</summary>
        <div className="flex flex-col gap-2 pb-1 text-muted-foreground">
          <p>Contrasta fechas, número, tercero, NIF, bases, IVA, retención y total de los {items.length} registros de esta cuenta, de todos los trimestres y años. Señala las fechas que cambiarían el trimestre.</p>
          <p data-testid="check-help">
            La primera comprobación envía cada PDF o imagen a OpenAI para una lectura independiente; después reutiliza esa lectura y puedes volver a leer un original. Comprobar no cambia tus registros: solo los botones de corrección aplican las propuestas guardadas. Deducibilidad, categoría, notas y tratamiento fiscal requieren revisión manual.
          </p>
          <p className="text-xs">La IA puede equivocarse. «Sin diferencias detectadas» solo indica coincidencias en los campos contrastados; no acredita la validez fiscal del documento. Hasta 100 lecturas nuevas por hora.</p>
        </div>
      </details>
    </HandoffCard>
  );
}
