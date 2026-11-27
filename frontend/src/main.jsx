import Login from "./auth/Login";
import ReportSharing from "./ReportSharing";
import InvoiceEditor from "./invoices/InvoiceEditor";
import { api } from "./lib/api";
import { money, decimal, cents } from "./lib/format";
import { Button, Field, ErrorBox } from "./components/ui";
import { useSession } from "./auth/useSession";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Files,
  ChartNoAxesCombined,
  Settings,
  ChevronDown,
  Info,
  LogOut,
  Plus,
  Upload,
  Printer,
  FileText,
  Check,
  ArrowRight,
  Download,
  WifiOff,
  Search,
  ShieldCheck,
  ChevronRight,
  LoaderCircle,
} from "lucide-react";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import "./styles.css";
import UnattachedDocuments from "./UnattachedDocuments";
import FinancialDashboard from "./FinancialDashboard";
import InvoiceChecks from "./InvoiceChecks";
import FiscalHelp, { FiscalReadiness } from "./FiscalHelp";
import { drafts, removeDraft, clearDrafts } from "./offline";

function App() {
  const { user, setUser, loading, signIn, signOut, endSession } = useSession({
    onEnded: () => resetSession(),
  });
  const [page, setPage] = useState("home"),
    [invoices, setInvoices] = useState([]),
    [unattached, setUnattached] = useState([]),
    [summary, setSummary] = useState(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [editor, setEditor] = useState(null),
    [online, setOnline] = useState(navigator.onLine),
    [queue, setQueue] = useState([]),
    [busy, setBusy] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear()),
    [quarter, setQuarter] = useState(
      Math.ceil((new Date().getMonth() + 1) / 3),
    );
  const loadSequence = useRef(0);
  const load = async () => {
    const sequence = ++loadSequence.current;
    setError("");
    try {
      const [rows, totals, documents] = await Promise.all([
        api("/invoices"),
        api(`/summary?year=${year}&quarter=${quarter}`),
        api("/documents"),
      ]);
      if (sequence !== loadSequence.current) return;
      setInvoices(rows);
      setSummary(totals);
      setUnattached(documents);
    } catch (e) {
      if (sequence === loadSequence.current) setError(e.message);
    }
  };
  const resetSession = () => {
    ++loadSequence.current;
    setPage("home"); setQueue([]); setEditor(null); setInvoices([]);
    setUnattached([]); setSummary(null);
  };
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  useEffect(() => {
    let cancelled = false;
    if (user) {
      load();
      drafts(user.id)
        .then((rows) => {
          if (!cancelled) setQueue(rows);
        })
        .catch((e) => {
          if (!cancelled) setError(e.message);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [user, year, quarter, online]);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => setNotice(""), 6000);
      return () => clearTimeout(id);
    }
  }, [notice]);
  const logout = async () => {
    if (
      queue.length &&
      !window.confirm(
        "Hay borradores sin sincronizar. Si cierras sesión se eliminarán de este dispositivo. ¿Continuar?",
      )
    )
      return;
    try {
      await signOut(user.id);
    } catch (e) {
      setError(e.message);
    }
  };
  const sync = async () => {
    setBusy(true);
    setError("");
    try {
      for (const item of queue) {
        // Drafts stored by older versions may still carry a review action.
        const { review_action: _legacy, ...payload } = item.payload;
        await api("/invoices", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        await removeDraft(item.key);
      }
      setQueue(await drafts(user.id));
      await load();
      setNotice("Borradores sincronizados. Ya puedes revisarlos.");
    } catch (e) {
      setError(e.message);
      setQueue(await drafts(user.id));
    } finally {
      setBusy(false);
    }
  };
  const saved = async (message) => {
    setEditor(null);
    setNotice(message);
    setQueue(await drafts(user.id));
    if (navigator.onLine) await load();
  };
  if (loading)
    return (
      <div className="loading">
        <LoaderCircle className="spin" /> Abriendo tu espacio…
      </div>
    );
  if (!user)
    return (
      <Login
        onLogin={signIn}
        online={online}
      />
    );
  const period = invoices.filter(
    (i) =>
      i.date.startsWith(String(year)) &&
      Math.ceil(Number(i.date.slice(5, 7)) / 3) === quarter,
  );
  const titles = {
    pending: "Documentos pendientes",
    home: "Tu trimestre, en orden.",
    invoices: "Facturas y gastos",
    tax: "Resumen fiscal",
    settings: "Editar perfil",
    information: "Información de tu cuenta",
  };
  return (
    <div className="app">
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setPage("home");
          }}
        >
          <img src="/icon.svg" alt="" />
          Cuentas<span>facturas y gastos</span>
        </a>
        <nav aria-label="Navegación principal">
          {[
            ["home", LayoutDashboard, "Vista general", "Inicio"],
            ["invoices", Files, "Facturas y gastos", "Facturas"],
            ["tax", ChartNoAxesCombined, "Resumen fiscal", "Impuestos"],
          ].map(([key, Icon, label, short]) => (
            <button
              key={key}
              data-page={key}
              aria-current={page === key || (key === "invoices" && page === "pending") ? "page" : undefined}
              aria-describedby={key === "invoices" && summary?.pending > 0 ? `nav-count-${key}` : undefined}
              onClick={() => setPage(key)}
            >
              <Icon size={19} aria-hidden="true" />
              <span className="nav-label">{label}</span>
              <span className="nav-short" aria-hidden="true">{short}</span>
              {key === "invoices" && summary?.pending > 0 && (
                <><b aria-hidden="true" title={`${summary.pending} por revisar`}>{summary.pending}</b><span id="nav-count-invoices" hidden>{summary.pending} por revisar</span></>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <p>
            <ShieldCheck size={17} /> Tu espacio privado
          </p>
          <small>Documentos privados de tu cuenta.</small>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <span className="breadcrumb">
            Mi actividad <ChevronRight size={14} aria-hidden="true" />{" "}
            {page === "home" ? "Vista general" : titles[page]}
          </span>
          <div className="topbar-actions">
            <div className="period" hidden={["pending", "settings", "information"].includes(page)}>
              <label className="sr-only" htmlFor="quarter">
                Trimestre
              </label>
              <select
                id="quarter"
                value={quarter}
                onChange={(e) => setQuarter(Number(e.target.value))}
              >
                {[1, 2, 3, 4].map((q) => (
                  <option key={q} value={q}>
                    {q}.º trimestre
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="year">
                Ejercicio
              </label>
              <input
                id="year"
                type="number"
                min="2000"
                max="2100"
                value={year}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  if (value >= 2000 && value <= 2100) setYear(value);
                }}
              />
            </div>
            <AccountMenu
              user={user}
              onNavigate={setPage}
              onLogout={logout}
            />
          </div>
        </header>
        <div className="workspace">
          {!online && (
            <p className="banner">
              <WifiOff size={18} /> Sin conexión. Puedes guardar nuevos
              borradores en este dispositivo. Para cargar documentos o confirmar
              registros, vuelve a conectarte.
            </p>
          )}
          {queue.length > 0 && (
            <div className="banner">
              <span>
                {queue.length === 1 ? "1 borrador guardado" : `${queue.length} borradores guardados`} en este dispositivo.
              </span>
              <Button disabled={!online || busy} onClick={sync}>
                Sincronizar
              </Button>
            </div>
          )}
          <ErrorBox message={error} />
          <div className="page-heading">
            <div>
              <h1>{titles[page]}</h1>
              <p>
                {page === "home"
                  ? `Lo importante de tu actividad · ${year} / T${quarter}`
                  : page === "invoices"
                    ? "Cada documento, revisado y en su sitio."
                    : page === "tax"
                      ? "Estimaciones con el detalle de los registros revisados."
                      : page === "pending"
                        ? "Borradores de todos los periodos. No cuentan en tus impuestos hasta que los confirmes."
                        : "La configuración de esta cuenta es independiente."}
              </p>
            </div>
            {!["settings", "information"].includes(page) && (
              <Button
                className="primary"
                icon={Plus}
                onClick={() => setEditor({})}
              >
                Añadir documento
              </Button>
            )}
          </div>
          {page === "home" &&
            summary &&
            summary.year === year &&
            summary.quarter === quarter && (
              <>
                <section className={`next-step ${summary.pending ? "has-pending" : ""}`} aria-label="Siguiente paso">
                  <div className="step-icon" aria-hidden="true">
                    {summary.pending ? <FileText size={24} /> : <Check size={24} />}
                  </div>
                  <div>
                    <h2>
                      {summary.pending
                        ? `${summary.pending} ${summary.pending === 1 ? "documento por revisar" : "documentos por revisar"}`
                        : "Todo revisado"}
                    </h2>
                    <p>
                      {summary.pending
                        ? "Comprueba los datos extraídos antes de incorporarlos a tus cuentas. Hasta entonces no cuentan en tus impuestos."
                        : "Sube una foto o un PDF de tu próxima factura y revisa su información desde aquí."}
                    </p>
                  </div>
                  <Button
                    className={summary.pending ? "primary" : ""}
                    icon={summary.pending ? undefined : Upload}
                    iconEnd={summary.pending ? ArrowRight : undefined}
                    onClick={() =>
                      summary.pending
                        ? setPage("pending")
                        : setEditor({ upload: true })
                    }
                  >
                    {summary.pending
                      ? "Revisar documentos"
                      : "Subir una factura"}
                  </Button>
                </section>
                <FinancialDashboard summary={summary} year={year} quarter={quarter} api={api} reload={load} online={online}>
                  <div className="tax-preview">
                    <h2>Previsión de impuestos<span className="tax-period">{quarter}.º trimestre · {year}</span></h2>
                    <div className="tax-number">
                      {summary.reserve_complete
                        ? money(summary.tax_reserve)
                        : summary.vat_reserve !== null ||
                            summary.irpf_reserve !== null
                          ? money(summary.known_reserve)
                          : "Por configurar"}
                    </div>
                    <p>
                      {summary.reserve_complete
                        ? "Objetivo de reserva para este trimestre"
                        : "Previsión parcial · faltan datos fiscales"}
                    </p>
                    <dl className="reserve-breakdown">
                      <div>
                        <dt>IVA a ingresar</dt>
                        <dd>
                          {summary.vat_reserve === null
                            ? "Por configurar"
                            : money(summary.vat_reserve)}
                        </dd>
                      </div>
                      <div>
                        <dt>IRPF · pago fraccionado</dt>
                        <dd>
                          {summary.irpf_reserve === null
                            ? "Por configurar"
                            : summary.irpf_required === "no"
                              ? "Exoneración indicada"
                              : money(summary.irpf_reserve)}
                        </dd>
                      </div>
                    </dl>
                    <button
                      className="text-button"
                      onClick={() =>
                        setPage(summary.reserve_complete ? "tax" : "settings")
                      }
                    >
                      {summary.reserve_complete
                        ? "Ver el detalle"
                        : "Completar perfil fiscal"}
                      <ArrowRight size={17} />
                    </button>
                    <small>
                      Estimación de IVA y pago fraccionado de IRPF. No incluye
                      la Renta anual ni otras obligaciones. Los saldos negativos
                      de IVA no reducen la reserva de IRPF.
                    </small>
                  </div>
                </FinancialDashboard>
                <SavingsTracker
                  key={`${year}-${quarter}`}
                  summary={summary}
                  year={year}
                  quarter={quarter}
                  reload={load}
                  online={online}
                />
                <section className="recent-records">
                  <div className="section-label">
                    <h2>Últimos movimientos</h2>
                    <button
                      className="text-button"
                      onClick={() => setPage("invoices")}
                    >
                      Ver todos <ArrowRight size={16} />
                    </button>
                  </div>
                  <InvoiceTable
                    items={period.slice(0, 6)}
                    onEdit={setEditor}
                    onNew={() => setEditor({})}
                  />
                </section>
                <div className="footnote">
                  <ShieldCheck size={16} />
                  <p>
                    Solo los registros revisados actualizan tus estimaciones. Tú
                    decides qué entra en tus cuentas.
                  </p>
                </div>
              </>
            )}
          {["invoices", "pending"].includes(page) && unattached.length > 0 && (
            <UnattachedDocuments key={`unattached-${user.id}`} items={unattached} api={api} onOpen={d => setEditor({ document_id: d.id, reextract: true })} onDeleted={load} />
          )}
          {page === "pending" && <InvoiceTable items={invoices.filter((i) => i.status === "draft")} onEdit={setEditor} onNew={() => setEditor({})} />}
          {page === "invoices" && (
            <InvoiceList
              items={period}
              onEdit={setEditor}
              onNew={() => setEditor({})}
              year={year}
              quarter={quarter}
            />
          )}
          {page === "invoices" && (
            <section className="quarter-tools" aria-labelledby="quarter-tools-title">
              <div className="quarter-tools-heading">
                <h2 id="quarter-tools-title">Entregar y comprobar · T{quarter} {year}</h2>
                <p>Lo que llevas a tu gestor: la carpeta del trimestre, un informe para compartir y la comprobación con los originales.</p>
              </div>
              <div className="quarter-tools-grid">
                <QuarterPacket year={year} quarter={quarter} />
                <ReportSharing key={`${year}-${quarter}`} year={year} quarter={quarter} />
              </div>
              <InvoiceChecks key={`invoice-checks-${user.id}`} items={invoices} online={online} onEdit={setEditor} onCorrected={load} />
            </section>
          )}
          {page === "tax" &&
            summary &&
            summary.year === year &&
            summary.quarter === quarter && (
              <Tax
                summary={summary}
                user={user}
                year={year}
                quarter={quarter}
                reload={load}
                onSettings={() => setPage("settings")}
              />
            )}
          {page === "information" && (
            <>
              <AccountInformation user={user} />
              <ActivityHistory />
              <InstallApp />
            </>
          )}
          {page === "settings" && (
            <>
              <Profile
                user={user}
                onSave={(profile) => {
                  setUser({ ...user, profile });
                  setNotice("Perfil actualizado.");
                }}
              />
              <PasswordForm />
              {(
                <DeleteAccountForm
                  onDelete={async (body) => {
                    const result = await api("/account", {
                      method: "DELETE",
                      body: JSON.stringify(body),
                    });
                    try {
                      await clearDrafts(user.id);
                    } catch {
                      window.alert(
                        "No se han podido borrar los borradores locales. Borra los datos de este sitio en el navegador.",
                      );
                    }
                    endSession();
                    window.alert(
                      result.documents_pending
                        ? "Tu cuenta se ha eliminado. Quedan archivos pendientes de eliminación física; contacta con el administrador. Las copias de seguridad caducan en 14 días."
                        : "Tu cuenta y sus documentos se han eliminado. Las copias de seguridad caducan en 14 días.",
                    );
                  }}
                />
              )}
            </>
          )}
        </div>
      </main>
      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
        </div>
      )}
      {editor && (
        <InvoiceEditor
          initial={editor}
          user={user}
          onClose={() => { setEditor(null); if (navigator.onLine) load(); }}
          onSave={saved}
        />
      )}
    </div>
  );
}
function AccountMenu({ user, onNavigate, onLogout }) {
  const [open, setOpen] = useState(false);
  const container = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event) => {
      if (!container.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const navigate = (page) => {
    setOpen(false);
    onNavigate(page);
    trigger.current?.focus();
  };
  return (
    <div
      className="account-menu"
      ref={container}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        className="account-trigger"
        ref={trigger}
        aria-label="Opciones de mi cuenta"
        aria-expanded={open}
        aria-controls="account-options"
        onClick={() => setOpen(!open)}
      >
        <span className="avatar" aria-hidden="true">
          {user.name.slice(0, 1)}
        </span>
        <span className="account-name">{user.name}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div
          className="account-dropdown"
          id="account-options"
          role="group"
          aria-label="Opciones de mi cuenta"
        >
          <div className="account-identity">
            <strong>{user.name}</strong>
            <small>{user.email}</small>
          </div>
          <button onClick={() => navigate("settings")}>
            <Settings size={18} />
            Editar perfil
          </button>
          <button onClick={() => navigate("information")}>
            <Info size={18} />
            Información
          </button>
          <div className="account-divider" />
          <button
            className="danger"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
          >
            <LogOut size={18} />
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}
const activityLabels = {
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
function ActivityHistory() {
  const [history, setHistory] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const show = async () => {
    setBusy(true);
    setError("");
    try {
      setHistory(await api("/activity"));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="settings-form">
      <h2>Actividad reciente</h2>
      <p>Últimas acciones de tu cuenta, con su fecha.</p>
      <ErrorBox message={error} />
      <Button disabled={busy} onClick={show}>
        Consultar últimas acciones
      </Button>
      {history && (
        <ul className="activity-list">
          {history.map((entry, index) => (
            <li key={index}>
              {activityLabels[entry.action] || entry.action}
              <small>{new Date(entry.at * 1000).toLocaleString("es-ES")}</small>
            </li>
          ))}
          {!history.length && <li>No hay acciones registradas.</li>}
        </ul>
      )}
    </section>
  );
}
function InstallApp() {
  const [prompt, setPrompt] = useState(window.cuentasInstallPrompt || null);
  const [installed, setInstalled] = useState(
    window.matchMedia("(display-mode: standalone)").matches ||
      navigator.standalone,
  );
  useEffect(() => {
    const ready = () => setPrompt(window.cuentasInstallPrompt);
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
    <section className="settings-form">
      <h2>Cuentas en tu móvil</h2>
      {installed ? (
        <p>La app está abierta en modo instalado.</p>
      ) : (
        <>
          {prompt && (
            <Button
              onClick={async () => {
                await prompt.prompt();
                await prompt.userChoice;
                window.cuentasInstallPrompt = null;
                setPrompt(null);
              }}
            >
              Instalar Cuentas
            </Button>
          )}
          <p>
            En iPhone: abre esta web en Safari → Compartir → Añadir a la
            pantalla de inicio. En Android: menú del navegador → Instalar
            aplicación o Añadir a la pantalla de inicio.
          </p>
        </>
      )}
      <p>
        Puedes preparar borradores sin conexión mientras mantengas la app
        abierta. Para iniciar sesión, subir fotos, leer documentos o descargar
        el trimestre necesitas internet.
      </p>
    </section>
  );
}
function AccountInformation({ user }) {
  return (
    <section className="settings-form account-information">
      <h2>Tu espacio en Cuentas</h2>
      <dl>
        <div>
          <dt>Nombre</dt>
          <dd>{user.name}</dd>
        </div>
        <div>
          <dt>Identificador de acceso</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt>Versión</dt>
          <dd>0.1.0</dd>
        </div>
      </dl>
      <h3>Documentos y privacidad</h3>
      <p>
        Tus documentos están separados de los de otras cuentas. La lectura de
        fotos y PDF incluye lectura automática con OpenAI al subir o abrir un documento. El resultado se guarda para evitar lecturas repetidas; si falla, se ofrece lectura local y revisión manual.
      </p>
      <h3>Estimaciones fiscales</h3>
      <p>
        Los resúmenes son orientativos y solo incluyen registros revisados.
        Cuentas no presenta declaraciones a Hacienda. Confirma tu régimen en
        «Editar perfil» antes de utilizar las estimaciones.
      </p>
      <h3>Acceso a tu cuenta</h3>
      <p>
        Puedes cambiar tu contraseña desde «Editar perfil». Si pierdes el
        acceso, contacta con el administrador del servidor.
      </p>
    </section>
  );
}

function SavingsTracker({ summary, year, quarter, reload, online }) {
  const [amount, setAmount] = useState(decimal(summary.saved_amount));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    setAmount(decimal(summary.saved_amount));
  }, [summary.saved_amount]);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await api(`/savings/${year}/${quarter}`, {
        method: "PUT",
        body: JSON.stringify({ amount: cents(amount) }),
      });
      await reload();
      setSaved(true);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="savings-tracker" aria-label="Tu reserva para impuestos">
      <div className="savings-heading">
        <h2>Tu reserva para impuestos</h2>
        <p>
          Indica el total que ya has apartado para T{quarter} de {year}. Este
          registro no mueve dinero ni modifica tus impuestos.
        </p>
      </div>
      <div className="savings-layout">
        <form onSubmit={submit}>
          <Field label="Ya he apartado (€)">
            <input
              type="number"
              min="0"
              max="10000000"
              step="0.01"
              required
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setSaved(false);
              }}
            />
          </Field>
          <Button type="submit" disabled={busy || !online}>
            {busy ? "Guardando…" : "Actualizar reserva"}
          </Button>
        </form>
        <dl>
          <div>
            <dt>Guardado</dt>
            <dd>{money(summary.saved_amount)}</dd>
          </div>
          <div>
            <dt>
              {summary.reserve_complete
                ? "Te falta apartar"
                : "Pendiente de calcular"}
            </dt>
            <dd>
              {summary.remaining_to_save === null
                ? "—"
                : money(summary.remaining_to_save)}
            </dd>
          </div>
        </dl>
      </div>
      {!summary.adjustments_reviewed && (
        <p className="reserve-note">
          Revisa retenciones, pagos anteriores y ajustes en Resumen fiscal para
          afinar el objetivo.
        </p>
      )}
      {!summary.reserve_complete && (
        <p className="reserve-note">
          Completa el perfil fiscal para calcular el objetivo total. Tu ahorro
          queda guardado igualmente.
        </p>
      )}
      <ErrorBox message={error} />
      {saved && (
        <p className="save-status" role="status">
          Reserva actualizada.
        </p>
      )}
    </section>
  );
}

function InvoiceTable({ items, onEdit, onNew }) {
  if (!items.length)
    return (
      <div className="empty">
        <FileText size={32} />
        <h3>Aquí empieza tu registro</h3>
        <p>
          Añade tu primera factura o gasto. Aparecerá aquí para que puedas
          revisarlo.
        </p>
        <Button onClick={onNew} icon={Plus}>
          Añadir un documento
        </Button>
      </div>
    );
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Documento / tercero</th>
            <th className="col-date">Fecha</th>
            <th className="col-kind">Tipo</th>
            <th className="col-status">Estado</th>
            <th className="numeric">Total</th>
            <th className="col-action">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => {
            const date = new Date(i.date + "T12:00:00").toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" });
            const kind = i.kind === "income" ? "Ingreso" : "Gasto";
            const state = i.status === "draft" ? "Por revisar" : "Revisado";
            return (
            <tr key={i.id} className={i.status === "draft" ? "is-draft" : undefined}>
              <td>
                <button className="row-link" onClick={() => onEdit(i)}>
                  {i.party || "Tercero por completar"}
                </button>
                <small>
                  {i.number || "Sin número"} · {i.category}
                </small>
                <small className="row-meta">
                  {date} · <span className={"type " + i.kind}>{kind}</span> · <span className={"status " + i.status}>{state}</span>
                </small>
              </td>
              <td className="col-date">{date}</td>
              <td className="col-kind">
                <span className={"type " + i.kind}>{kind}</span>
              </td>
              <td className="col-status">
                <span className={"status " + i.status}>{state}</span>
              </td>
              <td className="numeric">
                <strong>{money(i.total)}</strong>
              </td>
              <td className="col-action">
                <button
                  className="icon-button"
                  aria-label={`Abrir ${i.number || "documento"} · ${i.party || "sin tercero"}`}
                  onClick={() => onEdit(i)}
                >
                  <ChevronRight size={18} />
                </button>
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
function QuarterPacket({ year, quarter }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const download = async (format) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/quarter-packet?year=${year}&quarter=${quarter}&format=${format}`,
      );
      if (!response.ok) {
        const body = await response.json();
        throw new Error(body.detail || "No se pudo descargar el trimestre.");
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `cuentas-${year}-T${quarter}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="quarter-packet">
      <div>
        <h3>Carpeta del trimestre</h3>
        <p>
          PDF único con fichas, notas y originales de todos los registros del
          trimestre, incluidos los borradores. El ZIP añade originales y datos
          completos.
        </p>
        <small>
          No incluye documentos sin asociar ni borradores sin sincronizar.
        </small>
      </div>
      <div className="packet-actions">
        <Button
          disabled={busy || !navigator.onLine}
          icon={Printer}
          onClick={() => download("pdf")}
        >
          {busy ? "Preparando…" : "PDF para imprimir"}
        </Button>
        <Button
          disabled={busy || !navigator.onLine}
          icon={Download}
          onClick={() => download("zip")}
        >
          Descargar carpeta ZIP
        </Button>
      </div>
      <ErrorBox message={error} />
    </section>
  );
}
function InvoiceList({ items, onEdit, onNew, year, quarter }) {
  const [filter, setFilter] = useState("all"),
    [search, setSearch] = useState("");
  const shown = items.filter(
    (i) =>
      (filter === "all" || i.kind === filter || i.status === filter) &&
      `${i.party} ${i.number} ${i.nif}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <section className="invoice-list" aria-label={`Registros del ${quarter}.º trimestre de ${year}`}>
      <div className="list-tools">
        <div className="tabs" aria-label="Filtrar documentos">
          {[
            ["all", "Todos"],
            ["income", "Ingresos"],
            ["expense", "Gastos"],
            ["draft", "Por revisar"],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={filter === value}
              className={filter === value ? "active" : ""}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <a
          className="button"
          href={`/api/export?year=${year}&quarter=${quarter}`}
        >
          <Download size={16} /> Exportar CSV
        </a>
      </div>
      <label className="search">
        <Search size={18} />
        <input
          aria-label="Buscar facturas"
          placeholder="Buscar por tercero, número o NIF…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {items.length && !shown.length ? (
        <div className="empty">
          <h3>No hay coincidencias</h3>
          <p>Prueba con otra búsqueda o cambia el filtro.</p>
        </div>
      ) : (
        <InvoiceTable items={shown} onEdit={onEdit} onNew={onNew} />
      )}
    </section>
  );
}
function Profile({ user, onSave }) {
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
function DeleteAccountForm({ onDelete }) {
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

function PasswordForm() {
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
function Tax({ summary: s, user, year, quarter, reload, onSettings }) {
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

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  window.cuentasInstallPrompt = event;
  window.dispatchEvent(new Event("cuentas-install-ready"));
});
createRoot(document.getElementById("root")).render(<App />);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () =>
    navigator.serviceWorker
      .register("/sw.js?v=20", { updateViaCache: "none" })
      .catch(() => {}),
  );
