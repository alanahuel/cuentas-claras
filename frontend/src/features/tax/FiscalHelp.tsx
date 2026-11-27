import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

type Topic = "irpf" | "vat" | "model130";
export interface FiscalProfile { regime: string; vat_regime: string; irpf_required: string }

const aeat = "https://sede.agenciatributaria.gob.es/Sede/";
const links: Record<Topic | "census", string> = {
  census: aeat + "censos-nif-domicilio-fiscal/tramites-censales-relacionados-empresarios-profesionales-retenedores.html",
  irpf: aeat + "irpf/empresarios-individuales-profesionales/regimenes-determinar-rendimiento-actividad.html",
  vat: aeat + "iva/regimenes-tributacion-iva.html",
  model130: aeat + "impuestos-tasas/impuesto-sobre-renta-personas-fisicas/modelo-130-irpf______esionales-estimacion-directa-fraccionado_/instrucciones.html",
};
const descriptions: Record<Topic, Record<string, string>> = {
  irpf: {
    unknown: "Si no conoces la modalidad, deja «Pendiente de confirmar». Puedes seguir registrando documentos.",
    direct_normal: "Calcula el rendimiento a partir de ingresos y gastos deducibles. La app estima el Modelo 130 para actividades del apartado I en esta modalidad.",
    direct_simplified: "La app estima el Modelo 130 con ingresos y gastos deducibles e incluye automáticamente los gastos de difícil justificación: 5 % del rendimiento positivo acumulado (7 % en 2023), hasta 2.000 € al año. Amortizaciones y otros ajustes requieren revisión.",
    modules: "El rendimiento se calcula con los módulos de la actividad. La app registra tus documentos, pero no calcula el Modelo 131.",
  },
  vat: {
    unknown: "El régimen de IVA se confirma por separado del IRPF. No se deduce del porcentaje que aparece en una factura.",
    general: "La previsión resta el IVA deducible de tus compras al IVA de tus ventas, con los ajustes del periodo. Solo cubre operaciones nacionales ordinarias.",
    special: "Selecciona esta opción si tu actividad necesita reglas fuera del alcance de la app. Podrás llevar el registro, pero no habrá previsión completa de IVA.",
  },
  model130: {
    unknown: "Confirma si debes presentar el pago fraccionado de IRPF. Tener alguna factura con retención no basta para indicar que estás exonerado.",
    yes: "Indicas que debes presentar el Modelo 130. Es un anticipo del IRPF; no sustituye la declaración anual de la Renta.",
    no: "Indicas una exoneración que ya has confirmado. Esto no significa estar exento de IRPF ni de la Renta anual.",
  },
};

function Source({ topic, children }: { topic: Topic | "census"; children: ReactNode }) {
  return (
    <a href={links[topic]} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
      {children} <ExternalLink className="size-3.5" aria-hidden="true" />
    </a>
  );
}

const questions: Record<Topic, string> = {
  irpf: "¿Cómo distingo normal, simplificada y módulos?",
  vat: "¿Y si tengo operaciones exentas o un régimen especial?",
  model130: "¿Cuándo puede aplicarse la excepción del 70 %?",
};

/** Where to find your tax registration details. */
export function FiscalStart() {
  return (
    <aside className="flex flex-col gap-2 rounded-xl bg-accent/60 p-4 text-sm">
      <h3 className="font-semibold">¿No sabes qué elegir?</h3>
      <p className="leading-relaxed text-muted-foreground">
        Ten a mano tu alta censal (Modelo 036 o el antiguo 037) y sus modificaciones. En la AEAT, consulta «Mis datos censales»: revisa las actividades, los regímenes de IRPF e IVA y la obligación del Modelo 130. Si tienes varias actividades, confirma su combinación con tu gestor.
      </p>
      <Source topic="census">Consultar trámites censales de la AEAT</Source>
      <p className="text-xs text-muted-foreground">Puedes guardar lo que conoces y dejar el resto pendiente. Tu ubicación no determina el régimen.</p>
    </aside>
  );
}

