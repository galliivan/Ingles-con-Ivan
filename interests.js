function interestInvitation() {
  if (d.interests || plan.started || d.h.length || blocked) return "";
  return btn(
    t("Elegí los temas de tus ejemplos", "Choose topics for your examples"),
    "openInterests(true)",
    "line interest-invite",
  );
}

function interestSettings() {
  const names = (d.interests?.topics || []).map((id) =>
    label(interestTopics[id].name),
  );
  const other = d.interests?.other;
  return (
    '<fieldset class="preferences interest-settings"><legend>' +
    t("Intereses", "Interests") +
    "</legend><p>" +
    (names.length
      ? esc(names.join(" · "))
      : t("Temas generales", "General topics")) +
    "</p>" +
    (other
      ? "<p>" +
        t("Para Intercambio IA · ", "For AI exchange · ") +
        esc(other) +
        "</p>"
      : "") +
    btn(t("Cambiar intereses", "Change interests"), "openInterests()") +
    '<p id="interests-status" role="status"></p></fieldset>'
  );
}

function openInterests(firstVisit = false) {
  const dialog = document.querySelector("dialog");
  const chosen = d.interests?.topics || [];
  dialog.innerHTML =
    "<h2>" +
    t("Temas para tus ejemplos", "Topics for your examples") +
    '</h2><form method="dialog">' +
    '<fieldset class="interest-topics"><legend>' +
    t("Elegí los que te interesen", "Choose any that interest you") +
    "</legend>" +
    Object.entries(interestTopics)
      .map(
        ([id, theme]) =>
          '<label><input type="checkbox" name="topics" value="' +
          id +
          '"' +
          (chosen.includes(id) ? " checked" : "") +
          ">" +
          esc(label(theme.name)) +
          "</label>",
      )
      .join("") +
    '</fieldset><label class="interest-custom">' +
    t(
      "Otro tema para Intercambio IA (opcional)",
      "Another topic for AI exchange (optional)",
    ) +
    '<input name="other" maxlength="120" aria-describedby="interest-custom-help" value="' +
    esc(d.interests?.other || "") +
    '" placeholder="' +
    t(
      "Fotografía, enfermería, jardinería…",
      "Photography, nursing, gardening…",
    ) +
    '"></label><p id="interest-custom-help" class="interest-help">' +
    t(
      "Los temas de la lista funcionan sin conexión. El tema escrito se incluye en el pedido que podés revisar antes de copiar.",
      "Listed topics work offline. The topic you write is included in the request you can review before copying.",
    ) +
    '</p><div class="row"><button type="submit" class="go">' +
    t("Guardar intereses", "Save interests") +
    '</button><button type="button" id="cancel-interests">' +
    (firstVisit ? t("Ahora no", "Not now") : t("Cancelar", "Cancel")) +
    "</button></div></form>";

  dialog.querySelector("form").onsubmit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    saveInterests(
      { topics: form.getAll("topics"), other: form.get("other").trim() },
      firstVisit,
    );
  };
  dialog.querySelector("#cancel-interests").onclick = () => {
    if (firstVisit) saveInterests({ topics: [], other: "" }, true);
    else dialog.close();
  };
  openNamedDialog(dialog);
}

async function saveInterests(interests, firstVisit) {
  validateInterests(interests);
  const previousTopics = d.interests?.topics || [];
  const changed =
    interests.topics.length !== previousTopics.length ||
    interests.topics.some((id) => !previousTopics.includes(id));
  d.interests = interests;
  const updated = changed && updateUnstartedPlan();
  document.querySelector("dialog").close();
  const saved = await save();
  show();
  if (!saved) return;
  if (firstVisit) {
    main.querySelector(".hero button")?.focus({ preventScroll: true });
    return;
  }
  const panel = document.querySelector(".interest-settings");
  panel.closest("details").open = true;
  panel.querySelector("button").focus();
  panel.querySelector("[role=status]").textContent = updated
    ? t(
        "Intereses guardados. Actualizamos el plan de hoy.",
        "Interests saved. Today’s plan is updated.",
      )
    : changed
      ? t(
          "Intereses guardados para los próximos planes y repasos.",
          "Interests saved for your upcoming plans and reviews.",
        )
      : t("Intereses guardados.", "Interests saved.");
}
