// Navigation stays in memory. The event log remains the only source of progress.
let historySkill, historyOffset;
function openHistory(id = null, offset = 0) {
  historySkill = id;
  historyOffset = offset;
  show(10);
}

function historyDate(date) {
  const day = calendarDay(date);
  return Number.isFinite(day)
    ? new Intl.DateTimeFormat(t("es-AR", "en-GB"), {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(day * 86400000)
    : t("Sin fecha", "Undated");
}

function historyStage(m) {
  return label(
    {
      UNSEEN: ["Sin evidencia evaluada", "No assessed evidence"],
      INTRODUCED: ["Primer contacto", "First encounter"],
      PRACTICING: ["En práctica", "Practicing"],
      CONSOLIDATING: ["En consolidación", "Consolidating"],
      CONSOLIDATED: [
        "Consolidado en estas actividades",
        "Consolidated in these activities",
      ],
    }[m.stage],
  );
}

function historyProgress(m) {
  const a = m.metrics;
  const facts = [
    [
      t("Respuestas correctas", "Correct answers"),
      a.correct + " " + t("de", "of") + " " + (a.correct + a.errors),
    ],
    [t("Sin ayuda", "Unaided"), a.independent],
    [t("Con ayuda o en un reintento", "With help or on retry"), a.helped],
    [
      t(
        "Días en que volviste a acertar sin ayuda",
        "Later days with another unaided success",
      ),
      a.retained,
    ],
    [
      t(
        "Contextos nuevos resueltos sin ayuda tras el primero",
        "New contexts solved unaided after the first",
      ),
      a.transfers,
    ],
  ];
  const modes = [
    t("Comprender", "Understand"),
    t("Reconocer", "Recognize"),
    t("Recuperar de memoria", "Recall"),
    t("Aplicar", "Apply"),
    t("Sin clasificar", "Unclassified"),
  ];
  const list = (rows) =>
    "<dl>" +
    rows
      .map(([name, n]) => "<div><dt>" + name + "</dt><dd>" + n + "</dd></div>")
      .join("") +
    "</dl>";
  let html = '<article class="journal"><h2>' + historyStage(m) + "</h2>";
  const reason = {
    INTRODUCED: [
      "Ya tenés una primera experiencia con este tema.",
      "You’ve had a first encounter with this topic.",
    ],
    PRACTICING: [
      "Ya practicaste varias veces. Probá recordarlo otro día sin mirar la solución.",
      "You’ve practiced several times. Try recalling it another day without looking at the answer.",
    ],
    CONSOLIDATING: [
      "Ya acertaste sin ayuda en días distintos.",
      "You’ve answered correctly without help on different days.",
    ],
    CONSOLIDATED: [
      "Acertaste sin ayuda en distintos contextos y volviste a hacerlo tras una pausa de al menos una semana.",
      "You succeeded unaided in different contexts and again after a break of at least a week.",
    ],
  }[m.stage];
  if (reason) html += "<p>" + label(reason) + "</p>";
  if (!m.last)
    return (
      html +
      "<p>" +
      t(
        "Todavía faltan intentos evaluables para describir tu avance.",
        "There is too little evidence to describe progress yet.",
      ) +
      "</p></article>"
    );
  html +=
    "<p>" +
    t("Última práctica evaluada · ", "Last assessed practice · ") +
    historyDate(m.last) +
    "</p>";
  if (a.correct + a.errors)
    html +=
      list(facts) +
      "<h3>" +
      t("Qué resolviste sin ayuda", "What you solved unaided") +
      "</h3>" +
      list(
        ["understand", "recognize", "retrieve", "apply", "unknown"].flatMap(
          (k, i) =>
            k === "unknown" && !a.modes[k] ? [] : [[modes[i], a.modes[k]]],
        ),
      );
  if (a.reveals)
    html +=
      "<p>" +
      t("Soluciones consultadas · ", "Answers revealed · ") +
      a.reveals +
      "</p>";
  if (m.flags.includes("INSUFFICIENT_DATA"))
    html +=
      "<p>" +
      t(
        "Aún hay pocos intentos comparables para estimar la dificultad.",
        "Too few comparable attempts to estimate difficulty yet.",
      ) +
      "</p>";
  if (m.next)
    html +=
      "<p><strong>" +
      (m.flags.includes("REVIEW_DUE")
        ? t("Podés repasar cuando quieras.", "Review whenever you like.")
        : t("Repaso sugerido · ", "Suggested review · ") +
          historyDate(m.next)) +
      "</strong></p>";
  if (
    m.flags.includes("NEEDS_SUPPORT") ||
    m.flags.includes("POSSIBLE_MISCONCEPTION")
  )
    html +=
      '<p class="coach">' + esc(explanation(skills[m.skillId].cue)) + "</p>";
  return html + "</article>";
}

function historyEntry(e) {
  const source = {
    daily: t("Plan diario", "Daily plan"),
    recall: t("Repaso", "Review"),
    pilot: t("Curso", "Course"),
    mixed: t("Práctica variada", "Mixed practice"),
    free: t("Práctica libre", "Free practice"),
  };
  const status =
    outcome(e) === "ASSISTED"
      ? t("Correcto con ayuda o reintento", "Correct with help or retry")
      : resultLabel(e.result);
  const field = (title, value) =>
    value ? "<p><strong>" + title + "</strong><br>" + esc(value) + "</p>" : "";
  return (
    '<details class="journal"><summary>' +
    historyDate(e.date) +
    " · " +
    esc(status) +
    "</summary>" +
    (Object.hasOwn(source, e.source)
      ? "<small>" + source[e.source] + "</small>"
      : "") +
    field(t("Ejercicio", "Exercise"), e.question) +
    field(t("Tu respuesta", "Your answer"), e.answer) +
    field(t("Respuesta de referencia", "Reference answer"), e.expected) +
    (e.review
      ? "<p>" + t("Revisión aplicada", "Review applied") + "</p>"
      : "") +
    (!(calendarDay(e.date) <= calendarDay(today()))
      ? "<p>" +
        t(
          "Fecha ausente, inválida o futura. Fuera del cálculo.",
          "Missing, invalid or future date. Excluded from calculations.",
        ) +
        "</p>"
      : "") +
    "</details>"
  );
}

function levelPracticeProgress(level, memory) {
  const topics = Object.keys(skills).filter((id) =>
    skills[id].lesson.startsWith(level),
  );
  const consolidated = topics.filter(
    (id) => memory[id]?.stage === "CONSOLIDATED",
  );
  const units = catalog[level];
  const readyUnits = units.filter((unit) =>
    unit.lessons.some((lesson) => lesson.tasks),
  );
  const measuredLessons = new Set(topics.map((id) => skills[id].lesson));
  // A pilot can reach 100% without covering the level. Keep the advancement rule separate.
  const fullCoverage = units.every((unit) =>
    unit.lessons.every(
      (lesson) => lesson.tasks && measuredLessons.has(lesson.id),
    ),
  );
  const levels = Object.keys(catalog);
  const next = levels[levels.indexOf(level) + 1];
  const percent = topics.length
    ? Math.floor((100 * consolidated.length) / topics.length)
    : 0;
  const recommend =
    fullCoverage &&
    percent >= 80 &&
    next &&
    catalog[next].some((unit) => unit.lessons.some((lesson) => lesson.tasks));
  return {
    topics,
    consolidated,
    ready: readyUnits.length,
    total: units.length,
    percent,
    next,
    recommend,
  };
}

function historyLevelProgress(memory) {
  const active = plan.level || "B2";
  return (
    '<article class="journal level-progress"><h2>' +
    t("Avance de la práctica disponible", "Progress in available practice") +
    "</h2>" +
    dailyLevels
      .map((level) => {
        const progress = levelPracticeProgress(level, memory);
        const count = progress.consolidated.length;
        const status = (id) =>
          progress.consolidated.includes(id)
            ? t("Consolidada", "Consolidated")
            : t("Por consolidar", "Still practising");
        return (
          (level === active ? "<details open>" : "<details>") +
          "<summary>" +
          level +
          " · " +
          progress.percent +
          " %</summary><p>" +
          count +
          " / " +
          progress.topics.length +
          " " +
          t("competencias consolidadas", "skills consolidated") +
          "</p><p>" +
          progress.ready +
          " / " +
          progress.total +
          " " +
          t(
            "unidades del nivel con ejercicios",
            "units in this level with exercises",
          ) +
          "</p><ul>" +
          progress.topics
            .map(
              (id) =>
                "<li>" +
                esc(label(skills[id].name)) +
                " · " +
                status(id) +
                "</li>",
            )
            .join("") +
          "</ul>" +
          (progress.percent >= 80 && progress.next
            ? btn(
                (progress.recommend
                  ? t("Probá una actividad de ", "Try an activity in ")
                  : t("Explorá el temario de ", "Explore the outline for ")) +
                  progress.next,
                "openLevel('" + progress.next + "')",
              )
            : "") +
          "</details>"
        );
      })
      .join("") +
    "</article>"
  );
}

function historyView() {
  const events = evidenceFor(d);
  const groups = new Map();
  for (const e of events) {
    const id = Object.hasOwn(skills, e.skillId) ? e.skillId : "";
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(e);
  }
  const memory = replay(events, today(), { skills: Object.keys(skills) });
  const name = (id) =>
    id
      ? skills[id].lesson.slice(0, 2) + " · " + esc(label(skills[id].name))
      : t("Sin competencia identificada", "Unclassified skill");
  const title = (s) => '<h1 tabindex="-1">' + s + "</h1>";
  const id = historySkill;
  if (!groups.has(id)) {
    let html =
      title(t("Mi historial", "My history")) + historyLevelProgress(memory);
    if (!events.length)
      return (
        html +
        "<article>" +
        t(
          "Cuando termines una actividad, podrás consultar acá tus intentos. Los borradores quedan aparte.",
          "Finish an activity to see your attempts here. Drafts stay separate.",
        ) +
        "</article>"
      );
    html +=
      '<article class="journal"><h2>' +
      t("Por competencia", "By skill") +
      "</h2><p>" +
      t(
        "Elegí un tema para ver tus intentos. Una pausa no borra avances.",
        "Choose a topic to see your attempts. Taking a break preserves your progress.",
      ) +
      "</p>";
    for (const key of [...Object.keys(skills), ""]) {
      if (!groups.has(key)) continue;
      const m = key && memory[key];
      html += btn(
        "<strong>" +
          name(key) +
          "</strong><br>" +
          (m
            ? historyStage(m) +
              (m.metrics.independent
                ? "<br>" +
                  t("Aciertos sin ayuda · ", "Unaided successes · ") +
                  m.metrics.independent
                : "")
            : t("Solo consulta", "For reference")),
        "openHistory(" + JSON.stringify(key) + ")",
        "line",
      );
    }
    return html + "</article>";
  }
  const rows = groups.get(id).reverse();
  let html =
    title(name(id)) +
    btn(t("Todas las competencias", "All skills"), "openHistory()", "line") +
    (id
      ? historyProgress(memory[id])
      : "<article>" +
        t(
          "Estos intentos se conservan sin atribuir avances a una competencia.",
          "These attempts are kept without assigning progress to a skill.",
        ) +
        "</article>") +
    "<article><h2>" +
    t("Intentos recientes", "Attempt log") +
    "</h2>" +
    t(
      "Las omisiones, disputas pendientes y respuestas sin evaluar quedan fuera del cálculo.",
      "Skipped, disputed and unscored answers are excluded.",
    ) +
    "</article>";
  const start = historyOffset;
  html += rows
    .slice(start, start + 10)
    .map(historyEntry)
    .join("");
  const move = (s, n) =>
    btn(s, "openHistory(" + JSON.stringify(id) + "," + n + ")", "line");
  if (start) html += move(t("Más recientes", "Newer"), start - 10);
  if (start + 10 < rows.length)
    html += move(t("Anteriores", "Older"), start + 10);
  return html;
}
