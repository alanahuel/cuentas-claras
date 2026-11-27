import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Bottom sheet on phones, centred panel from `sm`. Built on the native
 * <dialog>: the browser makes the page inert, handles Escape and restores
 * focus. Radix Dialog/Sheet is avoided because its scroll lock injects a
 * <style> element that the app's Content-Security-Policy (style-src 'self')
 * blocks; the scroll lock lives in index.css instead.
 */
export function Sheet({ open, onOpenChange, title, description, children, footer, className }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={() => onOpenChange(false)}
      onClick={(event) => {
        // A click on the backdrop targets the dialog element itself.
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
      className={cn(
        "m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-card p-0 text-card-foreground shadow-xl backdrop:bg-foreground/40",
        "sm:m-auto sm:max-w-lg sm:rounded-2xl",
        "open:animate-in open:slide-in-from-bottom-8 open:fade-in-0 sm:open:slide-in-from-bottom-2",
        className,
      )}
    >
      <div className="safe-bottom flex flex-col">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <header className="flex items-start gap-3 px-5 pt-4 sm:pt-5">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight">{title}</h2>
            {description && <div id={descriptionId} className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</div>}
          </div>
          <Button variant="ghost" size="icon" className="-mr-2 -mt-1" aria-label="Cerrar" onClick={() => onOpenChange(false)}>
            <X aria-hidden="true" />
          </Button>
        </header>
        <div className="px-5 py-4">{children}</div>
        {footer && <footer className="border-t border-border px-5 py-4">{footer}</footer>}
      </div>
    </dialog>
  );
}
