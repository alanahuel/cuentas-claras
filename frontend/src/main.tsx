import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import "./styles.css";
import App from "./app/App";

declare global {
  interface Window { cuentasInstallPrompt?: Event | null }
}

// Keep the install prompt until the Information screen offers it.
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  window.cuentasInstallPrompt = event;
  window.dispatchEvent(new Event("cuentas-install-ready"));
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("/sw.js?v=21", { updateViaCache: "none" }).catch(() => {}),
  );
