// Pure replay of the event log. Days are local calendar labels, never elapsed hours.
const spacingDays = [1, 3, 7, 14, 30, 60, 120];
function calendarDay(date) {
  if (typeof date !== "string" || !/^\d{4}-\d\d-\d\d$/.test(date)) return NaN;
  const ms = Date.parse(date + "T00:00:00Z");
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === date
    ? ms / 86400000
    : NaN;
}
const dayLabel = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
function outcome(e) {
  switch (e.result) {
    case "ok":
      return e.hint || e.retry ? "ASSISTED" : "CORRECT";
    case "assisted":
      return "ASSISTED";
    case "review":
      return "INCORRECT";
    case "revealed":
      return "REVEALED";
    case "skipped":
      return "SKIPPED";
    case "disputed":
    case "ambiguous":
      return "DISPUTED";
    default:
      return "IN_PROGRESS";
  }
}
const cognitiveMode = (e) =>
  e.mode ||
  {
    reading: "understand",
    multiple_choice: "recognize",
    matching: "recognize",
    find_error: "recognize",
    word_order: "recognize",
    transformation: "apply",
    fill_blank: "retrieve",
  }[e.type] ||
  "unknown";
function classify(e) {
  if (e.review?.verdict === "accept") return "alternative";
  if (outcome(e) !== "INCORRECT") return null;
  if (e.type === "word_order") return "order";
  if (
    typeof e.expected !== "string" ||
    !e.expected ||
    !e.answer ||
    ["reading", "matching", "find_error"].includes(e.type)
  )
    return "uncertain";
  const clean = (s) =>
    s.trim().toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ");
  const a = clean(e.answer),
    b = clean(e.expected);
  if (a.replace(/[.,!?]/g, "") === b.replace(/[.,!?]/g, ""))
    return "punctuation";
  if (a.split(" ").sort().join(" ") === b.split(" ").sort().join(" "))
    return "order";
  const left = a.split(" "),
    right = b.split(" ");
  let i = 0;
  while (i < left.length && left[i] === right[i]) i++;
  if (
    ["for", "since", "in", "on", "at", "to", "from", "of", "with"].includes(
      right[i],
    ) &&
    ["for", "since", "in", "on", "at", "to", "from", "of", "with"].includes(
      left[i],
    )
  )
    return "preposition";
  if (
    ["a", "an", "the"].includes(left[i]) ||
    ["a", "an", "the"].includes(right[i])
  )
    return "article";
  if (
    [
      ["has", "have"],
      ["am", "is", "are"],
      ["was", "were"],
      ["do", "does"],
    ].some((group) => group.includes(left[i]) && group.includes(right[i]))
  )
    return "agreement";
  if (e.skillId === "grammar.present.habit" && (a + "s" === b || b + "s" === a))
    return "agreement";
  if (
    /\b(been|had|have|has|was|were|is|are)\b/.test(a + " " + b) &&
    left.length !== right.length
  )
    return "tense";
  if (
    left.length === right.length &&
    left[i]?.length >= 4 &&
    right[i]?.length >= 4
  ) {
    const x = left[i],
      y = right[i];
    if (
      x.length === y.length &&
      [...x].filter((c, j) => c !== y[j]).length === 1
    )
      return "spelling";
    if (Math.abs(x.length - y.length) === 1) {
      const [long, short] = x.length > y.length ? [x, y] : [y, x];
      if (
        [...long].some((_, k) => long.slice(0, k) + long.slice(k + 1) === short)
      )
        return "spelling";
    }
  }
  if (typeof e.skillId === "string" && e.skillId.startsWith("vocabulary."))
    return "lexical";
  return "uncertain";
}
function difficultyAdvice(rows) {
  const recent = rows.filter((e) => !e.retry && Number.isInteger(e.difficulty));
  const last = recent.at(-1);
  if (!last) return { decision: "insufficient", count: 0 };
  const group = recent
    .filter(
      (e) =>
        e.difficulty === last.difficulty &&
        cognitiveMode(e) === cognitiveMode(last),
    )
    .slice(-10);
  const successes = group.filter((e) => outcome(e) === "CORRECT").length;
  const decision =
    group.length < 10
      ? "insufficient"
      : successes >= 9
        ? "explore"
        : successes >= 7
          ? "maintain"
          : successes >= 5
            ? "support"
            : "prerequisite";
  const shift =
    decision === "explore"
      ? 1
      : ["support", "prerequisite"].includes(decision)
        ? -1
        : 0;
  return {
    count: group.length,
    decision,
    target: Math.min(5, Math.max(1, last.difficulty + shift)),
  };
}
function summarizeSkill(id, rows, now, intervals) {
  let step = -1,
    due = null,
    advanced = null,
    failed = null,
    assisted = null,
    exposed = null,
    lastRecall = null;
  let independent = 0,
    helped = 0,
    errors = 0,
    reveals = 0,
    retained = 0,
    transfers = 0,
    production = 0,
    streak = 0,
    longGap = false;
  const days = new Set(),
    contexts = new Set(),
    patterns = new Map(),
    modes = { understand: 0, recognize: 0, retrieve: 0, apply: 0, unknown: 0 };
  let recurring = null;
  for (const e of rows) {
    const n = calendarDay(e.date),
      result = outcome(e),
      mode = cognitiveMode(e);
    if (result === "CORRECT") {
      independent++;
      modes[mode]++;
      if (mode === "retrieve" || mode === "apply") production++;
      if (e.context) {
        if (contexts.size && !contexts.has(e.context)) transfers++;
        contexts.add(e.context);
      }
      days.add(n);
      if (lastRecall !== null && n > lastRecall) {
        retained++;
        if (n - lastRecall >= 7 && n - exposed >= 7) longGap = true;
      }
      lastRecall = n;
      if (
        n !== failed &&
        n !== assisted &&
        n !== advanced &&
        (due === null || n >= due)
      ) {
        step = Math.min(intervals.length - 1, step + 1);
        due = n + intervals[step];
        advanced = n;
      }
      streak = 0;
      recurring = null;
    } else {
      if (result === "INCORRECT") {
        errors++;
        if (failed !== n) step = Math.max(-1, step - 1);
        failed = n;
        const kind = classify(e);
        const bucket = patterns.get(kind) || {
          count: 0,
          dates: new Set(),
          contexts: new Set(),
        };
        bucket.count++;
        bucket.dates.add(n);
        if (e.context) bucket.contexts.add(e.context);
        patterns.set(kind, bucket);
        if (!e.retry) {
          streak = kind === recurring ? streak + 1 : 1;
          recurring = kind;
        }
      } else {
        if (result === "REVEALED") reveals++;
        else helped++;
        assisted = n;
      }
      due = n + 1;
    }
    exposed = n;
  }
  const stats = Object.fromEntries(
    [...patterns].map(([key, v]) => [
      key,
      { count: v.count, days: v.dates.size, contexts: v.contexts.size },
    ]),
  );
  const trend = stats[recurring];
  const possible =
    recurring &&
    recurring !== "uncertain" &&
    streak >= 2 &&
    trend.days >= 2 &&
    trend.contexts >= 2;
  const qualified =
    independent >= 4 &&
    days.size >= 3 &&
    longGap &&
    contexts.size >= 2 &&
    (production > 0 || id.startsWith("reading."));
  const stage = qualified
    ? "CONSOLIDATED"
    : independent >= 2 && days.size >= 2
      ? "CONSOLIDATING"
      : rows.length >= 2
        ? "PRACTICING"
        : rows.length
          ? "INTRODUCED"
          : "UNSEEN";
  const difficulty = difficultyAdvice(rows);
  const flags = [];
  if (due !== null && now >= due) flags.push("REVIEW_DUE");
  if (streak >= 2 || ["support", "prerequisite"].includes(difficulty.decision))
    flags.push("NEEDS_SUPPORT");
  if (difficulty.decision === "insufficient") flags.push("INSUFFICIENT_DATA");
  if (possible) flags.push("POSSIBLE_MISCONCEPTION");
  return {
    skillId: id,
    lastOutcome: rows.length ? outcome(rows.at(-1)) : null,
    stage,
    step,
    next: due === null ? null : dayLabel(due),
    last: exposed === null ? null : dayLabel(exposed),
    flags,
    metrics: {
      correct: independent + helped,
      independent,
      helped,
      errors,
      reveals,
      retained,
      transfers,
      production,
      days: days.size,
      contexts: contexts.size,
      modes,
    },
    patterns: stats,
    recurring,
    streak,
    difficulty,
    support:
      streak >= 4
        ? "defer"
        : streak === 3
          ? "guide"
          : streak === 2
            ? "hint"
            : streak === 1
              ? "explain"
              : "none",
  };
}
function replay(events, date, { intervals = spacingDays, skills = [] } = {}) {
  const now = calendarDay(date);
  if (
    !Number.isFinite(now) ||
    !intervals.length ||
    !intervals.every((x) => Number.isInteger(x) && x > 0)
  )
    throw Error("Invalid calendar");
  const seen = new Set(),
    groups = new Map(skills.map((id) => [id, []]));
  for (const e of events) {
    if (
      !e.eventId ||
      seen.has(e.eventId) ||
      typeof e.skillId !== "string" ||
      !e.skillId ||
      !(calendarDay(e.date) <= now)
    )
      continue;
    seen.add(e.eventId);
    if (["DISPUTED", "SKIPPED", "IN_PROGRESS"].includes(outcome(e))) continue;
    if (!groups.has(e.skillId)) groups.set(e.skillId, []);
    groups.get(e.skillId).push(e);
  }
  return Object.fromEntries(
    [...groups].map(([id, rows]) => [
      id,
      summarizeSkill(
        id,
        rows.sort((a, b) => a.date.localeCompare(b.date)),
        now,
        intervals,
      ),
    ]),
  );
}
