import { useState, type FormEvent } from "react";
import { ArrowRight, PiggyBank } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/app/MoneyInput";
import { Money } from "@/components/app/primitives";
import { api } from "@/lib/api";
import { cents, decimal } from "@/lib/format";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { paths } from "@/app/routes";
import type { Summary } from "@/app/ledger";

interface ReserveSummary extends Summary {
  reserve_complete: boolean;
  tax_reserve: number | null;
  known_reserve: number;
  vat_reserve: number | null;
  irpf_reserve: number | null;
  irpf_required: string;
  saved_amount: number;
  remaining_to_save: number | null;
}

/**
 * The first thing on the overview: how much to set aside this quarter, how it
 * splits between VAT and IRPF, and how much is already saved.
 */
export default function ReserveCard({ summary, online, reload }: { summary: Summary; online: boolean; reload: () => Promise<void> }) {
  const s = summary as ReserveSummary;
  const { year, quarter } = s;
  const anyKnown = s.vat_reserve !== null || s.irpf_reserve !== null;
  const target = s.reserve_complete ? s.tax_reserve ?? 0 : s.known_reserve;
  const progress = target > 0 ? Math.min(100, Math.round((s.saved_amount / target) * 100)) : 0;
  const [amount, setAmount] = useState(decimal(s.saved_amount));
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAsyncAction();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    const ok = await run(async () => {
      await api(`/savings/${year}/${quarter}`, { method: "PUT", body: JSON.stringify({ amount: cents(amount) }) });
      await reload();
    });
    setSaved(ok);
  };

  return (
    <section aria-labelledby="reserve-title" className="overflow-hidden rounded-2xl bg-primary text-primary-foreground shadow-sm">
      <div className="p-5 sm:p-7">
        <div className="flex items-center gap-2 text-sm text-primary-foreground/80">
          <PiggyBank className="size-4.5" aria-hidden="true" />
          <h2 id="reserve-title" className="font-medium">Para apartar este trimestre</h2>
        </div>
        <p className="mt-2 text-[2.6rem] font-semibold leading-none tracking-tight tabular sm:text-6xl" data-testid="reserve-amount">
          {s.reserve_complete ? <Money value={s.tax_reserve} /> : anyKnown ? <Money value={s.known_reserve} /> : "Por configurar"}
        </p>
        <p className="mt-2 text-sm text-primary-foreground/80">
          {s.reserve_complete ? `Objetivo de reserva para T${quarter} ${year}` : "Previsión parcial · faltan datos fiscales"}
        </p>

        <dl className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white/10 p-3">
            <dt className="text-xs text-primary-foreground/75">IVA a ingresar</dt>
            <dd className="mt-1 font-semibold tabular">{s.vat_reserve === null ? "Por configurar" : <Money value={s.vat_reserve} />}</dd>
          </div>
          <div className="rounded-xl bg-white/10 p-3">
            <dt className="text-xs text-primary-foreground/75">IRPF · pago fraccionado</dt>
            <dd className="mt-1 font-semibold tabular">
              {s.irpf_reserve === null ? "Por configurar" : s.irpf_required === "no" ? "Exoneración indicada" : <Money value={s.irpf_reserve} />}
            </dd>
          </div>
        </dl>

        {s.reserve_complete ? (
          <Button asChild variant="link" className="mt-3 h-11 px-0 text-primary-foreground">
            <Link to={paths.tax}>
              Ver el detalle <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button asChild variant="secondary" className="mt-4 w-full sm:w-auto">
            <Link to={paths.account}>
              Completar perfil fiscal <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>

      <form onSubmit={submit} className="bg-card p-5 text-card-foreground sm:px-7" aria-label="Tu reserva para impuestos">
        {target > 0 && (
          <div className="mb-4">
            <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
              <span className="text-muted-foreground">
                Llevas <Money value={s.saved_amount} className="font-semibold text-foreground" />
              </span>
              <span className="text-muted-foreground">
                {s.remaining_to_save ? (
                  <>Te falta <Money value={s.remaining_to_save} className="font-semibold text-foreground" /></>
                ) : (
                  <span className="font-semibold text-income">Objetivo cubierto</span>
                )}
              </span>
            </div>
            <Progress value={progress} aria-label={`Has apartado el ${progress} % del objetivo`} className="h-2" />
          </div>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label htmlFor="saved-amount" className="mb-1.5 block text-sm">Ya he apartado (€)</Label>
            <MoneyInput
              id="saved-amount"
              required
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setSaved(false);
              }}
            />
          </div>
          <Button type="submit" variant="outline" disabled={busy || !online}>
            {busy ? "Guardando…" : "Actualizar reserva"}
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground" aria-live="polite">
          {error ? <span className="text-destructive">{error}</span> : saved ? "Reserva actualizada." : "Solo es un apunte para ti: no mueve dinero ni cambia tus impuestos."}
        </p>
      </form>
    </section>
  );
}
