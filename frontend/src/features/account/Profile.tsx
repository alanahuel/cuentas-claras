import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormField, selectClass } from "@/components/app/FormField";
import { MoneyInput } from "@/components/app/MoneyInput";
import { Notice } from "@/components/app/primitives";
import { Panel } from "@/components/app/Panel";
import { api } from "@/lib/api";
import { cents, decimal } from "@/lib/format";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import FiscalHelp, { FiscalReadiness, FiscalStart } from "@/features/tax/FiscalHelp";
import type { Account } from "@/app/ledger";

interface ProfileData {
  regime: string;
  vat_regime: string;
  irpf_required: string;
  previous_net: number | null;
  previous_net_year: number | string;
  [key: string]: unknown;
}

const selects = [
  {
    key: "regime", topic: "irpf", label: "Régimen de IRPF",
    options: [["unknown", "Pendiente de confirmar"], ["direct_normal", "Estimación directa normal"], ["direct_simplified", "Estimación directa simplificada"], ["modules", "Estimación objetiva (módulos)"]],
  },
  {
    key: "vat_regime", topic: "vat", label: "Régimen de IVA",
    options: [["unknown", "Pendiente de confirmar"], ["general", "Régimen general · operaciones nacionales ordinarias"], ["special", "Régimen especial / otras operaciones"]],
  },
  {
    key: "irpf_required", topic: "model130", label: "Obligación de presentar Modelo 130",
    options: [["unknown", "Pendiente de confirmar"], ["yes", "Sí, confirmada"], ["no", "No, exoneración confirmada"]],
  },
] as const;

/** How the activity is taxed: drives every estimate in the app. */
export default function Profile({ user, onSave }: { user: Account; onSave: (profile: Record<string, unknown>) => void }) {
  const [profile, setProfile] = useState<ProfileData>(() => ({
    regime: "unknown",
    vat_regime: "unknown",
    irpf_required: "unknown",
    previous_net: null,
    previous_net_year: new Date().getFullYear() - 1,
    ...(user.profile as Partial<ProfileData>),
  }));
  const [priorText, setPriorText] = useState(profile.previous_net === null ? "" : decimal(profile.previous_net));
  const { busy, error, run } = useAsyncAction();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    run(async () => {
      onSave(
        await api<Record<string, unknown>>("/profile", {
          method: "PUT",
          body: JSON.stringify({ ...profile, previous_net: priorText === "" ? null : cents(priorText), previous_net_year: Number(profile.previous_net_year) }),
        }),
      );
    });
  };

  return (
    <Panel
      title="Cómo tributa tu actividad"
      description="Indica cómo estás dado de alta en Hacienda. Sirve para calcular tus previsiones; guardarlo aquí no cambia tu alta fiscal."
    >
      <form onSubmit={submit} className="flex flex-col gap-5">
        <FiscalStart />
        {selects.map(({ key, topic, label, options }) => (
          <div key={key} className="flex flex-col gap-1.5">
            <Label htmlFor={`profile-${key}`} className="text-sm">{label}</Label>
            <select
              id={`profile-${key}`}
              aria-describedby={`fiscal-${topic}-hint`}
              className={selectClass}
              value={profile[key]}
              onChange={(e) => setProfile({ ...profile, [key]: e.target.value })}
            >
              {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
            <FiscalHelp topic={topic} value={profile[key]} id={`fiscal-${topic}-hint`} />
          </div>
        ))}

        <fieldset className="flex flex-col gap-3 border-t border-border pt-5">
          <legend className="text-sm font-semibold">Rendimiento del año anterior · opcional</legend>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Es el rendimiento neto fiscal de tus actividades, no lo facturado ni el saldo de tu cuenta. Lo encuentras en la Renta de ese ejercicio y sirve para calcular una posible minoración del pago fraccionado.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Ejercicio del rendimiento anterior">
              {(props) => (
                <Input {...props} type="number" inputMode="numeric" min="1999" max="2099" required value={profile.previous_net_year} onChange={(e) => setProfile({ ...profile, previous_net_year: e.target.value })} />
              )}
            </FormField>
            <FormField
              label="Rendimiento neto de ese ejercicio (€)"
              hint={`Déjalo vacío si no lo conoces: no equivale a cero. Solo se usa para la minoración de ${Number(profile.previous_net_year) + 1}.`}
            >
              {(props) => <MoneyInput {...props} value={priorText} onChange={(e) => setPriorText(e.target.value)} pattern="-?[0-9]+([.,][0-9]{0,2})?" />}
            </FormField>
          </div>
        </fieldset>

        <FiscalReadiness profile={profile} />
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" disabled={busy} className="self-start">
          <Check data-icon="inline-start" aria-hidden="true" /> {busy ? "Guardando…" : "Guardar perfil"}
        </Button>
      </form>
    </Panel>
  );
}
