let installRequest,
  installed =
    matchMedia("(display-mode: standalone)").matches || navigator.standalone;
let offlineState = "loading",
  updateWaiting = false;
function renderInstallation() {
  const panel = document.getElementById("installation");
  if (!panel) return;
  const message = {
    loading: t("Preparando el uso sin conexión…", "Preparing offline access…"),
    ready: t("Lista para estudiar sin conexión.", "Ready for offline study."),
    failed: t(
      "No se pudo preparar el uso sin conexión. Revisá la conexión, el almacenamiento y el acceso por HTTPS o localhost.",
      "Offline setup unavailable. Check your connection, storage and HTTPS or localhost access.",
    ),
  };
  panel.innerHTML =
    "<small>Inglés con Iván · 1.0 RC1</small><h3>" +
    t("Instalación y uso sin conexión", "Installation and offline use") +
    "</h3><p role=status>" +
    message[offlineState] +
    "</p>" +
    (updateWaiting
      ? "<p>" +
        t(
          "Actualización lista. Cerrá todas las ventanas de la app y volvé a abrirla cuando termines.",
          "Update ready. Close all app windows and reopen when finished.",
        ) +
        "</p>"
      : "") +
    (installed
      ? t("Aplicación instalada", "App installed")
      : installRequest
        ? btn(t("Instalar aplicación", "Install app"), "requestInstall()")
        : t(
            "Si tu navegador lo permite, elegí Instalar aplicación o Añadir a pantalla de inicio en su menú. En Safari usá Compartir.",
            "If supported, choose Install app or Add to Home Screen in your browser menu. In Safari use Share.",
          ));
}
async function requestInstall() {
  const promptEvent = installRequest;
  if (!promptEvent) return;
  installRequest = null;
  try {
    await promptEvent.prompt();
  } finally {
    renderInstallation();
  }
}
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installRequest = event;
  renderInstallation();
});
window.addEventListener("appinstalled", () => {
  installed = true;
  renderInstallation();
});
async function prepareOffline() {
  try {
    const reg = await navigator.serviceWorker.register("./sw.js", {
      updateViaCache: "none",
    });
    const watch = () => {
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed" && reg.active) updateWaiting = true;
        if (worker.state === "redundant" && !reg.active)
          offlineState = "failed";
        renderInstallation();
      });
    };
    reg.addEventListener("updatefound", watch);
    watch();
    updateWaiting = !!reg.waiting;
    await navigator.serviceWorker.ready;
    offlineState = "ready";
  } catch {
    offlineState = "failed";
  }
  renderInstallation();
}
prepareOffline();
