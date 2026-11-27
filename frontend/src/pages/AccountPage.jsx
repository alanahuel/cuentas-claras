import React from "react";
import { api } from "../lib/api";
import { clearDrafts } from "../offline";
import { useLedger } from "../app/ledger";
import Profile from "../features/account/Profile";
import PasswordForm from "../features/account/PasswordForm";
import DeleteAccountForm from "../features/account/DeleteAccountForm";

export default function AccountPage() {
  const { user, setUser, notify, endSession, reload } = useLedger();
  return (
    <>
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
      <DeleteAccountForm
        onDelete={async (body) => {
          const result = await api("/account", { method: "DELETE", body: JSON.stringify(body) });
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
    </>
  );
}
