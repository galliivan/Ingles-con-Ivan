function items(draft = d) {
  return [
    [
      "Results and processes",
      "I ___ (edit) three videos so far today.",
      ["have edited", "'ve edited"],
      "La cantidad terminada destaca el resultado. Usá have + participio.",
      "The completed number highlights the result. Use have + past participle.",
    ],
    [
      "For & since",
      "The team has been filming ___ Monday.",
      ["since"],
      "Monday marca el inicio. Usá since para un punto de partida.",
      "Monday marks the starting point. Use since for a starting point.",
    ],
    [
      "Ongoing actions",
      "I ___ (work) on this cut all day. I’m still editing it.",
      ["have been working", "'ve been working"],
      "Para destacar la actividad en curso, usá have been + verbo en -ing.",
      "To emphasize an ongoing activity, use have been + verb ending in -ing.",
    ],
    ...draft.extra,
  ];
}
const today = () => new Date().toLocaleDateString("sv-SE");
function extend(d) {
  if (!d.base) {
    d.base = items(d).length;
    d.extra.push(
      ...[
        ["We have been here ___ two hours.", "for", 1],
        ["She ___ (deliver) all five files so far.", "has delivered", 0],
        [
          "They ___ (film) since dawn and are still filming. (continuous)",
          "have been filming",
          2,
        ],
        ["He has worked here ___ 2021.", "since", 1],
        [
          "We ___ (finish) three projects so far this month.",
          "have finished",
          0,
        ],
        [
          "She ___ (edit) for hours and is still at it. (continuous)",
          "has been editing",
          2,
        ],
        ["I have known the director ___ a decade.", "for", 1],
        [
          "They ___ (send) all four drafts. The folder is complete.",
          "have sent",
          0,
        ],
        [
          "How long ___ (you / wait) for the export? (continuous)",
          "have you been waiting",
          2,
        ],
      ].map(([q, a, k]) => [
        items(d)[k][0],
        q,
        [
          a,
          ...(/^(have|has) (?!you)/.test(a)
            ? [a.replace(/^have/, "'ve").replace(/^has/, "'s")]
            : []),
        ],
        ...(k == 1
          ? a == "for"
            ? ["For indica duración.", "For expresses duration."]
            : ["Since marca el inicio.", "Since marks the start."]
          : items(d)[k].slice(3)),
      ]),
    );
  }
}
const nonempty = (x) => typeof x === "string" && x.trim().length > 0;
const validItem = (x) =>
  Array.isArray(x) &&
  x.length === 5 &&
  [x[0], x[1], x[3], x[4]].every(nonempty) &&
  x[1].includes("___") &&
  Array.isArray(x[2]) &&
  x[2].length &&
  x[2].every(nonempty);
function requireValid(ok) {
  if (!ok) throw Error("Invalid data");
}
function convert(input) {
  const state = structuredClone(input);
  validateInterests(state.interests);
  validatePilots(state.pilots);
  const legacy = state.version === undefined;
  requireValid(legacy || state.version === 1);
  requireValid(
    Array.isArray(state.extra) &&
      state.extra.every(validItem) &&
      Array.isArray(state.h) &&
      state.h.every(
        (h) =>
          nonempty(h?.question) &&
          typeof h.answer === "string" &&
          nonempty(h.result),
      ),
  );
  validatePractice(state);
  validateRecall(state);
  checkExchange(state);
  requireValid(typeof state.e === "boolean" && typeof state.draft === "string");
  const index = (i) =>
    Number.isInteger(i) && i >= 0 && i < 3 + state.extra.length;
  requireValid(index(state.i));
  if (legacy) extend(state);
  const bank = items(state);
  requireValid(
    Number.isInteger(state.base) &&
      state.base >= 3 &&
      state.base + 9 <= bank.length,
  );
  if (legacy) {
    state.version = 1;
    state.keys = bank.map((_, i) => "legacy-" + i);
    for (const h of state.h) h.eventId = crypto.randomUUID();
    if (state.plan) {
      requireValid(
        Array.isArray(state.plan.ids) && state.plan.ids.every(index),
      );
      state.plan.ids = state.plan.ids.map((i) => state.keys[i]);
      state.plan.id = crypto.randomUUID();
    }
  }
  requireValid(
    Array.isArray(state.keys) &&
      state.keys.length === bank.length &&
      state.keys.every(nonempty) &&
      new Set(state.keys).size === bank.length,
  );
  requireValid(
    state.h.every((h) => nonempty(h.eventId)) &&
      new Set(state.h.map((h) => h.eventId)).size === state.h.length,
  );
  validateDaily(state);
  const p = state.plan;
  if (p) {
    requireValid(
      nonempty(p.id) &&
        Array.isArray(p.ids) &&
        (p.ids.length > 0 || p.version === 2) &&
        p.ids.length <= 12 &&
        new Set(p.ids).size === p.ids.length &&
        p.ids.every(
          (k) =>
            nonempty(k) &&
            (state.keys.includes(k) ||
              (p.version === 2 && dayActivity(state, k))),
        ),
    );
    requireValid(
      Number.isInteger(p.n) &&
        p.n >= 0 &&
        p.n <= p.ids.length &&
        !!p.end === (p.ids.length > 0 && p.n === p.ids.length),
    );
    if (state.daily) requireValid(p.ids[p.n] === state.keys[state.i]);
  }
  state.cache ??= {};
  requireValid(typeof state.cache === "object" && !Array.isArray(state.cache));
  function verify(i, answer, result, event, selection) {
    requireValid(
      typeof answer === "string" &&
        [undefined, null, "ok", "review"].includes(result),
    );
    requireValid(
      selection == null ||
        (Array.isArray(selection) &&
          selection.length === 2 &&
          selection.every(
            (n) => Number.isInteger(n) && n >= 0 && n <= answer.length,
          )),
    );
    if (!result) return null;
    const matching = state.h.filter(
      (h) =>
        h.question === bank[i][1] && h.answer === answer && h.result === result,
    );
    return legacy
      ? matching.length === 1
        ? matching[0].eventId
        : null
      : (matching.find((h) => h.eventId === event)?.eventId ?? null);
  }
  state.event = verify(
    state.i,
    state.draft,
    state.result,
    state.event,
    state.selection,
  );
  for (const [key, row] of Object.entries(state.cache)) {
    const i = Number(key.replace(/^day/, ""));
    requireValid(/^(day)?\d+$/.test(key) && index(i) && Array.isArray(row));
    row[3] = verify(i, row[0], row[2], row[3], row[4]);
  }
  refreshDay(state, today());
  return state;
}
function fresh() {
  return convert({ e: false, i: 0, h: [], draft: "", extra: [] });
}
function refreshDay(state, date) {
  const old = state.plan;
  if (old && (old.ids.length ? !old.end || old.end >= date : old.date >= date))
    return false;
  state.plan = makePlan(state, date);
  if (old)
    for (const key of Object.keys(state.cache))
      if (key.startsWith("day")) delete state.cache[key];
  state.daily = false;
  return true;
}
