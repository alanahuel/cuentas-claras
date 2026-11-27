import { Link } from "react-router";
import { ChevronRight, Info } from "lucide-react";
import { api } from "@/lib/api";
import { clearDrafts } from "@/offline";
import { useLedger } from "@/app/ledger";
import { paths } from "@/app/routes";
import Profile from "@/features/account/Profile";
import { DeleteAccountForm, PasswordForm } from "@/features/account/Security";

export default function AccountPage() {
  const { user, setUser, notify, endSession, reload } = useLedger();
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <Profile
        user={user}
        onSave={(profile) => {
          setUser({ ...user, profile });
          notify("Perfil actualizado.");
          // The tax regime changes every estimate.
          reload();
        }}
      />
      <PasswordForm />
      <Link to={paths.information} className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-5 text-sm font-medium text-foreground no-underline hover:bg-muted/60">
        <Info className="size-4.5 text-muted-foreground" aria-hidden="true" />
        Información, actividad e instalación en el móvil
        <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />
      </Link>
      <DeleteAccountForm
        onDelete={async (body) => {
          const result = await api<{ documents_pending: boolean }>("/account", { method: "DELETE", body: JSON.stringify(body) });
          try {
            await clearDrafts(user.id);
          } catch {
            window.alert("No se han podido borrar los borradores locales. Borra los datos de este sitio en el navegador.");
          }
          endSession();
          window.alert(
            result.documents_pending
              ? "Tu cuenta se ha eliminado. Quedan archivos pendientes de eliminación física; contacta con el administrador. Las copias de seguridad caducan en 14 días."
              : "Tu cuenta y sus documentos se han eliminado. Las copias de seguridad caducan en 14 días.",
          );
        }}
      />
    </div>
  );
}
