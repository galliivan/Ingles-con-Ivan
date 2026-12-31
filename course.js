const unitsById = new Map(
  Object.values(catalog)
    .flat()
    .map((u) => [u.id, u]),
);
let courseLevel = "B2",
  currentUnit = null,
  lessonIndex = null;
const label = (pair) => pair[Number(d.e)];
const explanation = (pair) => pair[Number(d.explain ?? d.e)];
function openUnit(id = null, index = null) {
  currentUnit = unitsById.get(id);
  if (currentUnit) courseLevel = id.slice(0, 2);
  lessonIndex = index;
  show(1);
}
function openLevel(level) {
  courseLevel = level;
  openUnit();
}
function lessonDone(l) {
  return !!d.pilots?.[l.id]?.[1]?.checked;
}
function courseView() {
  if (currentUnit)
    return lessonIndex === null
      ? unitView(currentUnit)
      : lessonView(currentUnit, currentUnit.lessons[lessonIndex]);
  let html =
    '<h1 tabindex="-1">' +
    t("Curso", "Course") +
    '</h1><div class="levels">' +
    Object.keys(catalog)
      .map(
        (level) =>
          '<button aria-pressed="' +
          (level === courseLevel) +
          '" onclick="openLevel(\'' +
          level +
          "')\">" +
          level +
          "</button>",
      )
      .join("") +
    "</div>";
  html +=
    "<p>" +
    t(
      "Explorá cualquier nivel sin cambiar el plan de hoy. Hay pilotos en A1, B1 y B2.",
      "Explore any level without changing today’s plan. Try the A1, B1 and B2 pilots.",
    ) +
    "</p>";
  html += btn(
    t("Práctica variada · B2", "Mixed practice · B2"),
    "show(6)",
    "line",
  );
  for (const u of unitsById.values()) {
    u.lessons.forEach((l, i) => {
      if (d.pilots?.[l.id]?.length && !lessonDone(l)) {
        html += btn(
          t("Retomar", "Resume") +
            " · " +
            l.id.slice(0, 2) +
            " · " +
            esc(label(l.title)),
          "openUnit('" + u.id + "'," + i + ")",
          "line",
        );
      }
    });
  }
  catalog[courseLevel].forEach((u, i) => {
    if (i % 3 === 0)
      html +=
        '<article class="module"><small>' +
        courseLevel +
        " · " +
        t("Módulo ", "Module ") +
        (i / 3 + 1) +
        "</small><h2>" +
        esc(label(u.module)) +
        "</h2>";
    const ready = u.lessons[0].tasks;
    html += btn(
      '<span class="number">' +
        u.id.slice(-2) +
        "</span><span>" +
        esc(label(u.title)) +
        "<small>" +
        esc(label(u.focus)) +
        '</small></span><span class="badge">' +
        (ready
          ? t("Piloto", "Pilot") +
            " · " +
            u.lessons.filter(lessonDone).length +
            "/4"
          : t("Por generar", "To generate")) +
        "</span>",
      "openUnit('" + u.id + "')",
      "line unit" + (ready ? " ready" : ""),
    );
    if (i % 3 === 2) html += "</article>";
  });
  return html;
}
function unitView(u) {
  const ready = u.lessons[0].tasks;
  let html =
    btn("← " + courseLevel + " · " + t("Unidades", "Units"), "openUnit()") +
    '<article class="module"><small>' +
    u.id +
    '</small><h1 tabindex="-1">' +
    esc(label(u.title)) +
    "</h1><p>" +
    esc(explanation(u.goal)) +
    "</p><strong>" +
    esc(explanation(u.focus)) +
    '</strong><aside lang="en">' +
    esc(u.example) +
    "</aside><p>" +
    t("Vocabulario", "Vocabulary") +
    " · " +
    esc(u.vocabulary) +
    "</p><h2>" +
    t("Lecciones", "Lessons") +
    "</h2>";
  if (!ready)
    html +=
      "<p>" +
      t(
        "Por generar · faltan teoría y ejercicios. Podés consultar el objetivo y el ejemplo.",
        "To generate · theory and exercises are pending. The goal and example are available.",
      ) +
      "</p>";
  for (const [i, l] of u.lessons.entries()) {
    const title = "0" + (i + 1) + "　" + esc(label(l.title));
    html += ready
      ? btn(
          title + (lessonDone(l) ? " ✓" : " →"),
          "openUnit('" + u.id + "'," + i + ")",
          "line",
        )
      : '<p class="outline">' + title + "</p>";
  }
  if (u.id === "B2.M01.U01")
    html +=
      "<details><summary>" +
      t(
        "Práctica libre y ejercicios importados",
        "Free practice and imported exercises",
      ) +
      "</summary>" +
      theory() +
      list() +
      "</details>";
  if (u.related.length)
    html +=
      "<h2>" +
      t("Repaso opcional", "Optional review") +
      "</h2>" +
      u.related
        .map((id) =>
          btn(
            id.slice(0, 2) + " · " + esc(label(unitsById.get(id).title)),
            "openUnit('" + id + "')",
            "line",
          ),
        )
        .join("");
  return html + "</article>";
}
function lessonView(u, l) {
  const progress = d.pilots?.[l.id] || [];
  let html =
    btn("← " + esc(label(u.title)), "openUnit('" + u.id + "')") +
    '<article class="module"><small>' +
    l.id +
    '</small><h1 tabindex="-1">' +
    esc(label(l.title)) +
    "</h1><p>" +
    esc(explanation(l.rule)) +
    '</p><aside lang="en">' +
    esc(l.example) +
    "</aside>";
  for (const [i, [prompt, answers]] of l.tasks.entries()) {
    const row = progress[i] || { answer: "" };
    const recorded = row.eventId
      ? d.h.find((h) => h.eventId === row.eventId)
      : null;
    const correct =
      recorded?.result === "ok" ||
      answers.some((a) => normalizeAnswer(a) === normalizeAnswer(row.answer));
    html +=
      "<h2>" +
      (i
        ? t("Ahora sin opciones", "Now without options")
        : t("Práctica guiada", "Guided practice")) +
      '</h2><label lang="en">' +
      esc(prompt) +
      '<input autocomplete="off" maxlength="120" id="practice' +
      i +
      '" value="' +
      esc(row.answer) +
      '" ' +
      (row.checked ? "readonly" : "") +
      ' oninput="pilotInput(' +
      i +
      ",this.value)\" onkeydown=\"if(event.key==='Enter'&&!event.repeat&&!event.isComposing)confirmPilot(" +
      i +
      ')"></label>';
    if (!row.checked) {
      html += btn(t("Comprobar", "Check"), "confirmPilot(" + i + ")", "go");
      break;
    }
    if (!correct && (!recorded || recorded.result === "review"))
      html +=
        "<div class=response>" +
        compareWords(row.answer, nearest(row.answer, answers)) +
        "</div>";
    html +=
      '<aside role="status">' +
      (recorded && recorded.result !== "review"
        ? resultLabel(recorded.result)
        : correct
          ? t("Correcto", "Correct")
          : t("Respuesta incorrecta. Solución", "Incorrect answer. Solution")) +
      " · <strong>" +
      esc(correct ? row.answer : nearest(row.answer, answers)) +
      "</strong>" +
      (correct ? "" : "<p>" + esc(explanation(l.rule)) + "</p>") +
      "</aside>";
    if (!correct) {
      if (recorded) html += coaching(recorded.eventId);
      const index = recorded ? d.h.indexOf(recorded) : -1;
      if (index >= 0)
        html +=
          d.h[index].result === "review" && !d.h[index].review
            ? btn(
                t("Pedir revisión", "Request review"),
                "flagEvent(" + index + ")",
              )
            : "";
    }
  }
  if (lessonDone(l))
    html +=
      "<p>" +
      t("Lección completada", "Lesson complete") +
      "</p>" +
      btn(
        lessonIndex === 3
          ? t("Volver a la unidad", "Back to unit")
          : t("Siguiente lección →", "Next lesson →"),
        "openUnit('" +
          u.id +
          "'," +
          (lessonIndex === 3 ? "null" : lessonIndex + 1) +
          ")",
        "go",
      );
  return html + "</article>";
}
function normalizeAnswer(s) {
  return s
    .trim()
    .toLowerCase()
    .replaceAll("’", "'")
    .replace(/\s+/g, " ")
    .replace(/[.!?]$/, "");
}
function pilotInput(i, value) {
  const id = currentUnit.lessons[lessonIndex].id;
  d.pilots ??= {};
  d.pilots[id] ??= [];
  d.pilots[id][i] = { answer: value, checked: false };
  save();
}
function confirmPilot(i) {
  const field = document.getElementById("practice" + i);
  if (field.readOnly) return;
  if (!field.value.trim()) return field.focus();
  const id = currentUnit.lessons[lessonIndex].id;
  if (d.pilots?.[id]?.[i]?.answer !== field.value) pilotInput(i, field.value);
  const row = d.pilots[id][i];
  row.checked = true;
  const [prompt, answers] = currentUnit.lessons[lessonIndex].tasks[i];
  const correct = answers.some(
    (x) => normalizeAnswer(x) === normalizeAnswer(row.answer),
  );
  row.eventId = crypto.randomUUID();
  const skillId = pilotSkill(id, i);
  logAttempt({
    eventId: row.eventId,
    activityId: id + "." + i,
    source: "pilot",
    skillId,
    type: "fill_blank",
    mode: skillId.startsWith("reading.")
      ? "understand"
      : i
        ? "retrieve"
        : "recognize",
    difficulty: i ? 3 : 2,
    context: { A1: "introductions", B1: "daily life", B2: "film production" }[
      id.slice(0, 2)
    ],
    planId: null,
    question: prompt,
    answer: row.answer,
    variants: answers,
    expected: nearest(row.answer, answers),
    result: correct ? "ok" : "review",
    date: today(),
    at: new Date().toISOString(),
  });
  show(1);
  const target =
    main.querySelector("#practice1:not([readonly])") ||
    main.querySelector(".go");
  target.focus();
}
function validatePilots(progress) {
  if (progress === undefined) return;
  requireValid(
    progress && typeof progress === "object" && !Array.isArray(progress),
  );
  for (const [id, rows] of Object.entries(progress)) {
    const l = unitsById.get(id.slice(0, -4))?.lessons.find((l) => l.id === id);
    requireValid(l?.tasks && Array.isArray(rows) && rows.length <= 2);
    for (const [i, row] of rows.entries())
      requireValid(
        typeof row?.answer === "string" &&
          typeof row.checked === "boolean" &&
          (!i || rows[0].checked) &&
          (!row.checked || row.answer.trim()),
      );
  }
}
