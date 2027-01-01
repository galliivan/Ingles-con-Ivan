const formatNames = {
  multiple_choice: ["Elegir una opción", "Multiple choice"],
  fill_blank: ["Completar espacios", "Fill in the blanks"],
  word_order: ["Ordenar palabras", "Word order"],
  find_error: ["Encontrar el error", "Find the error"],
  matching: ["Unir pares", "Matching"],
  transformation: ["Transformar una oración", "Sentence transformation"],
  reading: ["Comprensión lectora", "Reading comprehension"],
};
let activeIndex = 0;
const exercises = (state = d) => samples.concat(state.activities || []);
const exercise = () =>
  page === 9 ? dayActivity(d, plan.ids[plan.n]) : exercises()[activeIndex];
const translate = (x) => x[(d.explain ?? d.e) ? "en" : "es"];
const draftFor = (a) =>
  d.practice?.["a." + a.id] || { values: [], hint: false };
function currentDraft() {
  if (page === 9) return plan.entry;
  const a = exercise();
  d.practice ??= {};
  return (d.practice["a." + a.id] ??= { values: [], hint: false });
}
function editValue(i, v) {
  const draft = currentDraft();
  if (draft.event) return;
  while (draft.values.length < i) draft.values.push("");
  draft.values[i] = v;
  const a = document.activeElement;
  if (page === 9 && a?.tagName === "INPUT" && a.type === "text")
    draft.selection = [i, a.selectionStart, a.selectionEnd];
  save();
}
function selectToken(id) {
  const row = currentDraft();
  if (row.event) return;
  const at = row.values.indexOf(id);
  if (at === -1) row.values.push(id);
  else row.values.splice(at, 1);
  show(page);
  main.querySelector('[data-token="' + id + '"]').focus();
}
function openPractice(index) {
  activeIndex = index;
  show(7);
  window.scrollTo(0, 0);
  const el =
    main.querySelector("input:not([readonly])") || main.querySelector("h2");
  el.focus({ preventScroll: true });
}
function practiceMenu() {
  return (
    "<h1>" +
    t("Práctica variada", "Mixed practice") +
    "</h1><p>" +
    t(
      "Elegí una actividad. Esta práctica es opcional y no cambia el plan de hoy.",
      "Choose an activity. This optional practice leaves today’s plan unchanged.",
    ) +
    '</p><article class="module">' +
    exercises()
      .map((a, i) => {
        const row = draftFor(a);
        const status = row.event
          ? t("Hecha", "Done")
          : row.hint || row.values.length
            ? t("Retomar", "Resume")
            : "";
        return btn(
          i +
            1 +
            " · " +
            label(formatNames[a.type]) +
            "<small>" +
            esc(a.context) +
            " · " +
            status +
            "</small>",
          "openPractice(" + i + ")",
          "line exercise",
        );
      })
      .join("") +
    "</article>"
  );
}
const textOf = (list, key) => list.find((x) => x.id === key)?.text || "";
function alternatives(a) {
  switch (a.type) {
    case "multiple_choice":
    case "find_error":
      return [[a.key]];
    case "reading":
      return [a.questions.map((q) => q.key)];
    case "matching":
      return [a.left.map((l) => a.pairs.find((p) => p[0] === l.id)[1])];
    case "word_order":
      return a.sequences;
    default:
      return a.acceptedAnswers.map((x) => (Array.isArray(x) ? x : [x]));
  }
}
function displayValues(a, values) {
  const get = (list) => values.map((id) => textOf(list, id));
  switch (a.type) {
    case "multiple_choice":
      return get(a.options);
    case "find_error":
      return get(a.segments);
    case "reading":
      return values.map((id, i) => textOf(a.questions[i].options, id));
    case "matching":
      return get(a.right);
    case "word_order":
      return [get(a.tokens).join(" ")];
    default:
      return values;
  }
}
function grade(a, values) {
  const actual = displayValues(a, values);
  let best = Infinity,
    expected;
  for (const variant of alternatives(a)) {
    const words = displayValues(a, variant);
    const cost = words.reduce(
      (sum, w, i) => sum + wordDistance(actual[i] || "", w),
      0,
    );
    if (cost < best) {
      best = cost;
      expected = words;
    }
  }
  const text = ["fill_blank", "transformation", "word_order"].includes(a.type);
  const ok = text
    ? best === 0
    : alternatives(a).some((v) => v.every((key, i) => values[i] === key));
  return { actual, expected, ok };
}
function wordDistance(x, y) {
  const a = normalizeAnswer(x).split(" "),
    b = normalizeAnswer(y).split(" ");
  let row = b.map((_, i) => i + 1);
  row.unshift(0);
  for (const [i, w] of a.entries()) {
    const next = [i + 1];
    for (const [j, v] of b.entries())
      next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + (w !== v)));
    row = next;
  }
  return row[b.length];
}
function nearest(answer, variants) {
  return variants.reduce((best, v) =>
    wordDistance(answer, v) < wordDistance(answer, best) ? v : best,
  );
}
function selectHTML(i, opts, values, unique = false) {
  return (
    '<select required onchange="editValue(' +
    i +
    ",this.value);" +
    (unique ? "refreshPairs()" : "") +
    '"><option value="">' +
    t("Elegí…", "Choose…") +
    "</option>" +
    opts
      .map(
        (o) =>
          '<option value="' +
          o.id +
          '" ' +
          (values[i] === o.id
            ? "selected"
            : unique && values.includes(o.id)
              ? "disabled"
              : "") +
          ">" +
          esc(o.text) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
function refreshPairs() {
  const values = currentDraft().values;
  main.querySelectorAll("select").forEach((field, i) => {
    for (const o of field.options)
      o.disabled =
        !!o.value && values[i] !== o.value && values.includes(o.value);
  });
}
function controls(a, v) {
  switch (a.type) {
    case "multiple_choice":
    case "find_error":
      return (
        "<fieldset><legend>" +
        t("Tu elección", "Your choice") +
        "</legend>" +
        (a.options || a.segments)
          .map(
            (o) =>
              '<label><input type="radio" name="pick" required value="' +
              o.id +
              '" onchange="editValue(0,this.value)" ' +
              (v[0] === o.id ? "checked" : "") +
              ">" +
              esc(o.text) +
              "</label>",
          )
          .join("") +
        "</fieldset>"
      );
    case "matching":
      return a.left
        .map(
          (x, i) =>
            "<label>" +
            esc(x.text) +
            selectHTML(i, a.right, v, true) +
            "</label>",
        )
        .join("");
    case "reading":
      return a.questions
        .map(
          (q, i) =>
            "<label>" +
            esc(q.prompt) +
            selectHTML(i, q.options, v) +
            "</label>",
        )
        .join("");
    case "word_order": {
      const token = (o) =>
        '<button type="button" data-token="' +
        o.id +
        '" onclick="selectToken(\'' +
        o.id +
        "')\">" +
        esc(o.text) +
        "</button>";
      return (
        "<p>" +
        t(
          "Tocá una ficha para moverla. Volvé a tocarla para quitarla.",
          "Select a tile to move it. Select it again to remove it.",
        ) +
        '</p><div class="row response" aria-live="polite">' +
        (v.map((id) => token(a.tokens.find((o) => o.id === id))).join("") ||
          "…") +
        "</div><div class=row>" +
        a.tokens
          .filter((o) => !v.includes(o.id))
          .map(token)
          .join("") +
        "</div>"
      );
    }
    default:
      return alternatives(a)[0]
        .map(
          (_, i) =>
            "<label>" +
            (a.type === "transformation"
              ? t("Tu oración", "Your sentence")
              : t("Respuesta", "Answer") + " " + (i + 1)) +
            '<input required maxlength="300" autocomplete="off" aria-describedby="' +
            (a.type === "transformation"
              ? "activity-instructions activity-source"
              : "activity-instructions") +
            '" value="' +
            esc(v[i] || "") +
            '" oninput="editValue(' +
            i +
            ',this.value)"></label>',
        )
        .join("");
  }
}
function transformationContext(a) {
  if (a.type !== "transformation") return "";
  if (missingTransformationSource(a))
    return (
      '<p class="transformation-source">' +
      t(
        "Consigna del formato anterior. Si tu respuesta difiere del modelo, queda sin evaluar.",
        "This prompt uses the older format. If your answer differs from the model, it is left unscored.",
      ) +
      "</p>"
    );
  const single = a.sourceSentences.length === 1;
  return (
    '<div class="transformation-source"><h3>' +
    (single
      ? t("Oración de partida", "Source sentence")
      : t("Oraciones de partida", "Source sentences")) +
    "</h3>" +
    (single
      ? '<p lang="en">' + esc(a.sourceSentences[0]) + "</p>"
      : '<ol lang="en">' +
        a.sourceSentences.map((s) => "<li>" + esc(s) + "</li>").join("") +
        "</ol>") +
    (a.requiredPhrases.length
      ? "<p><strong>" +
        t("Conservá en tu respuesta", "Keep in your answer") +
        '</strong><br><span lang="en">' +
        a.requiredPhrases.map(esc).join(" · ") +
        "</span></p>"
      : "") +
    "</div>"
  );
}
function practiceView() {
  const a = exercise(),
    row = page === 9 ? plan.entry : draftFor(a),
    v = row.values;
  const event = d.h.find((h) => h.eventId === row.event);
  let html =
    (page === 9
      ? btn(t("← Inicio", "← Home"), "show(0)") +
        '<article class="module mixed"><small>' +
        plan.level +
        " · " +
        (plan.n + 1) +
        " / " +
        plan.ids.length +
        " · " +
        purpose(plan.kinds[plan.n])
      : btn(t("← Actividades", "← Activities"), "show(6)") +
        '<article class="module mixed"><small>B2 · ' +
        (activeIndex + 1) +
        " / " +
        exercises().length) +
    '</small><h2 tabindex="-1">' +
    label(formatNames[a.type]) +
    "</h2>" +
    (a.type === "transformation"
      ? '<h3 class="activity-instructions-label">' +
        t("Consigna", "Instructions") +
        "</h3>"
      : "") +
    '<p id="activity-instructions" lang="en">' +
    esc(a.prompt) +
    "</p>";
  if (a.type === "transformation")
    html += '<div id="activity-source">' + transformationContext(a) + "</div>";
  html +=
    importedTheory(a) ||
    (page === 9
      ? "<details><summary>" +
        t("Consultar teoría", "Read the explanation") +
        "</summary>" +
        planTheory() +
        "</details>"
      : "");
  if (a.text) html += '<blockquote lang="en">' + esc(a.text) + "</blockquote>";
  if (row.hint) html += "<aside>" + esc(translate(a.hint)) + "</aside>";
  if (!event)
    return (
      html +
      '<form onsubmit="event.preventDefault();submitMixed(false)" onkeydown="if(event.key===\'Enter\'&&event.repeat)event.preventDefault()">' +
      controls(a, v) +
      '<p role="alert"></p><div class=row><button class=go>' +
      t("Comprobar", "Check") +
      '</button><button type=button onclick="currentDraft().hint=true;show()">' +
      t("Pista", "Hint") +
      '</button><button type=button onclick="submitMixed(true)">' +
      t("Omitir", "Skip") +
      "</button></div></form></article>"
    );
  const result = evaluatedActivityResult(event, a);
  const skipped = result === "skipped";
  const unscored =
    result === "ambiguous" &&
    !event.review &&
    transformationNeedsReview(a, event.answer);
  const { actual, expected } = grade(a, v);
  html +=
    "<aside role=status>" +
    (unscored && missingTransformationSource(a)
      ? t(
          "Sin evaluar · consigna del formato anterior",
          "Unscored · older prompt format",
        )
      : event.retry && result === "assisted"
        ? t("Correcto en el reintento", "Correct on retry")
        : resultLabel(result)) +
    "</aside>";
  expected.forEach((solution, i) => {
    const question = a.left?.[i]?.text || a.questions?.[i]?.prompt;
    if (question) html += "<p>" + esc(question) + "</p>";
    if (!skipped)
      html +=
        '<div class="response">' +
        (result === "review"
          ? compareWords(actual[i], solution)
          : esc(actual[i])) +
        "</div>";
    if (a.type === "transformation")
      html +=
        '<small class="reference-label">' +
        t("Respuesta de referencia", "Reference answer") +
        "</small>";
    html += '<strong lang="en">' + esc(solution) + "</strong>";
    if (a.questions)
      html += "<blockquote>" + esc(a.questions[i].evidence) + "</blockquote>";
  });
  if (a.correction) html += "<p><strong>" + esc(a.correction) + "</strong></p>";
  if (result === "review" && a.requiredPhrases?.length) {
    const omitted = a.requiredPhrases.filter(
      (phrase) => !includesPhrase(actual[0], phrase),
    );
    if (omitted.length)
      html +=
        "<p>" +
        t(
          "La consigna pedía conservar ",
          "The instructions asked you to keep ",
        ) +
        '<strong lang="en">' +
        omitted.map(esc).join(" · ") +
        "</strong>.</p>";
  }
  html +=
    (unscored
      ? "<p>" +
        t(
          "Tu respuesta está guardada. Podés pedir una revisión o seguir con el plan.",
          "Your answer is saved. You can request a review or continue.",
        ) +
        "</p>"
      : "<p>" + esc(translate(a.feedback)) + "</p>" + coaching(event.eventId)) +
    "<details><summary>" +
    t("Otro ejemplo", "Another example") +
    "</summary>" +
    esc(a.example) +
    "</details><div class=row>";
  if ((result === "review" || unscored) && !event.review)
    html += btn(
      t(
        "Creo que mi respuesta también es válida",
        "I think my answer is valid too",
      ),
      "flagEvent(" + d.h.indexOf(event) + ")",
    );
  if (page === 9)
    return (
      html +
      btn(
        plan.n + 1 === plan.ids.length
          ? t("Finalizar →", "Finish →")
          : t("Siguiente →", "Next →"),
        "finishMixedDay()",
        "go",
      ) +
      "</div></article>"
    );
  html += btn(t("Volver a practicar", "Try again"), "retryMixed()");
  html +=
    activeIndex + 1 < exercises().length
      ? btn(
          t("Siguiente →", "Next →"),
          "openPractice(" + (activeIndex + 1) + ")",
          "go",
        )
      : btn(t("Finalizar", "Finish"), "show(6)", "go");
  return html + "</div></article>";
}
function retryMixed() {
  const last = d.h.find((h) => h.eventId === draftFor(exercise()).event);
  d.practice["a." + exercise().id] = {
    values: [],
    hint: false,
    retry: last?.date === today(),
  };
  openPractice(activeIndex);
}
function submitMixed(skip) {
  const a = exercise(),
    row = currentDraft();
  if (row.event) return;
  const v = row.values;
  if (
    !skip &&
    (v.length !== alternatives(a)[0].length || v.some((x) => !x.trim()))
  ) {
    main.querySelector("form p[role=alert]").textContent = t(
      "Completá todas las partes.",
      "Complete every part.",
    );
    return;
  }
  const { actual, expected, ok } = grade(a, v);
  row.event = crypto.randomUUID();
  logAttempt({
    source: page === 9 ? "daily" : "mixed",
    difficulty: a.difficulty,
    context: a.context,
    variants: alternatives(a).map((keys) => displayValues(a, keys)),
    eventId: row.event,
    activityId: a.id,
    skillId: a.skillId,
    type: a.type,
    planId: page === 9 ? plan.id : null,
    date: today(),
    at: new Date().toISOString(),
    question: [
      activityPrompt(a),
      a.text,
      ...(a.questions || a.left || a.segments || a.options || []).map(
        (x) => x.prompt || x.text,
      ),
    ]
      .filter(Boolean)
      .join(" · "),
    answer: actual.join(" | "),
    expected: expected.join(" | "),
    hint: row.hint,
    retry: !!row.retry,
    result: skip
      ? "skipped"
      : ok
        ? row.hint || row.retry
          ? "assisted"
          : "ok"
        : transformationNeedsReview(a, actual[0])
          ? "ambiguous"
          : "review",
  });
  if (page === 9 && skip) return finishMixedDay();
  show(page);
  main.querySelector("[role=status]").scrollIntoView({ block: "nearest" });
}
function validatePractice(state) {
  const all = exercises(state);
  requireValid(
    state.h.every(
      (h) =>
        !h.review ||
        (["accept", "reject", "ambiguous"].includes(h.review.verdict) &&
          typeof h.review.note === "string"),
    ),
  );
  requireValid(
    (state.activities === undefined || Array.isArray(state.activities)) &&
      all.every(validActivity) &&
      new Set(all.map((a) => a.id)).size === all.length,
  );
  if (state.practice === undefined) return;
  requireValid(
    state.practice &&
      typeof state.practice === "object" &&
      !Array.isArray(state.practice),
  );
  for (const [key, row] of Object.entries(state.practice)) {
    const a = all.find((x) => "a." + x.id === key);
    requireValid(
      a && Array.isArray(row.values) && typeof row.hint === "boolean",
    );
    const v = row.values,
      n = alternatives(a)[0].length;
    requireValid(
      v.length <= n && v.every((x) => typeof x === "string" && x.length <= 300),
    );
    const list = a.options || a.segments || a.tokens || a.right;
    if (list || a.questions)
      requireValid(
        v.every((id, i) => !id || textOf(list || a.questions[i].options, id)),
      );
    if (a.tokens || a.right)
      requireValid(
        new Set(v.filter(Boolean)).size === v.filter(Boolean).length,
      );
    if (a.tokens) requireValid(v.every(Boolean));
    if (row.event) {
      const event = state.h.find(
        (h) => h.eventId === row.event && h.activityId === a.id,
      );
      requireValid(
        event &&
          (event.result === "skipped" || (v.length === n && v.every(nonempty))),
      );
    }
  }
}
function resultLabel(result) {
  return label(
    {
      ok: ["Correcto", "Correct"],
      assisted: ["Correcto con pista", "Correct with a hint"],
      review: ["Respuesta incorrecta", "Incorrect answer"],
      disputed: ["Revisión pendiente", "Review pending"],
      skipped: ["Actividad omitida", "Skipped"],
      revealed: ["Solución consultada", "Answer revealed"],
      ambiguous: ["Sin evaluar", "Unscored"],
    }[result] || ["Sin evaluar", "Unscored"],
  );
}
function flagEvent(index) {
  const h = d.h[index];
  if (
    !h ||
    h.review ||
    (h.result !== "review" &&
      (h.result !== "ambiguous" || h.type !== "transformation"))
  )
    return;
  h.result = "disputed";
  show();
}
function exportHistory() {
  const pending = d.h.filter((h) => h.result === "disputed");
  return [...new Set([...pending, ...d.h.slice(-12)])];
}
function reviewPanel() {
  const cases = d.h
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => h.result === "disputed" || h.review);
  if (!cases.length) return "";
  return (
    "<h2>" +
    t("Revisiones", "Reviews") +
    "</h2>" +
    cases
      .reverse()
      .map(
        ({ h, i }) =>
          '<article class="module"><small>' +
          esc(h.eventId) +
          "</small><p>" +
          esc(h.question) +
          "</p><div class=response>" +
          esc(h.answer) +
          "</div><p>" +
          resultLabel(h.result) +
          "</p>" +
          (h.review
            ? esc(h.review.note)
            : btn(
                t("Revisar propuesta", "Review proposal"),
                "reviewDialog(" + i + ")",
              )) +
          "</article>",
      )
      .join("")
  );
}
function reviewDialog(i) {
  const event = d.h[i];
  if (event.result !== "disputed") return;
  const dialog = document.querySelector("dialog");
  dialog.innerHTML =
    "<h2>" +
    t("Revisión manual", "Manual review") +
    "</h2><p>" +
    esc(event.question) +
    "</p><p>" +
    t("Tu respuesta", "Your answer") +
    " · " +
    esc(event.answer) +
    "</p><p>" +
    t("Solución de referencia", "Reference answer") +
    " · " +
    esc(event.expected || "—") +
    "</p><label>" +
    t("Propuesta para este intento", "Proposal for this attempt") +
    '<select><option value="ambiguous">' +
    t("Dejar sin evaluar", "Leave unscored") +
    '</option><option value="accept">' +
    t("Aceptar respuesta", "Accept answer") +
    '</option><option value="reject">' +
    t("Mantener corrección", "Keep correction") +
    '</option></select></label><textarea maxlength="500" aria-label="' +
    t("Motivo", "Reason") +
    '" placeholder="' +
    t("Motivo opcional", "Optional reason") +
    '"></textarea><div class=row><button>' +
    t("Cancelar", "Cancel") +
    "</button><button class=go>" +
    t("Confirmar", "Confirm") +
    "</button></div>";
  const suggestion = reviewSuggestion(event);
  if (suggestion) {
    dialog
      .querySelector("label")
      .insertAdjacentHTML(
        "beforebegin",
        "<aside>" +
          t("Sugerencia de IA", "AI suggestion") +
          " · " +
          verdictLabel(suggestion.verdict) +
          "<p>" +
          esc(translate(suggestion.explanation)) +
          "</p>" +
          esc(suggestion.variants.join(" / ")) +
          "</aside>",
      );
    dialog.querySelector("select").value = suggestion.verdict;
    dialog.querySelector("textarea").value = translate(suggestion.explanation);
  }
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.querySelector(".go").onclick = () => {
    const verdict = dialog.querySelector("select").value;
    if (d.h[i] !== event || event.result !== "disputed") return;
    event.review = { verdict, note: dialog.querySelector("textarea").value };
    event.result =
      verdict === "accept"
        ? event.hint || event.retry
          ? "assisted"
          : "ok"
        : verdict === "reject"
          ? "review"
          : "ambiguous";
    event.pattern = classify(event);
    dialog.close();
    show();
  };
  openNamedDialog(dialog);
}
