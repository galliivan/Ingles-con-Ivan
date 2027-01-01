let persisted = "";
// Each write checks the previous revision inside the same IndexedDB transaction.
let db,
  revision = 0,
  original = null,
  previous,
  blocked = false;
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("ingles-ivan", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("local");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
}
function transaction(change) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("local", "readwrite");
    const store = tx.objectStore("local");
    const read = store.get("profile");
    let value, problem;
    read.onsuccess = () => {
      try {
        value = change(read.result, store);
      } catch (error) {
        problem = error;
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(value);
    tx.onabort = () => reject(problem || tx.error);
  });
}
function stopSaving() {
  blocked = true;
  toolsPanel();
  document.querySelector("footer").scrollIntoView();
}
function save(replace = false) {
  if (blocked) return Promise.resolve(false);
  const serialized = JSON.stringify(d);
  if (!replace && serialized === persisted) return Promise.resolve(true);
  persisted = serialized;
  const expected = revision++;
  const snapshot = structuredClone(d);
  return transaction((current, store) => {
    requireValid(current.rev === expected);
    store.put(
      {
        ...current,
        state: snapshot,
        rev: expected + 1,
        previous: replace ? current.state : current.previous,
      },
      "profile",
    );
  })
    .then(() => true)
    .catch(() => {
      stopSaving();
      return false;
    });
}
async function boot() {
  try {
    original = localStorage.getItem("verso");
    db = await openDB();
    const record = await transaction((existing, store) => {
      if (existing) return existing;
      const state = original === null ? fresh() : convert(JSON.parse(original));
      const initial = { state, rev: 1, migrated: true, original };
      store.add(initial, "profile");
      return initial;
    });
    original = record.original;
    previous = record.previous;
    revision = record.rev;
    persisted = JSON.stringify(record.state);
    d = convert(record.state);
  } catch {
    blocked = true;
    d = fresh();
  }
  plan = d.plan;
  showStartingScreen();
}
function download(raw, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function backup(state, name = "ivan") {
  download(
    JSON.stringify({
      format: "ivan-0.1",
      date: new Date().toISOString(),
      state,
    }),
    name,
  );
}
function toolsPanel() {
  const footer = document.querySelector("footer");
  footer.innerHTML =
    (blocked
      ? '<aside role="alert">' +
        t(
          "Guardado detenido. Datos incompatibles, almacenamiento no disponible u otra pestaña modificó el plan. Exportá antes de recargar.",
          "Saving stopped. Check storage, data or another tab. Export before reloading.",
        ) +
        "</aside>"
      : "") +
    "<details " +
    (blocked ? "open" : "") +
    "><summary>" +
    t("Ajustes y respaldos", "Settings and backups") +
    "</summary><label>" +
    t("Explicaciones", "Explanations") +
    " <select onchange=\"d.explain=this.value==='auto'?null:this.value==='en';save()\">" +
    ["auto", "es", "en"]
      .map(
        (k, i) =>
          "<option " +
          (i === (d.explain == null ? 0 : d.explain ? 2 : 1)
            ? "selected"
            : "") +
          ' value="' +
          k +
          '">' +
          k.toUpperCase() +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    planSettings() +
    interestSettings() +
    "<div class=row>" +
    btn(t("Exportar respaldo", "Export backup"), "backup(d)") +
    (original !== null
      ? btn(
          t("Descargar original", "Download original"),
          "download(original,'verso')",
        )
      : "") +
    (previous
      ? btn(t("Copia anterior", "Previous copy"), "backup(previous,'previous')")
      : "") +
    "</div><label>" +
    t("Restaurar JSON", "Restore JSON") +
    ' <input type=file accept=".json" onchange="restore(this.files[0]);this.value=&quot;&quot;"></label><p id="restore-status" role=status></p><section id="installation"></section></details>';
  renderInstallation();
}
async function restore(file) {
  if (!file) return;
  document.getElementById("restore-status").textContent = "";
  const dialog = document.querySelector("dialog");
  try {
    const raw = JSON.parse(await file.text());
    const candidate = convert(raw.format === "ivan-0.1" ? raw.state : raw);
    dialog.innerHTML =
      "<h2>" +
      t("Restaurar respaldo", "Restore backup") +
      "</h2><p>" +
      candidate.keys.length +
      t(" actividades · ", " activities · ") +
      candidate.h.length +
      t(" intentos", " attempts") +
      "</p><p>" +
      candidate.plan.n +
      " / " +
      candidate.plan.ids.length +
      " · " +
      esc(candidate.draft) +
      "</p><p>" +
      t(
        "Se reemplazará el progreso local. Se conservará una copia anterior.",
        "Local progress will be replaced. A previous copy will be kept.",
      ) +
      "</p><button>" +
      t("Cancelar", "Cancel") +
      "</button> <button class=go>" +
      t("Restaurar", "Restore") +
      "</button>";
    dialog.querySelector("button").onclick = () => dialog.close();
    dialog.querySelector(".go").onclick = async () => {
      dialog.close();
      if (blocked) {
        if (!db || revision) return stopSaving();
        try {
          await transaction((existing, store) => {
            requireValid(!existing);
            store.add(
              { original, state: candidate, rev: 1, migrated: true },
              "profile",
            );
          });
        } catch {
          return stopSaving();
        }
      } else {
        previous = d;
        d = candidate;
        plan = d.plan;
        if (!(await save(true))) return;
      }
      location.reload();
    };
    openNamedDialog(dialog);
  } catch {
    document.getElementById("restore-status").textContent = t(
      "Respaldo inválido. Sin cambios.",
      "Invalid backup. Nothing changed.",
    );
  }
}
