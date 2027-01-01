// A plan stores references to immutable, append-only activities. Free drafts never live here.
const dailyLevels = ["A1", "B1", "B2"];
const dailyDurations = [5, 15, 30];
function cardActivity(c) {
  const info = skills[c.skillId],
    lesson = skillLesson(c.skillId);
  return {
    id: c.id,
    skillId: c.skillId,
    lessonId: info.lesson,
    type: "fill_blank",
    prompt: c.prompt,
    acceptedAnswers: c.answers,
    context: c.context,
    difficulty: c.difficulty,
    hint: { es: info.cue[0], en: info.cue[1] },
    feedback: { es: lesson.rule[0], en: lesson.rule[1] },
    example: c.example || lesson.example,
  };
}
function dayActivity(state, id) {
  if (id.startsWith("var:"))
    return exercises(state).find((a) => a.id === id.slice(4));
  const c = id.startsWith("card:") && reviewCardById.get(id.slice(5));
  return c && cardActivity(c);
}
const activityLoad = (a) =>
  a.type === "reading"
    ? Math.min(6, 1 + a.questions.length + Math.floor(a.text.length / 500))
    : a.type === "matching"
      ? Math.min(5, Math.ceil(a.left.length / 2))
      : a.type === "transformation" || a.type === "word_order"
        ? 2
        : a.type === "fill_blank"
          ? Math.max(1, Math.min(4, a.prompt.split("___").length - 1))
          : 1;
