// Shared structural contract for local examples and manual activity imports.
const str = { type: "string", minLength: 1, maxLength: 800 };
const idField = { ...str, pattern: "^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$" };
const arrayOf = (items, minItems = 1, maxItems = 16) => ({
  type: "array",
  items,
  minItems,
  maxItems,
});
const shape = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const bilingual = shape({ es: str, en: str });
const choices = arrayOf(shape({ id: idField, text: str }), 2);
const choiceFields = { options: choices, key: idField };
const variants = arrayOf(str);
const types = {
  multiple_choice: choiceFields,
  fill_blank: { acceptedAnswers: { oneOf: [variants, arrayOf(variants)] } },
  word_order: { tokens: choices, sequences: arrayOf(arrayOf(idField)) },
  find_error: { segments: choices, key: idField, correction: str },
  matching: {
    left: choices,
    right: choices,
    pairs: arrayOf(arrayOf(idField, 2, 2)),
  },
  transformation: {
    acceptedAnswers: variants,
    sourceSentences: arrayOf({ ...str, maxLength: 350 }, 1, 4),
    requiredPhrases: arrayOf({ ...str, maxLength: 100 }, 0, 8),
  },
  reading: {
    text: { ...str, maxLength: 3200 },
    questions: arrayOf(
      shape({ id: idField, prompt: str, ...choiceFields, evidence: str }),
      1,
      5,
    ),
  },
};
const oldTransformationFields = ["sourceSentences", "requiredPhrases"];
function activityContract(optional = []) {
  const oneOf = Object.entries(types).map(([type, fields]) => {
    const branch = shape({
      type: { const: type },
      id: idField,
      lessonId: idField,
      skillId: idField,
      difficulty: { type: "integer", minimum: 1, maximum: 5 },
      prompt: str,
      context: str,
      hint: bilingual,
      feedback: bilingual,
      example: str,
      ...fields,
    });
    branch.required = branch.required.filter((key) => !optional.includes(key));
    return branch;
  });
  return { oneOf };
}
const activitySchema = activityContract();
const storedActivitySchema = activityContract(oldTransformationFields);
function fits(x, s) {
  if (s.oneOf) return s.oneOf.filter((y) => fits(x, y)).length === 1;
  if (s.const) return x === s.const;
  switch (s.type) {
    case "string":
      return (
        typeof x === "string" &&
        x.trim().length >= s.minLength &&
        x.length <= s.maxLength &&
        (!s.pattern || new RegExp(s.pattern).test(x))
      );
    case "integer":
      return Number.isInteger(x) && x >= s.minimum && x <= s.maximum;
    case "object":
      return (
        x &&
        typeof x === "object" &&
        !Array.isArray(x) &&
        s.required.every((k) => Object.hasOwn(x, k)) &&
        Object.entries(x).every(
          ([k, value]) =>
            Object.hasOwn(s.properties, k) && fits(value, s.properties[k]),
        )
      );
    case "array":
      return (
        Array.isArray(x) &&
        x.length >= s.minItems &&
        x.length <= s.maxItems &&
        x.every((y) => fits(y, s.items))
      );
  }
}
const activitySkills = {
  "B2.M01.U01.L01": ["grammar.perfect.result"],
  "B2.M01.U01.L02": ["grammar.duration.for_since", "grammar.perfect.process"],
  "B2.M01.U01.L03": ["grammar.perfect.contrast"],
  "B2.M01.U01.L04": ["reading.production"],
};
const activityPrompt = (activity) =>
  [activity.prompt, ...(activity.sourceSentences || [])].join(" · ");

