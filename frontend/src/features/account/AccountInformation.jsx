import React from "react";

export default function AccountInformation({ user }) {
  return (
    <section className="settings-form account-information">
      <h2>Tu espacio en Cuentas</h2>
      <dl>
        <div>
          <dt>Nombre</dt>
          <dd>{user.name}</dd>
        </div>
        <div>
          <dt>Identificador de acceso</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt>Versión</dt>
          <dd>0.1.0</dd>
        </div>
      </dl>
      <h3>Documentos y privacidad</h3>
      <p>
        Tus documentos están separados de los de otras cuentas. La lectura de
        fotos y PDF incluye lectura automática con OpenAI al subir o abrir un documento. El resultado se guarda para evitar lecturas repetidas; si falla, se ofrece lectura local y revisión manual.
      </p>
      <h3>Estimaciones fiscales</h3>
      <p>
        Los resúmenes son orientativos y solo incluyen registros revisados.
        Cuentas no presenta declaraciones a Hacienda. Confirma tu régimen en
        «Editar perfil» antes de utilizar las estimaciones.
      </p>
      <h3>Acceso a tu cuenta</h3>
      <p>
        Puedes cambiar tu contraseña desde «Editar perfil». Si pierdes el
        acceso, contacta con el administrador del servidor.
      </p>
    </section>
  );
}
