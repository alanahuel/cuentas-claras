import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { MAX_YEAR, MIN_YEAR, quarterLabel, type Period } from "@/lib/period";
import { cn } from "@/lib/utils";

/** Compact "T3 · 2026" chip that opens quarter buttons and a year stepper. */
export function PeriodPicker({ period, onChange, className }: { period: Period; onChange: (period: Period) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const { year, quarter } = period;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn("gap-1.5 rounded-full bg-card px-3 font-semibold tabular", className)}
          aria-label={`Periodo: ${quarterLabel(quarter)} de ${year}. Cambiar periodo`}
        >
          <CalendarDays className="text-muted-foreground" aria-hidden="true" />
          T{quarter} · {year}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(20rem,calc(100vw-2rem))] gap-4 p-4">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon" aria-label="Año anterior" disabled={year <= MIN_YEAR} onClick={() => onChange({ year: year - 1, quarter })}>
            <ChevronLeft />
          </Button>
          <p className="text-base font-semibold tabular" aria-live="polite">
            <span className="sr-only">Ejercicio </span>
            {year}
          </p>
          <Button variant="ghost" size="icon" aria-label="Año siguiente" disabled={year >= MAX_YEAR} onClick={() => onChange({ year: year + 1, quarter })}>
            <ChevronRight />
          </Button>
        </div>
        <ToggleGroup
          type="single"
          aria-label="Trimestre"
          value={String(quarter)}
          onValueChange={(value) => {
            if (!value) return;
            onChange({ year, quarter: Number(value) });
            setOpen(false);
          }}
          spacing={0}
          className="grid w-full grid-cols-4 rounded-lg bg-muted p-1"
        >
          {[1, 2, 3, 4].map((q) => (
            <ToggleGroupItem
              key={q}
              value={String(q)}
              aria-label={quarterLabel(q)}
              className="h-10 rounded-md text-sm font-semibold data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm"
            >
              T{q}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="text-xs text-muted-foreground">
          T1 enero–marzo · T2 abril–junio · T3 julio–septiembre · T4 octubre–diciembre.
        </p>
      </PopoverContent>
    </Popover>
  );
}