function missingTransformationSource(activity) {
  return activity?.type === "transformation" && !activity.sourceSentences;
}
function transformationNeedsReview(activity, answer) {
  return (
    activity?.type === "transformation" &&
    (!activity.sourceSentences ||
      activity.requiredPhrases.every((phrase) =>
        includesPhrase(answer, phrase),
      ))
  );
}
function evaluatedActivityResult(event, activity) {
  if (
    event.result === "review" &&
    !event.review &&
    transformationNeedsReview(activity, event.answer)
  )
    return "ambiguous";
  return event.result;
}
function phraseTokens(s) {
  return (
    normalizeAnswer(s).match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) || []
  ).join(" ");
}
function includesPhrase(text, phrase) {
  const words = phraseTokens(phrase);
  return (
    words.length > 0 &&
    (" " + phraseTokens(text) + " ").includes(" " + words + " ")
  );
}
function transformationProblem(a) {
  if (a.sourceSentences === undefined && a.requiredPhrases === undefined)
    return "";
  if (
    !a.sourceSentences ||
    new Set(a.sourceSentences.map(phraseTokens)).size !==
      a.sourceSentences.length ||
    (/\b(?:two|both|2) (?:source )?sentences\b/i.test(a.prompt) &&
      a.sourceSentences.length !== 2)
  )
    return "sourceSentences";
  if (
    !a.requiredPhrases ||
    new Set(a.requiredPhrases.map(phraseTokens)).size !==
      a.requiredPhrases.length ||
    a.requiredPhrases.some(
      (phrase) =>
        ![a.prompt, ...a.sourceSentences].some((line) =>
          includesPhrase(line, phrase),
        ) ||
        !a.acceptedAnswers.every((answer) => includesPhrase(answer, phrase)),
    )
  )
    return "requiredPhrases";
  return "";
}
function validActivity(a) {
  if (
    !fits(a, storedActivitySchema) ||
    !Object.hasOwn(activitySkills, a.lessonId) ||
    !activitySkills[a.lessonId].includes(a.skillId)
  )
    return false;
  const unique = (xs) => new Set(xs).size === xs.length;
  const keys = (xs) => xs.map((x) => x.id);
  const permutation = (xs, ids) =>
    unique(ids) &&
    ids.length === xs.length &&
    xs.every((x) => ids.includes(x.id));
  const choice = (q) =>
    unique(keys(q.options)) &&
    keys(q.options).includes(q.key) &&
    unique(q.options.map((x) => normalizeAnswer(x.text)));
  switch (a.type) {
    case "multiple_choice":
      return choice(a);
    case "find_error":
      return unique(keys(a.segments)) && keys(a.segments).includes(a.key);
    case "matching":
      return (
        unique(keys(a.left)) &&
        unique(keys(a.right)) &&
        permutation(
          a.left,
          a.pairs.map((p) => p[0]),
        ) &&
        permutation(
          a.right,
          a.pairs.map((p) => p[1]),
        )
      );
    case "word_order":
      return (
        unique(keys(a.tokens)) &&
        a.sequences.every((s) => permutation(a.tokens, s))
      );
    case "reading":
      return (
        unique(keys(a.questions)) &&
        a.questions.every((q) => choice(q) && a.text.includes(q.evidence))
      );
    case "fill_blank": {
      const n = a.prompt.split("___").length - 1;
      return n === 1
        ? a.acceptedAnswers.every((x) => typeof x === "string")
        : n > 1 &&
            n <= 6 &&
            a.acceptedAnswers.every((x) => Array.isArray(x) && x.length === n);
    }
    case "transformation":
      return !transformationProblem(a);
  }
}
const options = (...xs) => xs.map((text, i) => ({ id: "x" + i, text }));
function activity(
  type,
  lesson,
  skill,
  prompt,
  es,
  en,
  rule,
  ruleEn,
  example,
  fields,
) {
  const lessonId = "B2.M01.U01.L0" + lesson;
  return {
    type,
    id: "studio." + type,
    lessonId,
    skillId: activitySkills[lessonId][skill],
    difficulty: 3,
    prompt,
    context: "film production",
    hint: { es, en },
    feedback: { es: rule, en: ruleEn },
    example,
    ...fields,
  };
}
const samples = [
  activity(
    "multiple_choice",
    1,
    0,
    "All five files are ready. We ___ all five to the client.",
    "Fijate en la cantidad completada.",
    "Look at the completed quantity.",
    "Con we usá have seguido del participio sent.",
    "Use have with we and the past participle sent.",
    "We have sent both invoices.",
    { options: options("has sent", "have sent", "have send"), key: "x1" },
  ),
  activity(
    "fill_blank",
    2,
    0,
    "We’ve been here ___ Monday. We’ve been waiting ___ three days.",
    "Uno es un punto de partida y el otro una duración.",
    "One is a starting point and the other is a duration.",
    "Since introduce el comienzo y for indica cuánto tiempo pasó.",
    "Since marks the start and for gives the length of time.",
    "I’ve worked here since June, for six months.",
    { acceptedAnswers: [["since", "for"]] },
  ),
  activity(
    "word_order",
    2,
    1,
    "Build a statement about an ongoing search. Start with We.",
    "Buscá primero el auxiliar y después el participio de be.",
    "Find the auxiliary first, then the past participle of be.",
    "Looking for introduce lo que buscás. El segundo for indica duración.",
    "Looking for introduces the target. The other for introduces duration.",
    "I’ve been looking for my keys for an hour.",
    {
      tokens: options(
        "for",
        "the lens",
        "been",
        "We",
        "two hours",
        "looking",
        "for",
        "have",
      ),
      sequences: [["x3", "x7", "x2", "x5", "x0", "x1", "x6", "x4"]],
    },
  ),
  activity(
    "find_error",
    2,
    1,
    "Which part needs to change?",
    "Identificá el sujeto antes de elegir el auxiliar.",
    "Identify the subject before choosing the auxiliary.",
    "The editor es singular y requiere has.",
    "The editor is singular and takes has.",
    "The director has been waiting.",
    {
      segments: options("The editor", "have", "been working", "since noon."),
      key: "x1",
      correction: "The editor has been working since noon.",
    },
  ),
  activity(
    "matching",
    3,
    0,
    "Match each production note to its main focus.",
    "Distinguí cantidad, duración y punto de inicio.",
    "Separate quantity, duration and starting point.",
    "Three cuenta resultados, for mide tiempo y since marca el inicio.",
    "Three counts results, for measures time and since marks the start.",
    "We’ve been filming since dawn.",
    {
      left: options(
        "I’ve cut three scenes.",
        "I’ve been editing for hours.",
        "I’ve been here since May.",
      ),
      right: options("Starting point", "Number completed", "Duration"),
      pairs: [
        ["x0", "x1"],
        ["x1", "x2"],
        ["x2", "x0"],
      ],
    },
  ),
  activity(
    "transformation",
    3,
    0,
    "Join the two sentences using the present perfect continuous. Start with We, include been, and end with since Monday.",
    "Usá have, been y el verbo en -ing.",
    "Use have, been and the -ing form.",
    "El continuo expresa que el viaje sigue. Travelling y traveling son grafías válidas.",
    "The continuous shows the trip is ongoing. Both travelling and traveling are valid.",
    "They’ve been touring since Friday.",
    {
      sourceSentences: [
        "We started travelling on Monday.",
        "We’re still travelling.",
      ],
      requiredPhrases: ["been", "since Monday"],
      acceptedAnswers: [
        "We have been travelling since Monday.",
        "We’ve been travelling since Monday.",
        "We have been traveling since Monday.",
        "We’ve been traveling since Monday.",
      ],
    },
  ),
  activity(
    "reading",
    4,
    0,
    "Read the production update and answer both questions.",
    "Separá los archivos entregados del trabajo en curso.",
    "Separate delivered files from ongoing work.",
    "La entrega está terminada. La prueba de sonido sigue en curso.",
    "Delivery is complete. Sound testing is still underway.",
    "We’ve finished the trailer but we’re still testing the sound.",
    {
      text: "Friday update — We’ve delivered two episodes. We’ve been testing the sound for episode three since Tuesday. The client will review everything next week.",
      questions: [
        {
          id: "delivered",
          prompt: "How many episodes has the team delivered?",
          options: options("Two", "Three", "None"),
          key: "x0",
          evidence: "We’ve delivered two episodes.",
        },
        {
          id: "start",
          prompt: "When did sound testing start?",
          options: options("Friday", "Next week", "Tuesday"),
          key: "x2",
          evidence:
            "We’ve been testing the sound for episode three since Tuesday.",
        },
      ],
    },
  ),
];
const batchSchema = arrayOf(activitySchema, 1, 30);
function activityDownloads() {
  return (
    "<details><summary>" +
    t("Importar práctica variada", "Import mixed practice") +
    "</summary><p>" +
    t(
      "Pegá abajo un array JSON de 1 a 30 actividades B2. Usá identificadores y consignas nuevos. Los ejemplos ya están en el curso.",
      "Paste a JSON array of 1–30 B2 activities below. Use new IDs and prompts. The examples are already in the course.",
    ) +
    "</p><div class=row>" +
    btn(
      t("Descargar esquema", "Download schema"),
      "download(JSON.stringify(batchSchema,null,2),'activities-schema')",
    ) +
    btn(
      t("Ver ejemplos", "Get examples"),
      "download(JSON.stringify(samples,null,2),'examples')",
    ) +
    btn(
      t("Lecciones y competencias", "Lessons and skills"),
      "download(JSON.stringify(activitySkills,null,2),'skills')",
    ) +
    "</div></details>"
  );
}
