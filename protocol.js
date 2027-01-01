// Version 1.0 adds a request-bound envelope around the existing activity union.
const actions = [
  "ADVANCE",
  "PRACTICE",
  "REINFORCE",
  "RETEACH",
  "REVIEW",
  "MIX",
  "ASSESS",
];
const allowedSkills = Object.values(activitySkills).flat();
const packageSchema = shape({
  protocolVersion: { const: "1.0" },
  requestId: idField,
  packageId: idField,
  decisions: arrayOf(
    shape({
      action: { enum: actions },
      target: { enum: allowedSkills },
      reason: str,
    }),
    1,
    12,
  ),
  lessons: arrayOf(
    shape({ id: { enum: Object.keys(activitySkills) }, theory: bilingual }),
    0,
    4,
  ),
  activities: arrayOf(activityContract(["example"]), 0, 30),
  reviews: arrayOf(
    shape({
      eventId: idField,
      verdict: { enum: ["accept", "reject", "ambiguous"] },
      explanation: bilingual,
      variants: arrayOf(str, 0, 12),
    }),
    0,
    50,
  ),
});
const storedPackageSchema = {
  ...packageSchema,
  properties: {
    ...packageSchema.properties,
    activities: arrayOf(
      activityContract(["example", ...oldTransformationFields]),
      0,
      30,
    ),
  },
};
function issue(path, es, en) {
  const error = new Error(path + " · " + t(es, en));
  error.path = path;
  throw error;
}
function inspectValue(x, s, path = "$") {
  if (s.const !== undefined) {
    if (x !== s.const)
      issue(path, "Se requiere " + s.const, "Expected " + s.const);
  } else if (s.enum) {
    if (!s.enum.includes(x))
      issue(
        path,
        "Valor fuera de la lista permitida",
        "Value outside the allowed list",
      );
  } else if (s.oneOf) {
    const choice = s.oneOf.find(
      (y) => y.properties?.type?.const === x?.type && y.properties,
    );
    if (choice) return inspectValue(x, choice, path);
    if (!fits(x, s))
      issue(
        path,
        "Tipo o variantes inválidas",
        "Invalid type or answer variants",
      );
  } else if (s.type === "object") {
    if (!x || typeof x !== "object" || Array.isArray(x))
      issue(path, "Se esperaba un objeto", "Expected an object");
    for (const k of s.required)
      if (!Object.hasOwn(x, k))
        issue(path + "." + k, "Falta el campo", "Missing field");
    for (const [k, value] of Object.entries(x)) {
      if (!Object.hasOwn(s.properties, k))
        issue(path + "." + k, "Campo no permitido", "Unexpected field");
      inspectValue(value, s.properties[k], path + "." + k);
    }
  } else if (s.type === "array") {
    if (!Array.isArray(x) || x.length < s.minItems || x.length > s.maxItems)
      issue(
        path,
        "Cantidad esperada de " + s.minItems + " a " + s.maxItems,
        "Expected " + s.minItems + " to " + s.maxItems + " entries",
      );
    x.forEach((v, i) => inspectValue(v, s.items, path + "[" + i + "]"));
  } else if (!fits(x, s))
    issue(
      path,
      "Revisá tipo, longitud o formato",
      "Check type, length or format",
    );
}
function plainText(x, path = "$", depth = 0) {
  if (depth > 12) issue(path, "Demasiados niveles", "Too deeply nested");
  if (typeof x === "string" && /<\s*[!/a-z][^>]*>/i.test(x))
    issue(path, "Usá texto sin HTML", "Use plain text without HTML");
  if (x && typeof x === "object")
    for (const [k, v] of Object.entries(x))
      plainText(
        v,
        path + (Array.isArray(x) ? "[" + k + "]" : "." + k),
        depth + 1,
      );
}
function canonical(x) {
  if (Array.isArray(x)) return x.map(canonical);
  if (x && typeof x === "object")
    return Object.fromEntries(
      Object.keys(x)
        .sort()
        .map((k) => [k, canonical(x[k])]),
    );
  return x;
}
const sameJSON = (a, b) =>
  JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
