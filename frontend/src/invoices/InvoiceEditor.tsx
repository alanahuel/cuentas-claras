import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, Check, FileText, LoaderCircle, Plus, Repeat, Trash2, Upload, X } from "lucide-react";
import { api, errorMessage } from "../lib/api";
import { money, decimal, cents, centsOrZero, percentage, today } from "../lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/app/MoneyInput";
import { FormField, selectClass } from "@/components/app/FormField";
import { Notice } from "@/components/app/primitives";
import { cn } from "@/lib/utils";
import { saveDraft } from "../offline";
import { documentFieldLabels, documentSuggestions, mergeDocumentSuggestions, suggestionKeys, suggestionEntries } from "./documentAutofill";
import { parseExtraction, type EditorInitial, type EditorUser, type InvoiceForm, type FormLine, type ExtractionResult, type ReviewEntry, type InvoiceTemplate, type InvoiceStatus, type Invoice } from "./types";
// Entries written before the app became single-account keep their original wording.
const reviewActions: Record<string, string> = { submitted: "Enviado a gestoría", changes_requested: "Cambios solicitados", approved: "Aprobado y contabilizado", edited: "Datos modificados", corrected_from_original: "Discrepancias corregidas desde el original" };
const categories = ["Otros", "Servicios profesionales", "Material", "Software", "Suministros", "Transporte", "Cuotas", "Alquiler"];
interface Props { initial: EditorInitial; user: EditorUser; onClose: () => void; onSave: (message: string) => Promise<void> }
export default function InvoiceEditor({ initial, user, onClose, onSave }: Props) {
  const dialog = useRef<HTMLDialogElement>(null),
    fileInput = useRef<HTMLInputElement>(null),
    cameraInput = useRef<HTMLInputElement>(null),
    reviewBox = useRef<HTMLInputElement>(null);
  const [wide] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  const [form, setForm] = useState<InvoiceForm>({
    kind: initial.kind || "expense",
    status: initial.status || "draft",
    date: initial.date || today(),
    number: initial.number || "",
    party: initial.party || "",
    nif: initial.nif || "",
    category: initial.category || "Otros",
    withholding: decimal(initial.withholding || 0),
    note: initial.note || "",
    document_id: initial.document_id || null,
    request_id: initial.request_id || crypto.randomUUID(),
    version: initial.version || 1,
    lines: (
      initial.lines || [
        {
          base: 0,
          vat_rate: 21,
          irpf_deduct: 100,
          vat_deduct: 100,
          description: "",
        },
      ]
    ).map((l) => ({ ...l, base: decimal(l.base) })),
  });
  const protectedFields = useRef(new Set<string>(
    suggestionKeys.filter(key => initial[key] !== undefined && initial[key] !== ""),
  ));
  const [aiConfig, setAiConfig] = useState<{available: boolean} | null>(null);
  const [analysisNotice, setAnalysisNotice] = useState("");
  useEffect(() => {
    if (navigator.onLine) api<{available: boolean}>("/document-analysis").then(setAiConfig).catch(() => {});
  }, []);
  const applyReading = (raw: unknown) => {
    const result = parseExtraction(raw);
    setReading(previous => ({ ...previous, ...result }));
    setForm(current => ({
      ...mergeDocumentSuggestions(current, result, protectedFields.current),
      document_id: result.id,
    }));
    setDirty(true);
    setChecked(false);
    setAnalysisNotice(result.ai_error ? (aiConfig?.available ? "Lectura local disponible. La lectura automática con IA no se ha completado." : "Lectura local terminada. Revisa los datos detectados.") : "Lectura terminada. Se han rellenado los datos reconocidos y conservado tus cambios manuales.");
  };
  const [reading, setReading] = useState<ExtractionResult | null>(null),
    [preview, setPreview] = useState<string | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [checked, setChecked] = useState(false),
    [dirty, setDirty] = useState(false);
  const [reviewHistory, setReviewHistory] = useState<ReviewEntry[]>([]);
  useEffect(() => {
    if (!navigator.onLine || !initial.id) return;
    let cancelled = false;
    api<ReviewEntry[]>(`/invoices/${initial.id}/reviews`)
      .then((history) => { if (!cancelled) setReviewHistory(history); })
      .catch((e) => { if (!cancelled) setError(errorMessage(e)); });
    return () => { cancelled = true; };
  }, []);
  const [templates, setTemplates] = useState<InvoiceTemplate[]>([]),
    [selectedTemplate, setSelectedTemplate] = useState(""),
    [templateName, setTemplateName] = useState(""),
    [templateNotice, setTemplateNotice] = useState("");
  useEffect(() => {
    api<InvoiceTemplate[]>("/templates")
      .then(setTemplates)
      .catch((e) => setError(errorMessage(e)));
  }, []);
  const applyTemplate = (id: string) => {
    setSelectedTemplate(id);
    setTemplateNotice("");
    const item = templates.find((t) => t.id === id);
    if (!item) {
      setTemplateName("");
      return;
    }
    setTemplateName(item.label);
    for (const key of ["party", "nif", ...(item.kind === "expense" ? ["lines", "withholding"] : [])]) protectedFields.current.add(key);
    setForm((f) => ({
      ...f,
      party: item.party,
      nif: item.nif,
      ...(item.kind === "expense"
        ? {
            category: item.category,
            lines: item.lines.map((l) => ({ ...l, base: decimal(l.base) })),
            withholding: decimal(item.withholding),
            note: item.note,
          }
        : {}),
    }));
    setChecked(false);
    setDirty(true);
    setTemplateNotice(
      "Datos habituales rellenados. Comprueba el importe, la fecha y el número de esta factura.",
    );
  };
  const saveTemplate = async () => {
    setBusy(true);
    setError("");
    setTemplateNotice("");
    try {
      if (!templateName.trim() || !form.party.trim())
        throw new Error(
          "Indica un nombre para guardar y el cliente o proveedor.",
        );
      const expense = form.kind === "expense";
      const body = {
        kind: expense ? "expense" : "client",
        label: templateName.trim(),
        party: form.party,
        nif: form.nif,
        ...(expense
          ? {
              category: form.category,
              lines: form.lines.map((l) => ({ ...l, base: cents(l.base) })),
              withholding: cents(form.withholding),
              note: form.note,
            }
          : {}),
      };
      const saved = await api<{id: string}>(
        "/templates" + (selectedTemplate ? "/" + selectedTemplate : ""),
        {
          method: selectedTemplate ? "PUT" : "POST",
          body: JSON.stringify(body),
        },
      );
      setTemplates(await api<InvoiceTemplate[]>("/templates"));
      setSelectedTemplate(saved.id);
      setTemplateNotice(
        expense
          ? "Gasto recurrente guardado para próximas facturas."
          : "Cliente guardado para próximos ingresos.",
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const removeTemplate = async () => {
    if (
      !window.confirm(
        "¿Eliminar estos datos guardados? Los registros anteriores se conservan.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await api("/templates/" + selectedTemplate, { method: "DELETE" });
      setTemplates(await api<InvoiceTemplate[]>("/templates"));
      setSelectedTemplate("");
      setTemplateName("");
      setTemplateNotice("Datos guardados eliminados.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const change = <K extends keyof InvoiceForm,>(key: K, value: InvoiceForm[K]) => {
    protectedFields.current.add(key);
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setChecked(false);
  };
  const close = () => {
    if (
      !dirty ||
      window.confirm("Tienes cambios sin guardar. ¿Cerrar la revisión?")
    )
      onClose();
  };
  useEffect(() => {
    dialog.current?.showModal();
    return () => {
      dialog.current?.close();
    };
  }, []);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  useEffect(() => {
    if (!initial.document_id) return;
    setBusy(true);
    setAnalysisNotice("Leyendo el documento…");
    api("/documents/" + initial.document_id + "/prepare?kind=" + form.kind, {method: "POST"})
      .then(applyReading)
      .catch((e) => { setError(errorMessage(e)); setAnalysisNotice("No se ha completado la lectura. Tus datos se conservan."); })
      .finally(() => setBusy(false));
  }, []);
  const readWithAI = async () => {
    setBusy(true);
    setError("");
    setAnalysisNotice("Leyendo el documento…");
    try {
      applyReading(await api(`/documents/${form.document_id}/ai-extraction?kind=${form.kind}`, {method: "POST"}));
    } catch (e) {
      setError(errorMessage(e));
      setAnalysisNotice("No se ha completado la lectura con IA. Tus datos se conservan.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (initial.document_id)
      fetch("/api/documents/" + initial.document_id)
        .then((r) => {
          if (!r.ok) throw new Error("No se pudo abrir el documento.");
          return r.blob();
        })
        .then((blob) => {
          setPreview(URL.createObjectURL(blob));
          setReading((d) => ({ ...d, mime: blob.type }));
        })
        .catch((e) => setError(errorMessage(e)));
  }, []);
  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    if (file.size > 12 * 1024 * 1024) {
      setError("El archivo supera 12 MB.");
      return;
    }
    setBusy(true);
    setAnalysisNotice("Leyendo el documento…");
    try {
      const body = new FormData();
      body.append("file", file);
      const result = await api("/documents?kind=" + form.kind, { method: "POST", body });
      applyReading(result);
      setPreview(URL.createObjectURL(file));
    } catch (e) {
      setError(errorMessage(e));
      setAnalysisNotice("No se ha completado la lectura. Tus datos se conservan.");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };
  const lineChange = <K extends keyof FormLine,>(index: number, key: K, value: FormLine[K]) =>
    change(
      "lines",
      form.lines.map((l, i) => (i === index ? { ...l, [key]: value } : l)),
    );
  const totals = form.lines.reduce(
    (t, l) => {
      const base = centsOrZero(l.base);
      return {
        base: t.base + base,
        vat: t.vat + percentage(base, l.vat_rate),
      };
    },
    { base: 0, vat: 0 },
  );
  const save = async (status: InvoiceStatus) => {
    setError("");
    setBusy(true);
    try {
      const payload: Invoice = {
        ...form,
        status,
        withholding: cents(form.withholding),
        lines: form.lines.map((l) => ({ ...l, base: cents(l.base) })),
      };
      if (status === "confirmed" && !checked)
        throw new Error(
          "Comprueba los datos y marca la confirmación de revisión.",
        );
      if (!navigator.onLine) {
        if (initial.id || payload.document_id)
          throw new Error(
            "Para editar registros o guardar documentos cargados necesitas conexión.",
          );
        await saveDraft(user.id, { ...payload, status: "draft" });
        await onSave(
          "Borrador guardado en este dispositivo. Sincronízalo al recuperar la conexión.",
        );
        return;
      }
      await api("/invoices" + (initial.id ? "/" + initial.id : ""), {
        method: initial.id ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      await onSave(
        status === "confirmed"
          ? "Documento revisado. Tus cuentas están actualizadas."
          : "Borrador guardado. Puedes revisarlo más tarde.",
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (
      !window.confirm(
        "¿Eliminar este registro guardado? Se retirará de los cálculos fiscales y se perderán los cambios sin guardar. El documento original se conserva.",
      )
    )
      return;
    setBusy(true);
    try {
      await api(`/invoices/${initial.id}?version=${initial.version}`, { method: "DELETE" });
      await onSave("Registro eliminado. Los cálculos se han actualizado.");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };
  const kindLabel = form.kind === "expense" ? "Proveedor" : "Cliente";
  const total = totals.base + totals.vat - centsOrZero(form.withholding);
  const detectedGap = reading?.fields?.detected_total !== undefined ? total - reading.fields.detected_total : null;
  const missing = reading?.fields
    ? suggestionKeys.filter((key) => key !== "withholding").filter((key) => documentSuggestions(reading, form.kind)[key] === undefined)
    : [];
  const suggestions = reading?.fields ? suggestionEntries(documentSuggestions(reading, form.kind)) : [];
  const templatesForKind = templates.filter((t) => t.kind === (form.kind === "expense" ? "expense" : "client"));

  return (
    <dialog
      ref={dialog}
      aria-labelledby="editor-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className={cn(
        "m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-background p-0 text-foreground backdrop:bg-foreground/40",
        "lg:m-auto lg:h-[min(94dvh,60rem)] lg:max-w-6xl lg:rounded-2xl lg:shadow-2xl",
      )}
    >
      <form
        className="flex h-full flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          save("confirmed");
        }}
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-border bg-card px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0 flex-1">
            <h2 id="editor-title" className="text-lg font-semibold tracking-tight sm:text-xl">
              {initial.id ? "Revisar documento" : "Añadir un documento"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {form.document_id
                ? "Comprueba el original y completa los datos."
                : initial.id
                  ? "Comprueba los datos. Puedes adjuntar el original si lo tienes."
                  : "Sube tu factura o introduce los datos a mano."}
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Cerrar revisión" disabled={busy} onClick={close} className="-mr-2">
            <X aria-hidden="true" />
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:overflow-hidden">
          {/* Original document */}
          <aside className="flex flex-col gap-3 border-b border-border bg-card/50 p-4 sm:p-6 lg:overflow-y-auto lg:border-b-0 lg:border-r">
            <input
              ref={cameraInput}
              className="sr-only"
              tabIndex={-1}
              aria-label="Capturar foto de factura"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={upload}
              disabled={busy || !!form.document_id}
            />
            <input
              ref={fileInput}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={upload}
              disabled={busy || !!form.document_id}
            />
            {preview ? (
              // Collapsed on phones (where inline PDFs often do not render), open on desktop.
              <details className="group overflow-hidden rounded-xl border border-border bg-card lg:open:flex lg:open:flex-1 lg:open:flex-col" open={wide}>
                <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-3 text-sm font-medium">
                  <FileText className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="truncate">{reading?.name || "Documento original"}</span>
                  <span className="ml-auto shrink-0 text-xs font-normal text-primary group-open:hidden">Ver original</span>
                  <span className="ml-auto hidden shrink-0 text-xs font-normal text-muted-foreground group-open:inline">Ocultar</span>
                </summary>
                {reading?.mime === "application/pdf" ? (
                  <iframe title="Factura original" src={preview} className="h-[60dvh] w-full border-t border-border lg:h-full lg:min-h-[30rem]" />
                ) : (
                  <img src={preview} alt="Factura original para revisar" className="max-h-[60dvh] w-full border-t border-border object-contain lg:max-h-none" />
                )}
              </details>
            ) : null}
            {preview ? (
              <a href={preview} target="_blank" rel="noreferrer" className="-mt-1 self-start text-sm font-medium text-primary underline-offset-4 hover:underline">
                Abrir en otra pestaña<span className="sr-only"> (documento original)</span>
              </a>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                {!form.document_id && (
                  <Button type="button" size="lg" disabled={busy || !navigator.onLine} onClick={() => cameraInput.current?.click()} className="h-14">
                    <Camera data-icon="inline-start" aria-hidden="true" /> Hacer foto
                  </Button>
                )}
                <button
                  type="button"
                  disabled={busy || !navigator.onLine}
                  onClick={() => fileInput.current?.click()}
                  className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-card px-4 py-4 text-center transition-colors hover:border-primary/50 hover:bg-accent/40 disabled:opacity-50 lg:min-h-48"
                >
                  <Upload className="size-6 text-primary" aria-hidden="true" />
                  <span className="font-semibold">{busy ? "Leyendo el documento…" : "Selecciona una factura"}</span>
                  <span className="text-xs text-muted-foreground">Foto o PDF · hasta 12 MB · 8 páginas</span>
                </button>
                <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2 lg:col-span-1">
                  {aiConfig?.available
                    ? "Se leerá automáticamente con OpenAI para rellenar los datos."
                    : "Se extraen los datos con lectura local, sin enviar el archivo a un proveedor externo."}
                </p>
              </div>
            )}

            {busy && (
              <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                <LoaderCircle className="size-4.5 animate-spin" aria-hidden="true" /> Procesando…
              </p>
            )}
            {form.document_id && (
              <div className="flex flex-col gap-2 text-xs leading-relaxed text-muted-foreground">
                <p>
                  {aiConfig?.available
                    ? "Lectura automática con IA: el documento se envía a OpenAI. Comprueba los datos antes de guardar."
                    : "Lectura local: comprueba los datos antes de guardar. La IA externa no está activada."}
                </p>
                {reading?.ai_error && aiConfig?.available && (
                  <Button type="button" size="sm" variant="outline" disabled={busy || !navigator.onLine} onClick={readWithAI}>
                    Reintentar lectura con IA
                  </Button>
                )}
              </div>
            )}
            {reading?.classification && (
              <div role="status" data-testid="document-classification" className="rounded-xl border border-border bg-card p-3 text-sm">
                <p className="font-semibold">
                  {{ invoice: "Factura", receipt: "Recibo", other: "Otro documento", unknown: "Documento sin identificar" }[reading.classification.document_type]}
                </p>
                <p className="text-muted-foreground">
                  País del emisor: {reading.classification.issuer_country ? new Intl.DisplayNames(["es"], { type: "region" }).of(reading.classification.issuer_country) : "No identificado"}
                </p>
                {reading.classification.evidence && <p className="mt-1 text-xs text-muted-foreground">{reading.classification.evidence}</p>}
              </div>
            )}
            {reading?.text && (
              <details className="rounded-xl border border-border bg-card text-sm">
                <summary className="flex min-h-11 cursor-pointer items-center px-3 font-medium">Texto de la lectura local · revisar</summary>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap border-t border-border p-3 text-xs">{reading.text}</pre>
              </details>
            )}
          </aside>

          {/* Form */}
          <div className="flex flex-col gap-6 p-4 sm:p-6 lg:overflow-y-auto">
            <div className="flex flex-col gap-3">
              <p data-testid="analysis-status" role="status" aria-live="polite" className="text-sm font-medium empty:hidden">{analysisNotice}</p>
              {detectedGap !== null && (
                <Notice tone={Math.abs(detectedGap) <= 2 ? "info" : "warning"} role="status">
                  Total del documento: <strong>{money(reading!.fields!.detected_total!)}</strong>.{" "}
                  {Math.abs(detectedGap) <= 2 ? "Coincide con el formulario." : `Diferencia con el formulario: ${money(detectedGap)}. Revisa los importes.`}
                </Notice>
              )}
              {missing.length > 0 && (
                <Notice tone="warning">No se ha podido leer: {missing.map((key) => documentFieldLabels[key]).join(", ")}. Comprueba estos campos en el original.</Notice>
              )}
              {!!reading?.warnings?.length && (
                <Notice tone="warning">
                  <strong>Revisa estos datos</strong>
                  <ul className="mt-1 list-disc pl-4">{reading.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul>
                </Notice>
              )}
              {reading?.warning && <Notice tone="warning">{reading.warning}</Notice>}
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">Tipo de registro</legend>
              <div className="grid grid-cols-2 gap-2">
                {([
                  ["expense", "Gasto"],
                  ["income", "Ingreso"],
                ] as const).map(([value, label]) => (
                  <label
                    key={value}
                    className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5 transition-colors has-[:checked]:border-primary has-[:checked]:bg-accent has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
                  >
                    <input
                      type="radio"
                      name="kind"
                      value={value}
                      checked={form.kind === value}
                      disabled={busy}
                      className="size-4.5 accent-primary"
                      onChange={() => {
                        setForm((current) => {
                          const next = { ...current, kind: value };
                          if (reading?.parties) {
                            for (const key of ["party", "nif"] as const) {
                              if (!protectedFields.current.has(key)) next[key] = reading.parties[value]?.[key] || "";
                            }
                          }
                          return next;
                        });
                        setDirty(true);
                        setChecked(false);
                        setSelectedTemplate("");
                        setTemplateName("");
                        setTemplateNotice("");
                      }}
                    />
                    <span className="font-medium">{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <details data-testid="recurring-tools" className="rounded-xl border border-border bg-card">
              <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-4 text-sm font-medium">
                <Repeat className="size-4 text-muted-foreground" aria-hidden="true" />
                {form.kind === "expense" ? "Gastos recurrentes y suscripciones" : "Clientes guardados"}
              </summary>
              <div className="flex flex-col gap-3 border-t border-border p-4">
                <FormField label={form.kind === "expense" ? "Rellenar desde un gasto recurrente" : "Rellenar desde un cliente"}>
                  {(props) => (
                    <select {...props} className={selectClass} value={selectedTemplate} onChange={(e) => applyTemplate(e.target.value)} disabled={busy}>
                      <option value="">Selecciona o guarda uno nuevo</option>
                      {templatesForKind.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                  )}
                </FormField>
                <p className="text-xs text-muted-foreground">
                  {form.kind === "expense"
                    ? "Guarda proveedor, conceptos, importes y notas habituales. Cada uso requiere revisar y registrar la nueva factura."
                    : "Guarda nombre y NIF para rellenarlos en tus próximos ingresos."}
                </p>
                <FormField label="Nombre para guardar">
                  {(props) => (
                    <Input {...props} value={templateName} maxLength={100} onChange={(e) => setTemplateName(e.target.value)} placeholder={form.kind === "expense" ? "Por ejemplo, suscripción mensual" : "Por ejemplo, cliente habitual"} />
                  )}
                </FormField>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" disabled={busy || !navigator.onLine} onClick={saveTemplate}>
                    {selectedTemplate ? "Actualizar datos guardados" : form.kind === "expense" ? "Guardar gasto recurrente" : "Guardar cliente"}
                  </Button>
                  {selectedTemplate && (
                    <Button type="button" variant="ghost" className="text-destructive" disabled={busy} onClick={removeTemplate}>
                      Eliminar datos guardados
                    </Button>
                  )}
                </div>
                {templateNotice && <p role="status" className="text-sm font-medium text-income">{templateNotice}</p>}
              </div>
            </details>

            <section aria-labelledby="editor-details" className="flex flex-col gap-4">
              <h3 id="editor-details" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Datos de la factura</h3>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Número de factura">
                  {(props) => <Input {...props} required maxLength={100} value={form.number} onChange={(e) => change("number", e.target.value)} />}
                </FormField>
                <FormField label="Fecha">
                  {(props) => <Input {...props} required type="date" value={form.date} onChange={(e) => change("date", e.target.value)} />}
                </FormField>
              </div>
              <FormField label={kindLabel}>
                {(props) => <Input {...props} required maxLength={200} autoComplete="organization" value={form.party} onChange={(e) => change("party", e.target.value)} />}
              </FormField>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="NIF del tercero">
                  {(props) => <Input {...props} required maxLength={30} autoCapitalize="characters" value={form.nif} onChange={(e) => change("nif", e.target.value)} />}
                </FormField>
                <FormField label="Categoría">
                  {(props) => (
                    <select {...props} className={selectClass} value={form.category} onChange={(e) => change("category", e.target.value)}>
                      {categories.map((x) => <option key={x}>{x}</option>)}
                    </select>
                  )}
                </FormField>
              </div>
            </section>

            <section aria-labelledby="editor-amounts" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 id="editor-amounts" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Importes</h3>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-primary"
                  onClick={() => change("lines", [...form.lines, { description: "", base: "0.00", vat_rate: 21, irpf_deduct: 100, vat_deduct: 100 }])}
                >
                  <Plus data-icon="inline-start" aria-hidden="true" /> Añadir base
                </Button>
              </div>
              {form.lines.map((line, index) => (
                <fieldset key={index} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
                  <legend className="sr-only">Base {index + 1}</legend>
                  {form.lines.length > 1 && (
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold" aria-hidden="true">Base {index + 1}</p>
                      <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => change("lines", form.lines.filter((_, i) => i !== index))}>
                        <Trash2 data-icon="inline-start" aria-hidden="true" /> Quitar esta base
                      </Button>
                    </div>
                  )}
                  <FormField label={`Concepto de la base ${index + 1}`}>
                    {(props) => <Input {...props} maxLength={300} value={line.description || ""} onChange={(e) => lineChange(index, "description", e.target.value)} placeholder="Por ejemplo, suscripción de software" />}
                  </FormField>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField label="Base imponible (€)">
                      {(props) => <MoneyInput {...props} required value={line.base} onChange={(e) => lineChange(index, "base", e.target.value)} />}
                    </FormField>
                    <FormField label="Tipo de IVA">
                      {(props) => (
                        <select {...props} className={selectClass} value={line.vat_rate} onChange={(e) => lineChange(index, "vat_rate", Number(e.target.value))}>
                          {[0, 4, 10, 21].map((rate) => <option value={rate} key={rate}>{rate} %</option>)}
                        </select>
                      )}
                    </FormField>
                    {form.kind === "expense" && (
                      <>
                        <FormField label="Deducible IRPF (%)">
                          {(props) => <Input {...props} type="number" inputMode="numeric" min="0" max="100" required className="text-right tabular" value={line.irpf_deduct} onChange={(e) => lineChange(index, "irpf_deduct", Number(e.target.value))} />}
                        </FormField>
                        <FormField label="Deducible IVA (%)">
                          {(props) => <Input {...props} type="number" inputMode="numeric" min="0" max="100" required className="text-right tabular" value={line.vat_deduct} onChange={(e) => lineChange(index, "vat_deduct", Number(e.target.value))} />}
                        </FormField>
                      </>
                    )}
                  </div>
                </fieldset>
              ))}
              <FormField
                label="Retención IRPF (€)"
                hint={form.kind === "expense" ? "Retención practicada al proveedor; no se resta de tu Modelo 130." : "Retención soportada en este ingreso."}
              >
                {(props) => <MoneyInput {...props} required value={form.withholding} onChange={(e) => change("withholding", e.target.value)} />}
              </FormField>
              <dl className="flex items-center justify-between gap-3 rounded-xl bg-primary px-4 py-3.5 text-primary-foreground">
                <dt className="text-sm text-primary-foreground/80">Base + IVA − retención</dt>
                <dd className="text-xl font-semibold tabular">{money(total)}</dd>
              </dl>
            </section>

            <FormField label="Notas">
              {(props) => (
                <textarea {...props} rows={2} maxLength={2000} value={form.note} onChange={(e) => change("note", e.target.value)} className="min-h-20 w-full rounded-lg border border-input bg-card px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
              )}
            </FormField>

            {reading?.fields && (
              <details data-testid="extraction-review" className="rounded-xl border border-border bg-card text-sm">
                <summary className="flex min-h-12 cursor-pointer items-center px-4 font-medium">Datos detectados · {reading.engine}</summary>
                <div className="flex flex-col gap-3 border-t border-border p-4">
                  <p className="text-muted-foreground">Los campos que has editado se conservan. Puedes aplicar una propuesta concreta aquí.</p>
                  <dl className="flex flex-col gap-2">
                    {suggestions.map((suggestion) => (
                      <div key={suggestion.key} className="flex items-center gap-3 rounded-lg bg-muted/60 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <dt className="text-xs text-muted-foreground">{documentFieldLabels[suggestion.key]}</dt>
                          <dd className="truncate font-medium">
                            {suggestion.key === "lines"
                              ? suggestion.value.map((l) => `${money(cents(l.base))} · IVA ${l.vat_rate}%`).join(" / ")
                              : suggestion.key === "withholding"
                                ? money(cents(suggestion.value))
                                : suggestion.value}
                          </dd>
                          {reading.evidence?.[suggestion.key]?.method === "calculated" && <dd className="text-xs text-muted-foreground">Calculado a partir del porcentaje leído.</dd>}
                        </div>
                        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => change(suggestion.key, suggestion.value)} aria-label={`Aplicar propuesta: ${documentFieldLabels[suggestion.key]}`}>
                          Aplicar
                        </Button>
                      </div>
                    ))}
                  </dl>
                  {suggestions.length === 0 && <p>No se han reconocido campos. Prueba la lectura con IA o completa los datos a mano.</p>}
                  <p className="text-muted-foreground">Comprueba también los porcentajes de deducibilidad antes de confirmar.</p>
                </div>
              </details>
            )}

            {(initial.status === "confirmed" || reviewHistory.length > 0) && (
              <section aria-label="Historial del registro" className="flex flex-col gap-2 text-sm">
                {initial.status === "confirmed" && <p className="text-muted-foreground">Guardar como borrador retira este registro de los cálculos hasta que lo vuelvas a confirmar.</p>}
                {reviewHistory.length > 0 && (
                  <details className="rounded-xl border border-border bg-card">
                    <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium">Historial del registro ({reviewHistory.length})</summary>
                    <ol className="flex flex-col gap-2 border-t border-border p-4">
                      {reviewHistory.map((entry, index) => (
                        <li key={index}>
                          <p className="font-medium">{reviewActions[entry.action] || entry.action}</p>
                          <p className="text-xs text-muted-foreground">{entry.actor_name} · {new Date(entry.at * 1000).toLocaleString("es-ES")} · Versión {entry.version}</p>
                          {entry.comment && <p className="text-xs">{entry.comment}</p>}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </section>
            )}

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-4 has-[:checked]:border-primary has-[:checked]:bg-accent">
              <input ref={reviewBox} type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
              <span className="text-sm font-medium">He comprobado el original, los importes y su deducibilidad.</span>
            </label>
            {error && <Notice tone="error">{error}</Notice>}
          </div>
        </div>

        <footer className="safe-bottom shrink-0 border-t border-border bg-card px-4 py-3 sm:px-6">
          {!checked && navigator.onLine && (
            <button
              type="button"
              className="mb-2 w-full text-center text-xs text-muted-foreground underline-offset-4 hover:underline sm:hidden"
              onClick={() => {
                reviewBox.current?.scrollIntoView({ block: "center" });
                reviewBox.current?.focus();
              }}
            >
              Marca «He comprobado el original» para registrar
            </button>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            {initial.id && (
              <Button type="button" variant="ghost" className="text-destructive sm:mr-auto" disabled={busy} onClick={remove}>
                <Trash2 data-icon="inline-start" aria-hidden="true" />
                {initial.status === "draft" ? "Eliminar borrador" : initial.kind === "expense" ? "Eliminar gasto" : "Eliminar factura"}
              </Button>
            )}
            {!checked && navigator.onLine && (
              <button
                type="button"
                className="hidden text-xs text-muted-foreground underline-offset-4 hover:underline sm:ml-auto sm:block"
                onClick={() => {
                  reviewBox.current?.scrollIntoView({ block: "center" });
                  reviewBox.current?.focus();
                }}
              >
                Marca «He comprobado el original» para registrar
              </button>
            )}
            <div className={cn("flex gap-2", checked && "sm:ml-auto")}>
              <Button type="button" variant="outline" disabled={busy} onClick={() => save("draft")} className="shrink-0 px-3 sm:px-4">
                Guardar borrador
              </Button>
              <Button type="submit" disabled={busy || !checked || !navigator.onLine} className="flex-1 px-3 sm:flex-none sm:px-4">
                <Check data-icon="inline-start" aria-hidden="true" className="hidden sm:block" /> Confirmar y registrar
              </Button>
            </div>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