/** Explanation of the chosen option plus a deeper question, under each select. */
export default function FiscalHelp({ topic, value, id }: { topic: Topic; value: string; id: string }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p id={id} className="leading-relaxed text-muted-foreground">{descriptions[topic][value] || descriptions[topic].unknown}</p>
      <details className="group">
        <summary className="flex min-h-10 cursor-pointer items-center font-medium text-primary">{questions[topic]}</summary>
        <div className="flex flex-col gap-2 rounded-xl bg-muted/60 p-4 leading-relaxed">
          {topic === "irpf" && (
            <>
              <dl className="flex flex-col gap-2">
                <div><dt className="font-medium">Directa normal</dt><dd className="text-muted-foreground">Se aplica, entre otros casos, al superar 600.000 € de cifra de negocios en el año anterior o por renuncia o exclusión de la simplificada.</dd></div>
                <div><dt className="font-medium">Directa simplificada</dt><dd className="text-muted-foreground">Puede corresponder si no superas ese límite, no has renunciado y cumples los demás requisitos. No basta con facturar poco: confirma la modalidad de tu alta.</dd></div>
                <div><dt className="font-medium">Estimación objetiva (módulos)</dt><dd className="text-muted-foreground">Solo para actividades incluidas y que cumplen sus requisitos. Se usan indicadores de la actividad en lugar del resultado real de ingresos menos gastos.</dd></div>
              </dl>
              <p className="text-muted-foreground">Elige tu modalidad real aunque la app todavía no la calcule. «Simplificada» en IRPF y «simplificado» en IVA son regímenes distintos.</p>
              <Source topic="irpf">Comparar regímenes de IRPF en la AEAT</Source>
            </>
          )}
          {topic === "vat" && (
            <>
              <p className="text-muted-foreground">Recargo de equivalencia, criterio de caja, agricultura, operaciones internacionales, prorrata o actividades exentas necesitan una revisión específica. Usa «Régimen especial / otras operaciones» si tu caso queda fuera de las operaciones nacionales ordinarias que calcula la app.</p>
              <p className="text-muted-foreground">Una factura con IVA al 0 % no confirma por sí sola una exención. Si tienes dudas, deja el campo pendiente y comprueba tus obligaciones censales.</p>
              <Source topic="vat">Consultar regímenes de IVA en la AEAT</Source>
            </>
          )}
          {topic === "model130" && (
            <>
              <p className="text-muted-foreground">En actividades profesionales, puede no existir obligación de pago fraccionado si al menos el 70 % de los ingresos del año anterior estuvieron sujetos a retención o ingreso a cuenta. Al iniciar la actividad, se considera el trimestre correspondiente.</p>
              <p className="text-muted-foreground">Se compara el importe de los ingresos, no el número de facturas ni el porcentaje retenido. Por ejemplo: 7.000 € de ingresos sujetos a retención sobre 10.000 € de ingresos profesionales representan el 70 %.</p>
              <p className="text-muted-foreground">Para actividades agrícolas, ganaderas o forestales hay reglas específicas. En módulos puede corresponder el Modelo 131. Confirma el caso antes de marcar una exoneración.</p>
              <Source topic="model130">Consultar quién presenta el Modelo 130</Source>
            </>
          )}
        </div>
      </details>
    </div>
  );
}

/** What the app can estimate with the current profile. */
export function FiscalReadiness({ profile }: { profile: FiscalProfile }) {
  const vatReady = profile.vat_regime === "general";
  const irpfReady = ["direct_normal", "direct_simplified"].includes(profile.regime) && ["yes", "no"].includes(profile.irpf_required);
  const rows: Array<[string, string, boolean]> = [
    ["Registro de ingresos y gastos", "Disponible", true],
    ["Previsión de IVA", vatReady ? "Disponible · operaciones ordinarias" : profile.vat_regime === "unknown" ? "Pendiente de confirmar el régimen" : "Fuera del cálculo disponible", vatReady],
    [
      "Previsión del Modelo 130",
      irpfReady
        ? profile.irpf_required === "no"
          ? "Sin reserva · exoneración indicada"
          : profile.regime === "direct_simplified"
            ? "Disponible · directa simplificada, apartado I"
            : "Disponible · directa normal, apartado I"
        : profile.regime === "unknown" || profile.irpf_required === "unknown"
          ? "Faltan datos por confirmar"
          : "Modalidad no calculada por la app",
      irpfReady,
    ],
  ];
  return (
    <aside aria-live="polite" data-testid="fiscal-readiness" className="flex flex-col gap-3 rounded-xl border border-border p-4">
      <h3 className="text-sm font-semibold">Con esta configuración</h3>
      <dl className="flex flex-col gap-2">
        {rows.map(([label, value, ok]) => (
          <div key={label} className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className={cn("text-sm font-medium", ok ? "text-income" : "text-warning")}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">Las previsiones requieren revisar documentos y ajustes. La Renta anual y otras obligaciones quedan fuera del cálculo.</p>
    </aside>
  );
}
