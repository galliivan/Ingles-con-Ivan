// Only exact, known content is eligible for inference from older backups.
const dailyReference = new Map();
{
  const source = { extra: [] };
  extend(source);
  const contexts = [
    "film production",
    "film production",
    "film production",
    "travel",
    "delivery",
    "film production",
    "work",
    "work",
    "film production",
    "work",
    "writing",
    "film production",
  ];
  items(source).forEach(([title, prompt], i) => {
    const skillId = {
      "Results and processes": "grammar.perfect.result",
      "For & since": "grammar.duration.for_since",
      "Ongoing actions": "grammar.perfect.process",
    }[title];
    dailyReference.set(prompt, {
      skillId,
      context: contexts[i],
      type: "fill_blank",
      difficulty: 3,
    });
  });
}
function evidenceFor(state) {
  const known = new Map(exercises(state).map((a) => [a.id, a]));
  return state.h.map((h) => {
    const a = known.get(h.activityId);
    const base = a
      ? {
          context: a.context,
          skillId: a.skillId,
          type: a.type,
          difficulty: a.difficulty,
        }
      : dailyReference.get(h.question);
    return { ...base, ...h, result: evaluatedActivityResult(h, a) };
  });
}
function logAttempt(event) {
  const prior = d.h.filter((h) => h.activityId === event.activityId);
  const retry = event.retry || prior.some((h) => h.date === event.date);
  const entry = {
    profileId: "local",
    activityVersion: 1,
    attempt: prior.length + 1,
    hint: false,
    ...event,
    retry: !!retry,
  };
  entry.mode = cognitiveMode(entry);
  entry.pattern = classify(entry);
  d.h.push(entry);
  return entry;
}
function memoryFor(state, date = today()) {
  return replay(evidenceFor(state), date, { skills: Object.keys(skills) });
}
function skillLesson(skillId) {
  const id = skills[skillId].lesson;
  return unitsById.get(id.slice(0, -4)).lessons.find((l) => l.id === id);
}
function coaching(eventId) {
  const event = d.h.find((h) => h.eventId === eventId);
  if (event?.result !== "review" || !Object.hasOwn(skills, event.skillId))
    return "";
  const m = memoryFor(d)[event.skillId];
  if (m.support === "hint")
    return (
      "<p class=coach>" +
      t("Otra pista · ", "Another hint · ") +
      esc(explanation(skills[m.skillId].cue)) +
      "</p>"
    );
  if (m.support === "guide")
    return (
      "<p class=coach>" +
      t(
        "En Inicio tenés un repaso con opciones para practicar este punto.",
        "A guided review with choices is available on Home.",
      ) +
      "</p>"
    );
  if (m.support === "defer")
    return (
      "<p class=coach>" +
      t(
        "Probemos otro enfoque mañana. Por hoy podés seguir con el plan.",
        "Try a different approach tomorrow. You can continue with your plan today.",
      ) +
      "</p>"
    );
  return "";
}
