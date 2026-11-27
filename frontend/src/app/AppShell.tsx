import { useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { Check, ChevronRight, Plus, ShieldCheck, WifiOff } from "lucide-react";
import { Button, ErrorBox } from "../components/ui";
import InvoiceEditor from "../invoices/InvoiceEditor";
import AccountMenu from "../features/account/AccountMenu";
import { useLedger } from "./ledger";
import { paths, screenFor, screens } from "./routes";
import { validYear } from "../lib/period";
import { errorMessage } from "../lib/api";

/** Layout shared by every signed-in screen: navigation, period, status banners and the editor. */
export default function AppShell({ onLogout }: { onLogout: () => Promise<void> }) {
  const ledger = useLedger();
  const { user, period, setPeriod, summary, online, queue, syncing, syncDrafts, error, setError, editor, openEditor, closeEditor, notice, notify, reload, refreshDrafts } = ledger;
  const location = useLocation();
  const screen = screenFor(location.pathname);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const pending = summary?.pending ?? 0;
  return (
    <div className="app">
      <aside className="sidebar">
        <NavLink className="brand" to={paths.home}>
          <img src="/icon.svg" alt="" />
          Cuentas<span>facturas y gastos</span>
        </NavLink>
        <nav aria-label="Navegación principal">
          {screens.filter((s) => s.nav).map((s) => {
            const Icon = s.nav!.icon;
            const showCount = s.path === paths.invoices && pending > 0;
            const current = screen.path === s.path || (s.path === paths.invoices && screen.path === paths.pending);
            return (
              <NavLink
                key={s.path}
                to={s.path}
                end
                className="nav-item"
                aria-current={current ? "page" : undefined}
                aria-describedby={showCount ? "nav-count-invoices" : undefined}
              >
                <Icon size={19} aria-hidden="true" />
                <span className="nav-label">{s.nav!.label}</span>
                <span className="nav-short" aria-hidden="true">{s.nav!.short}</span>
                {showCount && (
                  <><b aria-hidden="true" title={`${pending} por revisar`}>{pending}</b><span id="nav-count-invoices" hidden>{pending} por revisar</span></>
                )}
              </NavLink>
            );
          })}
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
            {screen.nav?.label ?? screen.title}
          </span>
          <div className="topbar-actions">
            <div className="period" hidden={!screen.periodic}>
              <label className="sr-only" htmlFor="quarter">Trimestre</label>
              <select id="quarter" value={period.quarter} onChange={(e) => setPeriod({ ...period, quarter: Number(e.target.value) })}>
                {[1, 2, 3, 4].map((q) => <option key={q} value={q}>{q}.º trimestre</option>)}
              </select>
              <label className="sr-only" htmlFor="year">Ejercicio</label>
              <input
                id="year"
                type="number"
                inputMode="numeric"
                min="2000"
                max="2100"
                defaultValue={period.year}
                key={period.year}
                onBlur={(e) => {
                  const value = Number(e.target.value);
                  if (validYear(value)) setPeriod({ ...period, year: value });
                  else e.target.value = String(period.year);
                }}
                onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
              />
            </div>
            <AccountMenu
              user={user}
              onLogout={() => {
                if (queue.length && !window.confirm("Hay borradores sin sincronizar. Si cierras sesión se eliminarán de este dispositivo. ¿Continuar?")) return;
                onLogout().catch((e) => setError(errorMessage(e)));
              }}
            />
          </div>
        </header>
        <div className="workspace">
          {!online && (
            <p className="banner">
              <WifiOff size={18} /> Sin conexión. Puedes guardar nuevos borradores en este dispositivo. Para cargar documentos o confirmar registros, vuelve a conectarte.
            </p>
          )}
          {queue.length > 0 && (
            <div className="banner">
              <span>{queue.length === 1 ? "1 borrador guardado" : `${queue.length} borradores guardados`} en este dispositivo.</span>
              <Button disabled={!online || syncing} onClick={syncDrafts}>Sincronizar</Button>
            </div>
          )}
          <ErrorBox message={error} />
          <div className="page-heading">
            <div>
              <h1>{screen.title}</h1>
              <p>{screen.subtitle(period)}</p>
            </div>
            {screen.canAdd && (
              <Button className="primary" icon={Plus} onClick={() => openEditor({})}>Añadir documento</Button>
            )}
          </div>
          <Outlet />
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
          onClose={() => { closeEditor(); if (navigator.onLine) reload(); }}
          onSave={async (message) => {
            closeEditor();
            notify(message);
            await refreshDrafts();
            if (navigator.onLine) await reload();
          }}
        />
      )}
    </div>
  );
}
