// One optional review at a time. The daily plan and its cached answer stay untouched.
function nextRecall(state, date, memory) {
  if (state.recall && !state.recall.eventId) return state.recall;
  const recent = state.h.filter(
    (h) => h.date === date && h.source === "recall",
  );
  const eligible = Object.values(memory).filter(
    (m) =>
      Object.hasOwn(skills, m.skillId) &&
      (m.flags.includes("REVIEW_DUE") ||
        (m.support === "guide" && m.last === date)) &&
      !recent.some((h) => h.skillId === m.skillId),
  );
  eligible.sort(
    (a, b) =>
      Number(b.flags.includes("NEEDS_SUPPORT")) -
        Number(a.flags.includes("NEEDS_SUPPORT")) ||
      a.next.localeCompare(b.next),
  );
  const m = eligible[0];
  if (!m) return null;
  // After a supported success, offer retrieval without an example.
  const guided =
    m.lastOutcome !== "ASSISTED" &&
    (["guide", "defer"].includes(m.support) ||
      ["support", "prerequisite"].includes(m.difficulty.decision));
  const ids = new Map(state.h.map((h, i) => [h.activityId, i]));
  const cards = [...selectedInterestCards(state), ...reviewCards].filter(
    (card) => card.skillId === m.skillId,
  );
  const target = m.difficulty.target ?? 3;
  cards.sort(
    (a, b) =>
      Number(ids.has(a.id)) - Number(ids.has(b.id)) ||
      (ids.get(a.id) ?? -1) - (ids.get(b.id) ?? -1) ||
      Math.abs(a.difficulty - target) - Math.abs(b.difficulty - target),
  );
  const card = cards[0];
  return {
    id: card.id,
    answer: "",
    hint: false,
    guided,
    difficulty: guided ? 2 : card.difficulty,
    exampleFirst:
      guided &&
      (m.difficulty.decision === "prerequisite" || m.support === "defer"),
    showCue: m.support === "hint",
    reverse: state.h.length % 2 === 0,
  };
}
function validateRecall(state) {
  const row = state.recall;
  if (!row) return;
  const card = reviewCardById.get(row.id);
  requireValid(
    card &&
      typeof row.answer === "string" &&
      row.answer.length <= 200 &&
      typeof row.hint === "boolean" &&
      typeof row.guided === "boolean" &&
      Number.isInteger(row.difficulty),
  );
  if (row.eventId)
    requireValid(
      state.h.some((h) => h.eventId === row.eventId && h.activityId === row.id),
    );
}
function levelMemory(date) {
  const level = plan.level || "B2";
  return Object.fromEntries(
    Object.entries(memoryFor(d, date)).filter(([id]) =>
      skills[id]?.lesson.startsWith(level),
    ),
  );
}
function recallPanel() {
  const date = today(),
    memory = levelMemory(date);
  const row = nextRecall(d, date, memory);
  const card = reviewCardById.get(row?.id);
  const upcoming = Object.values(memory)
    .filter((m) => Object.hasOwn(skills, m.skillId) && m.next && m.next > date)
    .sort((a, b) => a.next.localeCompare(b.next));
  if (!card && !upcoming.length) return "";
  const id = card?.skillId || upcoming[0].skillId;
  let html =
    '<article class="module recap"><small>' +
    t("REPASO OPCIONAL", "OPTIONAL REVIEW") +
    "</small><h2>" +
    esc(label(skills[id].name)) +
    "</h2>";
  if (card) {
    const resume = d.recall && !d.recall.eventId;
    const message = resume
      ? t("Tu respuesta está guardada.", "Your answer is saved.")
      : row.guided
        ? t(
            "Probá con dos opciones y compará las respuestas.",
            "Choose between two options and compare the answers.",
          )
        : t(
            "Recordá lo aprendido en otro contexto.",
            "Recall what you learned in a different context.",
          );
    html +=
      "<p>" +
      message +
      "</p>" +
      btn(
        resume
          ? t("Retomar repaso", "Resume review")
          : t("Practicar un ejemplo", "Practise one example"),
        "beginRecall()",
      );
  } else {
    const n = calendarDay(upcoming[0].next) - calendarDay(date);
    html +=
      "<p>" +
      t("Próximo repaso sugerido ", "Next suggested review ") +
      (n === 1
        ? t("mañana", "tomorrow")
        : t("en " + n + " días", "in " + n + " days")) +
      ".</p>";
  }
  return html + "</article>";
}
function beginRecall() {
  const date = today(),
    row = nextRecall(d, date, levelMemory(date));
  if (!row) return show(0);
  d.recall = row;
  show(8);
}
function submitRecall(action = "answer") {
  const row = d.recall;
  if (!row || row.eventId) return;
  if (action === "answer" && !row.answer.trim())
    return main.querySelector("input").focus();
  const card = reviewCardById.get(row.id);
  const correct = card.answers.some(
    (a) => normalizeAnswer(a) === normalizeAnswer(row.answer),
  );
  row.eventId = crypto.randomUUID();
  logAttempt({
    eventId: row.eventId,
    source: "recall",
    activityId: row.id,
    planId: null,
    skillId: card.skillId,
    type: row.guided ? "multiple_choice" : "fill_blank",
    mode: card.skillId.startsWith("reading.")
      ? "understand"
      : row.guided
        ? "recognize"
        : row.difficulty >= 4
          ? "apply"
          : "retrieve",
    difficulty: row.difficulty,
    context: card.context,
    question: card.prompt,
    answer: row.answer,
    variants: card.answers,
    expected: nearest(row.answer, card.answers),
    result:
      action === "skip"
        ? "skipped"
        : action === "reveal"
          ? "revealed"
          : correct
            ? row.hint || row.exampleFirst
              ? "assisted"
              : "ok"
            : "review",
    hint: row.hint || !!row.exampleFirst,
    date: today(),
    at: new Date().toISOString(),
  });
  show(8);
}
function recallView() {
  const row = d.recall,
    card = reviewCardById.get(row.id);
  const info = skills[card.skillId],
    lesson = skillLesson(card.skillId);
  const index = d.h.findIndex((h) => h.eventId === row.eventId);
  const event = d.h[index];
  let html =
    btn(t("← Inicio", "← Home"), "show(0)") +
    '<article class="module mixed"><small>' +
    info.lesson.slice(0, 2) +
    " · " +
    t("REPASO OPCIONAL", "OPTIONAL REVIEW") +
    '</small><h2 tabindex="-1">' +
    esc(label(info.name)) +
    '</h2><p lang="en">' +
    esc(card.prompt) +
    "</p>";
  if (!event) {
    if (row.exampleFirst)
      html +=
        "<aside>" +
        t("Ejemplo", "Example") +
        " · " +
        esc(card.example || lesson.example) +
        "<p>" +
        esc(explanation(lesson.rule)) +
        "</p></aside>";
    html +=
      '<form onsubmit="event.preventDefault();submitRecall()" onkeydown="if(event.repeat&&event.key===\'Enter\')event.preventDefault()">';
    if (row.guided) {
      const choices = [card.answers[0], card.foil];
      if (row.reverse) choices.reverse();
      html +=
        "<fieldset><legend>" +
        t("Elegí una opción", "Choose one option") +
        "</legend>" +
        choices
          .map(
            (s) =>
              '<label><input required type=radio name=choice onchange="d.recall.answer=this.value;save()" value="' +
              esc(s) +
              '" ' +
              (row.answer === s ? "checked" : "") +
              ">" +
              esc(s) +
              "</label>",
          )
          .join("") +
        "</fieldset>";
    } else
      html +=
        "<label>" +
        t("Tu respuesta", "Your answer") +
        '<input required maxlength=200 id=recallAnswer autocomplete=off value="' +
        esc(row.answer) +
        '" oninput="d.recall.answer=this.value;save()"></label>';
    if (row.hint)
      html +=
        "<aside>" +
        esc(explanation(row.showCue ? lesson.rule : info.cue)) +
        "</aside>";
    html +=
      "<div class=row><button class=go>" +
      t("Comprobar", "Check") +
      '</button><button type=button onclick="d.recall.hint=true;show(8)">' +
      t("Pista", "Hint") +
      '</button><button type=button onclick="submitRecall(&quot;skip&quot;)">' +
      t("Omitir", "Skip") +
      '</button><button type=button onclick="submitRecall(&quot;reveal&quot;)">' +
      t("Ver solución", "Show answer") +
      "</button></div></form>";
  } else {
    html += "<aside role=status>" + resultLabel(event.result) + "</aside>";
    if (event.answer && event.result !== "skipped")
      html +=
        "<div class=response>" +
        (event.result === "review"
          ? compareWords(event.answer, event.expected)
          : esc(event.answer)) +
        "</div>";
    if (event.result !== "skipped")
      html +=
        "<strong>" +
        esc(event.expected) +
        "</strong><p>" +
        esc(explanation(lesson.rule)) +
        "</p>" +
        coaching(event.eventId);
    html +=
      "<div class=row>" +
      btn(t("Terminar repaso", "Finish review"), "show(0)", "go");
    if (event.result === "review" && !event.review)
      html += btn(
        t("Pedir revisión", "Request review"),
        "flagEvent(" + index + ")",
      );
    html += "</div>";
  }
  return html + "</article>";
}
