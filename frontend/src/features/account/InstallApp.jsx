import React, { useState, useEffect } from "react";
import { Button } from "../../components/legacy";

export default function InstallApp() {
  const [prompt, setPrompt] = useState(window.cuentasInstallPrompt || null);
  const [installed, setInstalled] = useState(
    window.matchMedia("(display-mode: standalone)").matches ||
      navigator.standalone,
  );
  useEffect(() => {
    const ready = () => setPrompt(window.cuentasInstallPrompt);
    const done = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("cuentas-install-ready", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("cuentas-install-ready", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  return (
    <section className="settings-form">
      <h2>Cuentas en tu móvil</h2>
      {installed ? (
        <p>La app está abierta en modo instalado.</p>
      ) : (
        <>
          {prompt && (
            <Button
              onClick={async () => {
                await prompt.prompt();
                await prompt.userChoice;
                window.cuentasInstallPrompt = null;
                setPrompt(null);
              }}
            >
              Instalar Cuentas
            </Button>
          )}
          <p>
            En iPhone: abre esta web en Safari → Compartir → Añadir a la
            pantalla de inicio. En Android: menú del navegador → Instalar
            aplicación o Añadir a la pantalla de inicio.
          </p>
        </>
      )}
      <p>
        Puedes preparar borradores sin conexión mientras mantengas la app
        abierta. Para iniciar sesión, subir fotos, leer documentos o descargar
        el trimestre necesitas internet.
      </p>
    </section>
  );
}
