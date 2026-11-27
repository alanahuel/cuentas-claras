import { useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { Check, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/app/primitives";
import { PeriodPicker } from "@/components/app/PeriodPicker";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/api";
import InvoiceEditor from "@/invoices/InvoiceEditor";
import AccountMenu from "@/features/account/AccountMenu";
import { useLedger } from "./ledger";
import { paths, screenFor, screens, type ScreenInfo } from "./routes";

const isCurrent = (entry: ScreenInfo, current: ScreenInfo) =>
  entry.path === current.path ||
  (entry.path === paths.invoices && current.path === paths.pending) ||
  (entry.path === paths.account && current.path === paths.information);

/** Layout shared by every signed-in screen. Mobile first: top bar + bottom tabs; sidebar from `lg`. */
export default function AppShell({ onLogout }: { onLogout: () => Promise<void> }) {
  const { user, period, setPeriod, summary, online, queue, syncing, syncDrafts, error, setError, editor, openEditor, closeEditor, notice, notify, reload, refreshDrafts } = useLedger();
  const location = useLocation();
  const screen = screenFor(location.pathname);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const pending = summary?.pending ?? 0;
  const logout = () => {
    if (queue.length && !window.confirm("Hay borradores sin sincronizar. Si cierras sesión se eliminarán de este dispositivo. ¿Continuar?")) return;
    onLogout().catch((e) => setError(errorMessage(e)));
  };
  const tabs = screens.filter((s) => s.nav);

  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2">
        Saltar al contenido
      </a>

      {/* Desktop sidebar */}
      <div className="hidden border-r border-sidebar-border bg-sidebar lg:block">
      <aside className="sticky top-0 flex h-dvh flex-col gap-7 px-4 py-6">
        <Brand />
        {screen.canAdd && (
          <Button className="w-full" onClick={() => openEditor({})}>
            <Plus data-icon="inline-start" aria-hidden="true" /> Añadir documento
          </Button>
        )}
        <nav aria-label="Navegación principal" className="flex flex-col gap-1">
          {tabs.filter((s) => !s.nav!.mobileOnly).map((s) => {
            const Icon = s.nav!.icon;
            const current = isCurrent(s, screen);
            return (
              <NavLink
                key={s.path}
                to={s.path}
                end
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground/80 no-underline transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  current && "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground",
                )}
              >
                <Icon className="size-4.5" aria-hidden="true" />
                {s.nav!.label}
                {s.path === paths.invoices && pending > 0 && (
                  <>
                    <span aria-hidden="true" className="ml-auto grid min-w-5 place-items-center rounded-full bg-expense px-1.5 text-[0.7rem] font-semibold leading-5 text-white">{pending}</span>
                    <span className="sr-only">, {pending} por revisar</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
        <p className="mt-auto flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          Tus documentos son privados y solo los ve tu cuenta.
        </p>
      </aside>
      </div>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur">
          <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-2 px-4 sm:h-16 sm:px-6">
            <div className="lg:hidden">
              <Brand compact />
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              {screen.periodic && <PeriodPicker period={period} onChange={setPeriod} />}
              <AccountMenu user={user} onLogout={logout} />
            </div>
          </div>
        </header>

        <main id="contenido" className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-8 lg:pb-12">
          <div className="mb-5 sm:mb-7">
            <h1 className="text-[1.7rem] font-semibold leading-tight tracking-tight text-balance sm:text-4xl">{screen.title}</h1>
            <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">{screen.subtitle(period)}</p>
          </div>
          {(!online || queue.length > 0 || error) && (
            <div className="mb-5 flex flex-col gap-3">
              {!online && (
                <Notice tone="offline" role="status">
                  Sin conexión. Puedes guardar borradores en este dispositivo; para subir documentos o confirmar registros, vuelve a conectarte.
                </Notice>
              )}
              {queue.length > 0 && (
                <Notice
                  tone="warning"
                  action={
                    <Button size="sm" variant="outline" disabled={!online || syncing} onClick={syncDrafts}>
                      Sincronizar
                    </Button>
                  }
                >
                  {queue.length === 1 ? "1 borrador guardado" : `${queue.length} borradores guardados`} en este dispositivo.
                </Notice>
              )}
              {error && <Notice tone="error">{error}</Notice>}
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom tabs, with the primary action in the middle */}
      <nav aria-label="Navegación principal" className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur lg:hidden">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-stretch px-1">
          {[tabs[0], tabs[1], null, tabs[2], tabs[3]].map((item) => {
            if (!item)
              return (
                <div key="add" className="grid place-items-center">
                  <Button className="-mt-6 size-14 rounded-full p-0 shadow-lg shadow-primary/30" aria-label="Añadir documento" onClick={() => openEditor({})}>
                    <Plus className="size-6" aria-hidden="true" />
                  </Button>
                </div>
              );
            const Icon = item.nav!.icon;
            const current = isCurrent(item, screen);
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end
                aria-current={current ? "page" : undefined}
                aria-label={item.nav!.label}
                className={cn("relative flex flex-col items-center justify-center gap-0.5 text-[0.7rem] font-medium text-muted-foreground no-underline", current && "text-primary")}
              >
                <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", current && "bg-accent")}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span aria-hidden="true">{item.nav!.short}</span>
                {item.path === paths.invoices && pending > 0 && (
                  <span aria-hidden="true" className="absolute right-[calc(50%-1.5rem)] top-1.5 grid min-w-4.5 place-items-center rounded-full bg-expense px-1 text-[0.65rem] font-semibold leading-4.5 text-white">{pending}</span>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>

      {notice && (
        <div role="status" className="fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-md items-center gap-2.5 rounded-xl bg-foreground px-4 py-3 text-sm text-background shadow-lg lg:bottom-6">
          <Check className="size-4.5 shrink-0" aria-hidden="true" />
          {notice}
        </div>
      )}
      {editor && (
        <InvoiceEditor
          initial={editor}
          user={user}
          onClose={() => {
            closeEditor();
            if (navigator.onLine) reload();
          }}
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

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <NavLink to={paths.home} className="flex items-center gap-2.5 text-foreground no-underline" aria-label="Cuentas, ir al inicio">
      <img src="/icon.svg" alt="" className={compact ? "size-8" : "size-9"} />
      <span className="leading-none">
        <span className={cn("block font-semibold tracking-tight", compact ? "text-lg" : "text-xl")}>Cuentas</span>
        {!compact && <span className="mt-1 block text-[0.7rem] text-muted-foreground">facturas y gastos</span>}
      </span>
    </NavLink>
  );
}