function dailyPool(state, level, date) {
  const rows = [],
    last = new Map(),
    flagged = new Set();
  const selectedTopics = state.interests?.topics || [];
  const avoidFilmBias =
    selectedTopics.length > 0 && !selectedTopics.includes("video");
  for (const [i, h] of state.h.entries()) {
    if (!h.activityId) continue;
    last.set(h.activityId, i);
    if (h.result === "disputed" || h.result === "ambiguous")
      flagged.add(h.activityId);
  }
  const add = (id, a, source, priority, topic = null) => {
    const used = last.get(a.id);
    const busy =
      (state.recall?.id === a.id && !state.recall.eventId) ||
      (state.practice?.["a." + a.id] && !state.practice["a." + a.id].event) ||
      (source === "classic" &&
        ((!state.daily && state.keys[state.i] === a.id && state.draft) ||
          state.cache?.[state.keys.indexOf(a.id)]?.[0]));
    const stage = busy
      ? "in_progress"
      : flagged.has(a.id)
        ? "flagged"
        : used === undefined
          ? "available"
          : state.h[used].date === date
            ? "completed"
            : "reusable";
    rows.push({
      id,
      skill: a.skillId,
      prompt: promptKey(activityPrompt(a)),
      source,
      stage,
      priority:
        priority +
        (topic ? -5 : avoidFilmBias && a.context === "film production" ? 4 : 0),
      topic,
      example: topic && a.example,
      last: used ?? -1,
      cost: activityLoad(a),
      difficulty: a.difficulty || 3,
    });
  };
  if (level === "B2") {
    items(state).forEach((q, i) =>
      add(
        state.keys[i],
        {
          id: state.keys[i],
          prompt: q[1],
          type: "fill_blank",
          ...dailyReference.get(q[1]),
        },
        "classic",
        i >= state.base + 9 ? 0 : 3,
      ),
    );
    exercises(state).forEach((a, i) => {
      if (!missingTransformationSource(a))
        add("var:" + a.id, a, "mixed", i >= samples.length ? 0 : 1);
    });
  }
  for (const c of [...selectedInterestCards(state), ...reviewCards])
    if (skills[c.skillId].lesson.startsWith(level))
      add("card:" + c.id, cardActivity(c), "card", 2, c.topic);
  return rows;
}
function chooseMix(pool, memory, limit, ratio) {
  const picks = [],
    seen = new Set(),
    counts = [0, 0, 0];
  let left = limit;
  while (left > 0) {
    let best = null,
      score = -Infinity;
    const last = picks.at(-1);
    for (const row of pool) {
      if (
        row.cost > left ||
        seen.has(row.prompt) ||
        !["available", "reusable"].includes(row.stage)
      )
        continue;
      if (
        row.skill &&
        picks.length >= 3 &&
        picks.slice(-3).every((x) => x.skill === row.skill)
      )
        continue;
      const m = memory[row.skill],
        newItem = row.stage === "available";
      const support =
        m &&
        (m.flags.includes("NEEDS_SUPPORT") ||
          m.lastOutcome === "INCORRECT" ||
          m.lastOutcome === "ASSISTED" ||
          m.lastOutcome === "REVEALED");
      const due = m?.flags.includes("REVIEW_DUE");
      const categories = [];
      if (newItem) categories.push(0);
      if (due || !newItem) categories.push(1);
      if (support && counts[2] < picks.length - counts[2]) categories.push(2);
      for (const k of categories) {
        // Largest unmet share first. Unseen examples can also retrieve a familiar skill.
        const deficit = ratio[k] * (picks.length + 1) - counts[k];
        const rank =
          deficit * 100 +
          (newItem ? 25 : 0) +
          (k === 1 && due ? 18 : 0) +
          (k === 2 && support ? 10 : 0) -
          row.priority * 3 -
          (row.skill && last?.skill === row.skill ? 8 : 0) -
          (row.topic && last?.topic === row.topic ? 7 : 0) -
          Math.abs(row.difficulty - (m?.difficulty.target || 3)) -
          (row.last + 1) / 100000;
        if (rank > score) {
          best = { ...row, kind: k };
          score = rank;
        }
      }
    }
    if (!best) break;
    seen.add(best.prompt);
    counts[best.kind]++;
    left -= best.cost;
    picks.push(best);
  }
  return picks;
}
function makePlan(state, date) {
  const level = state.preferences?.level || "B2",
    duration = state.preferences?.duration || 30;
  const limit = duration === 5 ? 2 : duration === 15 ? 6 : 12;
  const pool = dailyPool(state, level, date),
    memory = memoryFor(state, date);
  const active = Object.values(memory).filter(
    (m) => skills[m.skillId]?.lesson.startsWith(level) && m.last,
  );
  const last =
    active
      .map((m) => m.last)
      .sort()
      .at(-1) || state.plan?.end;
  const absent = last && calendarDay(date) - calendarDay(last) >= 7;
  const struggling =
    active.some((m) => m.flags.includes("NEEDS_SUPPORT")) ||
    active.filter((m) => m.lastOutcome === "INCORRECT").length >= 2;
  const strategy = absent ? "return" : struggling ? "support" : "regular";
  const ratio = {
    regular: [0.6, 0.25, 0.15],
    support: [0.4, 0.2, 0.4],
    return: [0.4, 0.45, 0.15],
  }[strategy];
  // Preserve the tested first B2 walkthrough for a new learner.
  const initial =
    level === "B2" &&
    !state.plan &&
    !state.h.length &&
    !state.interests?.topics.length &&
    state.keys.length === 12 &&
    limit === 12;
  const picks = initial
    ? pool.slice(0, 12).map((x) => ({ ...x, kind: 0 }))
    : chooseMix(pool, memory, limit, ratio);
  const focus = [
    ...new Set(
      [...picks]
        .sort((a, b) => b.kind - a.kind)
        .map((x) => x.skill)
        .filter(Boolean),
    ),
  ].slice(0, duration === 5 ? 1 : 2);
  const notes = focus.map((skill) => {
    const lesson = skillLesson(skill);
    const relevant = picks.find((row) => row.skill === skill && row.example);
    return {
      skill,
      rule: [...lesson.rule],
      example: relevant?.example || lesson.example,
    };
  });
  const cost = picks.reduce((n, x) => n + x.cost, 0);
  const selected = new Set(picks.map((x) => x.prompt));
  return {
    id: crypto.randomUUID(),
    version: 2,
    date,
    level,
    duration,
    strategy,
    notes,
    ids: picks.map((x) => x.id),
    kinds: picks.map((x) => x.kind),
    minutes: Math.min(duration, Math.ceil(cost * 2 + notes.length * 2.5)),
    reserve: new Set(
      pool
        .filter((x) => x.stage === "available" && !selected.has(x.prompt))
        .map((x) => x.prompt),
    ).size,
    n: 0,
    started: false,
  };
}
function validateDaily(state) {
  const p = state.plan;
  if (state.preferences)
    requireValid(
      dailyLevels.includes(state.preferences.level) &&
        dailyDurations.includes(state.preferences.duration),
    );
  if (!p?.version) return;
  requireValid(
    p.version === 2 &&
      dailyLevels.includes(p.level) &&
      dailyDurations.includes(p.duration) &&
      Array.isArray(p.kinds) &&
      p.kinds.length === p.ids.length &&
      p.kinds.every((k) => [0, 1, 2].includes(k)),
  );
  requireValid(
    Array.isArray(p.notes) &&
      p.notes.length <= 2 &&
      p.notes.every(
        (n) =>
          Object.hasOwn(skills, n.skill) &&
          Array.isArray(n.rule) &&
          n.rule.length === 2 &&
          n.rule.every(nonempty) &&
          nonempty(n.example),
      ),
  );
  requireValid(
    Number.isInteger(p.minutes) &&
      p.minutes >= 0 &&
      p.minutes <= p.duration &&
      Number.isInteger(p.reserve) &&
      p.reserve >= 0,
  );
  const row = p.entry;
  if (!row) return;
  const a = dayActivity(state, p.ids[p.n] || "");
  requireValid(
    a &&
      Array.isArray(row.values) &&
      row.values.length <= alternatives(a)[0].length &&
      row.values.every((v) => typeof v === "string" && v.length <= 300) &&
      typeof row.hint === "boolean",
  );
  if (row.selection !== undefined)
    requireValid(
      Array.isArray(row.selection) &&
        row.selection.length === 3 &&
        row.selection.every((n) => Number.isInteger(n) && n >= 0) &&
        row.selection[0] < alternatives(a)[0].length,
    );
  if (a.tokens)
    requireValid(
      new Set(row.values).size === row.values.length &&
        row.values.every((v) => a.tokens.some((x) => x.id === v)),
    );
  if (row.event)
    requireValid(
      state.h.some(
        (h) =>
          h.eventId === row.event && h.planId === p.id && h.activityId === a.id,
      ),
    );
}
function planSettings() {
  const prefs = d.preferences || { level: "B2", duration: 30 };
  return (
    '<fieldset class="preferences"><legend>' +
    t("Plan diario", "Daily plan") +
    "</legend>" +
    t(
      "Si ya empezaste, los cambios se aplican al próximo plan.",
      "If you already started, changes apply to your next plan.",
    ) +
    "<div class=row>" +
    [
      ["level", t("Nivel piloto", "Pilot level"), dailyLevels],
      ["duration", t("Minutos", "Minutes"), dailyDurations],
    ]
      .map(
        ([key, name, values]) =>
          "<label>" +
          name +
          ' <select id="pref-' +
          key +
          '">' +
          values
            .map(
              (v) =>
                "<option " +
                (prefs[key] === v ? "selected" : "") +
                ">" +
                v +
                "</option>",
            )
            .join("") +
          "</select></label>",
      )
      .join("") +
    btn(t("Guardar plan", "Save plan"), "setPlanPreferences()") +
    "</div></fieldset>"
  );
}
function updateUnstartedPlan() {
  if (plan.version !== 2 || plan.started || plan.end || plan.n || d.daily)
    return false;
  plan = d.plan = makePlan(d, today());
  return true;
}
function setPlanPreferences() {
  d.preferences = {
    level: document.getElementById("pref-level").value,
    duration: Number(document.getElementById("pref-duration").value),
  };
  const replace = updateUnstartedPlan();
  show(0);
  window.scrollTo(0, 0);
  main.insertAdjacentHTML(
    "afterbegin",
    "<aside role=status>" +
      (replace
        ? t("Plan actualizado.", "Plan updated.")
        : t("Guardado para tu próximo plan.", "Saved for your next plan.")) +
      "</aside>",
  );
}
function planTheory() {
  if (!plan.notes?.length) return theory();
  return plan.notes
    .map(
      (n) =>
        "<p><strong>" +
        esc(explanation(skills[n.skill].name)) +
        "</strong><br>" +
        esc(explanation(n.rule)) +
        "</p><aside lang=en>" +
        esc(n.example) +
        "</aside>",
    )
    .join("");
}
function purpose(k) {
  return [
    t("Práctica", "Practice"),
    t("Repaso", "Review"),
    t("Refuerzo", "Extra support"),
  ][k];
}
function mixSummary() {
  if (!plan.kinds) return "";
  const counts = [0, 1, 2].map((k) => plan.kinds.filter((n) => n === k).length);
  return (
    "<p class=mix>" +
    counts
      .map((n, i) => (n ? n + " · " + purpose(i) : ""))
      .filter(Boolean)
      .join("　") +
    "</p>"
  );
}
function planTitle() {
  const level = plan.level || "B2";
  return level === "B2"
    ? "Results and processes"
    : label(catalog[level][0].title);
}
function planPrompt() {
  if (!plan.version || plan.level !== "B2") return "";
  const reserve = dailyPool(d, plan.level, today()).filter(
    (a) => a.stage === "available" && !plan.ids.includes(a.id),
  ).length;
  if (reserve > 14) return "";
  const message =
    reserve === 0
      ? t(
          "Sin actividades nuevas en reserva. Podés repasar o importar más.",
          "No new activities in reserve. Review or import more.",
        )
      : reserve <= 7
        ? t(
            "Quedan pocas actividades nuevas. Podés importar más.",
            "Only a few new activities remain. You can import more.",
          )
        : t(
            "Podés preparar material para los próximos días.",
            "You can prepare material for upcoming days.",
          );
  return (
    "<details><summary>" +
    t("Reserva de práctica", "Practice reserve") +
    " · " +
    reserve +
    "</summary><p>" +
    message +
    "</p>" +
    btn(t("Preparar pedido", "Prepare request"), "show(2)") +
    "</details>"
  );
}
function advanceDaily() {
  delete plan.entry;
  if (++plan.n >= plan.ids.length) {
    plan.end = today();
    d.daily = false;
    return show(5);
  }
  resumePlan();
}
function finishMixedDay() {
  if (page === 9 && plan.entry?.event) advanceDaily();
}