const promptKey = (x) => normalizeAnswer(x.normalize("NFKC"));
function uniqueField(rows, key, path, used = new Set()) {
  rows.forEach((row, i) => {
    const id = row[key];
    if (used.has(id))
      issue(
        path + "[" + i + "]." + key,
        "Identificador repetido",
        "Duplicate ID",
      );
    used.add(id);
  });
}
function checkChoice(q, path) {
  uniqueField(q.options, "id", path + ".options");
  if (!q.options.some((o) => o.id === q.key))
    issue(
      path + ".key",
      "La opción indicada no existe",
      "Key does not match any option",
    );
}
function checkActivities(state, rows, path) {
  const existing = exercises(state);
  uniqueField(
    rows,
    "id",
    path,
    new Set([...existing.map((a) => a.id), ...state.keys]),
  );
  const seen = new Set(
    [...existing.map(activityPrompt), ...items(state).map((x) => x[1])].map(
      promptKey,
    ),
  );
  rows.forEach((a, i) => {
    const at = path + "[" + i + "]";
    if (!Object.hasOwn(activitySkills, a.lessonId))
      issue(at + ".lessonId", "Lección no habilitada", "Lesson not allowed");
    if (!activitySkills[a.lessonId].includes(a.skillId))
      issue(
        at + ".skillId",
        "Competencia ajena a la lección",
        "Skill does not belong to lesson",
      );
    const key = promptKey(activityPrompt(a));
    if (seen.has(key))
      issue(at + ".prompt", "Consigna repetida", "Duplicate prompt");
    seen.add(key);
    if (a.options) checkChoice(a, at);
    if (a.segments && !a.segments.some((o) => o.id === a.key))
      issue(at + ".key", "Segmento inexistente", "Unknown segment");
    if (a.questions)
      a.questions.forEach((q, j) => {
        const qp = at + ".questions[" + j + "]";
        checkChoice(q, qp);
        if (!a.text.includes(q.evidence))
          issue(
            qp + ".evidence",
            "La cita no aparece en la lectura",
            "Quote missing from passage",
          );
      });
    if (a.type === "transformation") {
      const problem = transformationProblem(a);
      if (problem === "sourceSentences")
        issue(
          at + ".sourceSentences",
          "Incluí las oraciones de partida por separado. Si pedís unir dos, escribí las dos.",
          "List the source sentences separately. If the task asks to join two, include both.",
        );
      if (problem === "requiredPhrases")
        issue(
          at + ".requiredPhrases",
          "Cada frase obligatoria debe aparecer en la consigna o en el texto de partida y en todas las variantes.",
          "Each required phrase must be shown in the instructions or source text and appear in every answer variant.",
        );
    }
    if (!validActivity(a))
      issue(
        at,
        "Revisá IDs, claves, pares o combinaciones de respuestas",
        "Check IDs, keys, pairs or answer combinations",
      );
  });
}
function parseImport(raw, state) {
  if (new TextEncoder().encode(raw).length > 256000)
    issue("$", "Máximo 256 000 bytes", "Limit of 256,000 bytes");
  let body;
  try {
    body = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));
  } catch {
    issue(
      "$",
      "JSON incompleto o inválido. Revisá comillas y cierres.",
      "Incomplete or invalid JSON. Check quotes and delimiters.",
    );
  }
  plainText(body);
  if (Array.isArray(body)) {
    if (!body.length || body.length > 30)
      issue(
        "$",
        "Se admiten de 1 a 30 actividades",
        "Expected 1 to 30 activities",
      );
    if (Array.isArray(body[0])) {
      const seen = new Set(
        [
          ...items(state).map((x) => x[1]),
          ...exercises(state).map(activityPrompt),
        ].map(promptKey),
      );
      body.forEach((a, i) => {
        if (
          !validItem(a) ||
          a[1].split("___").length !== 2 ||
          a.flat().some((s) => s.length > 800) ||
          a[2].length > 16
        )
          issue(
            "$[" + i + "]",
            "Actividad clásica inválida",
            "Invalid legacy activity",
          );
        if (seen.has(promptKey(a[1])))
          issue("$[" + i + "][1]", "Pregunta repetida", "Duplicate question");
        seen.add(promptKey(a[1]));
      });
      return {
        legacy: body,
        activities: [],
        reviews: [],
        lessons: [],
        decisions: [],
      };
    }
    inspectValue(body, batchSchema);
    checkActivities(state, body, "$");
    return { activities: body, reviews: [], lessons: [], decisions: [] };
  }
  const exchange = state.exchange;
  const previous = exchange?.packages.find(
    (p) => p.packageId === body?.packageId,
  );
  inspectValue(body, previous ? storedPackageSchema : packageSchema);
  const request = exchange?.requests.find((r) => r.id === body.requestId);
  if (!request || request.owner !== exchange.owner)
    issue(
      "$.requestId",
      "Pedido desconocido para este perfil",
      "Unknown request for this profile",
    );
  if (previous) {
    if (sameJSON(previous, body)) return { duplicate: true };
    issue(
      "$.packageId",
      "Conflicto con un paquete ya guardado",
      "Package ID conflicts with existing content",
    );
  }
  if (!body.activities.length && !body.reviews.length)
    issue(
      "$.activities",
      "Faltan actividades o revisiones",
      "Activities or reviews required",
    );
  uniqueField(body.lessons, "id", "$.lessons");
  uniqueField(body.reviews, "eventId", "$.reviews");
  const activities = body.activities.map((a, i) => {
    const lesson = body.lessons.find((l) => l.id === a.lessonId);
    if (!lesson)
      issue(
        "$.activities[" + i + "].lessonId",
        "Falta la teoría de la lección",
        "Missing lesson theory",
      );
    return {
      ...a,
      example:
        a.example ??
        unitsById
          .get(a.lessonId.slice(0, -4))
          ?.lessons.find((l) => l.id === a.lessonId)?.example,
    };
  });
  checkActivities(state, activities, "$.activities");
  body.reviews.forEach((review, i) => {
    if (
      !request.events.includes(review.eventId) ||
      !state.h.some(
        (h) => h.eventId === review.eventId && h.result === "disputed",
      )
    )
      issue(
        "$.reviews[" + i + "].eventId",
        "La disputa no pertenece al pedido o ya se resolvió",
        "Dispute outside request or already resolved",
      );
  });
  return {
    ...body,
    activities,
    source: body,
    stale:
      request !== exchange.requests.at(-1) ||
      request.historyCount !== state.h.length ||
      request.stock !== exercises(state).length + state.keys.length ||
      exchange.packages.some((p) => p.requestId === body.requestId),
  };
}
function checkExchange(state) {
  const x = state.exchange;
  if (x === undefined) return;
  requireValid(
    fits(x.owner, idField) &&
      Array.isArray(x.requests) &&
      Array.isArray(x.packages),
  );
  const known = new Map();
  for (const r of x.requests) {
    requireValid(
      r.owner === x.owner &&
        fits(r.id, idField) &&
        !known.has(r.id) &&
        Array.isArray(r.events) &&
        r.events.every((id) => fits(id, idField)) &&
        Number.isInteger(r.historyCount) &&
        Number.isInteger(r.stock),
    );
    known.set(r.id, r);
  }
  const ids = new Set();
  for (const p of x.packages) {
    inspectValue(p, storedPackageSchema);
    requireValid(
      !ids.has(p.packageId) &&
        known.has(p.requestId) &&
        p.activities.every((a) =>
          state.activities?.some(
            (v) =>
              v.id === a.id &&
              sameJSON({ ...a, example: a.example ?? v.example }, v),
          ),
        ) &&
        p.reviews.every((r) =>
          known.get(p.requestId).events.includes(r.eventId),
        ),
    );
    ids.add(p.packageId);
  }
}
