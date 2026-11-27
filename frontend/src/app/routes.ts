import { ChartNoAxesCombined, Files, LayoutDashboard, UserRound, type LucideIcon } from "lucide-react";
import type { Period } from "../lib/period";

export interface ScreenInfo {
  path: string;
  title: string;
  subtitle: (period: Period) => string;
  /** The quarter selector only matters on period-based screens. */
  periodic: boolean;
  /** Primary action to add a document from this screen. */
  canAdd: boolean;
  /** `mobileOnly` entries live in the bottom bar; on desktop the account menu covers them. */
  nav?: { label: string; short: string; icon: LucideIcon; mobileOnly?: boolean };
}

export const screens: ScreenInfo[] = [
  {
    path: "/", title: "Tu trimestre, en orden.", periodic: true, canAdd: true,
    subtitle: ({ year, quarter }) => `Lo importante de tu actividad · ${year} / T${quarter}`,
    nav: { label: "Vista general", short: "Inicio", icon: LayoutDashboard },
  },
  {
    path: "/facturas", title: "Facturas y gastos", periodic: true, canAdd: true,
    subtitle: () => "Cada documento, revisado y en su sitio.",
    nav: { label: "Facturas y gastos", short: "Facturas", icon: Files },
  },
  {
    path: "/facturas/pendientes", title: "Documentos pendientes", periodic: false, canAdd: true,
    subtitle: () => "Borradores de todos los periodos. No cuentan en tus impuestos hasta que los confirmes.",
  },
  {
    path: "/impuestos", title: "Resumen fiscal", periodic: true, canAdd: true,
    subtitle: () => "Estimaciones con el detalle de los registros revisados.",
    nav: { label: "Resumen fiscal", short: "Impuestos", icon: ChartNoAxesCombined },
  },
  {
    path: "/cuenta", title: "Editar perfil", periodic: false, canAdd: false,
    subtitle: () => "Tu perfil fiscal, la contraseña y el borrado de la cuenta.",
    nav: { label: "Cuenta", short: "Cuenta", icon: UserRound, mobileOnly: true },
  },
  {
    path: "/cuenta/informacion", title: "Información de tu cuenta", periodic: false, canAdd: false,
    subtitle: () => "Versión, actividad reciente e instalación en el móvil.",
  },
];

export const paths = {
  home: "/",
  invoices: "/facturas",
  pending: "/facturas/pendientes",
  tax: "/impuestos",
  account: "/cuenta",
  information: "/cuenta/informacion",
} as const;

export function screenFor(pathname: string): ScreenInfo {
  const clean = pathname.replace(/\/+$/, "") || "/";
  return screens.find((s) => s.path === clean) ?? screens[0];
}
