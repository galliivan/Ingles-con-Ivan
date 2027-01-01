// Stable skill IDs also connect the original daily bank and the three pilot units.
const skills = {
  "vocabulary.greetings": {
    lesson: "A1.M01.U01.L01",
    name: ["Saludos", "Greetings"],
    cue: ["¿En qué momento del día están hablando?", "What time of day is it?"],
    cards: [
      ["office", "Good ___, Pat! (9 a.m.)", ["morning"], "evening"],
      ["travel", "Good ___, everyone! (2 p.m.)", ["afternoon"], "morning"],
      ["home", "Good ___, Dad! (8 a.m.)", ["morning"], "afternoon"],
    ],
  },
  "grammar.be.present": {
    lesson: "A1.M01.U01.L02",
    name: ["Presentaciones con be", "Introductions with be"],
    cue: [
      "Buscá el sujeto. I va con am. Una sola persona en tercera persona va con is.",
      "Find the subject. Use am with I and is for one person in the third person.",
    ],
    cards: [
      ["school", "Hi! I ___ your new teacher. (be)", ["am", "'m"], "is"],
      ["family", "This ___ my sister Rose. (be)", ["is", "'s"], "are"],
      ["work", "My name ___ Alex. (be)", ["is", "'s"], "am"],
    ],
  },
  "grammar.present.habit": {
    lesson: "B1.M01.U01.L01",
    name: ["Rutinas en presente", "Present habits"],
    cue: [
      "¿El sujeto se puede reemplazar por he o she?",
      "Can you replace the subject with he or she?",
    ],
    cards: [
      ["travel", "Luca usually ___ to work. (cycle)", ["cycles"], "cycle"],
      ["home", "We always ___ dinner together. (cook)", ["cook"], "cooks"],
      ["sport", "My friend ___ tennis every Sunday. (play)", ["plays"], "play"],
    ],
  },
  "grammar.present.temporary": {
    lesson: "B1.M01.U01.L02",
    name: ["Acciones temporales", "Temporary actions"],
    cue: [
      "Elegí primero la forma de be y después agregá -ing.",
      "Choose the form of be first, then add the -ing form.",
    ],
    cards: [
      [
        "travel",
        "I ___ in a hostel this week. (stay, continuous)",
        ["am staying", "'m staying"],
        "stay",
      ],
      [
        "work",
        "Sam ___ at reception today. (work, continuous)",
        ["is working", "'s working"],
        "works",
      ],
      [
        "home",
        "We ___ the kitchen this week. (paint, continuous)",
        ["are painting", "'re painting"],
        "is painting",
      ],
    ],
  },
  "grammar.present.state": {
    lesson: "B1.M01.U01.L03",
    name: ["Verbos de estado", "Stative verbs"],
    cue: [
      "¿Describe una acción o un estado como saber o necesitar?",
      "Is this an action or a state like knowing or needing?",
    ],
    cards: [
      ["travel", "I ___ a map right now. (need)", ["need"], "am needing"],
      ["school", "Lara ___ the answer. (know)", ["knows"], "is knowing"],
      [
        "work",
        "We ___ the new schedule now. (understand)",
        ["understand"],
        "are understanding",
      ],
    ],
  },
  "grammar.perfect.result": {
    lesson: "B2.M01.U01.L01",
    name: ["Resultados y cantidades", "Results and quantities"],
    cue: [
      "Contá los resultados terminados y buscá el participio.",
      "Count completed results and find the past participle.",
    ],
    cards: [
      [
        "travel",
        "We ___ three museums so far today. (visit)",
        ["have visited", "'ve visited"],
        "have been visiting",
      ],
      [
        "work",
        "Rita ___ all six contracts so far. (sign)",
        ["has signed", "'s signed"],
        "have signed",
      ],
      [
        "home",
        "I ___ all five windows so far today. (clean)",
        ["have cleaned", "'ve cleaned"],
        "have clean",
      ],
    ],
  },
  "grammar.duration.for_since": {
    lesson: "B2.M01.U01.L02",
    name: ["Duración e inicio", "Duration and starting point"],
    cue: [
      "¿Podés marcarlo en un calendario o medirlo con un reloj?",
      "Can you mark the starting point on a calendar or measure the length of time?",
    ],
    cards: [
      [
        "travel",
        "We’ve been at the airport ___ three hours.",
        ["for"],
        "since",
      ],
      ["work", "They’ve shared an office ___ last June.", ["since"], "for"],
      ["music", "I’ve played the piano ___ ten years.", ["for"], "since"],
    ],
  },
  "grammar.perfect.process": {
    lesson: "B2.M01.U01.L02",
    name: ["Actividades en curso", "Ongoing activities"],
    cue: [
      "Después de have o has, ¿qué forma de be necesitás antes del verbo en -ing?",
      "After have or has, which form of be comes before the -ing verb?",
    ],
    cards: [
      [
        "sport",
        "I ___ for this race since April. (train, continuous)",
        ["have been training", "'ve been training"],
        "have training",
      ],
      [
        "music",
        "He ___ the same song all morning. (practise, continuous)",
        [
          "has been practising",
          "'s been practising",
          "has been practicing",
          "'s been practicing",
        ],
        "have been practising",
      ],
      [
        "travel",
        "They ___ for the ferry for two hours. (wait, continuous)",
        ["have been waiting", "'ve been waiting"],
        "have waited",
      ],
    ],
  },
  "grammar.perfect.contrast": {
    lesson: "B2.M01.U01.L03",
    name: ["Resultado o proceso", "Result or process"],
    cue: [
      "Buscá qué importa más, la cantidad o el proceso.",
      "Identify what matters more, the number or the activity.",
    ],
    cards: [
      [
        "books",
        "She ___ four novels so far this year. (read, completed quantity)",
        ["has read", "'s read"],
        "has been reading",
      ],
      [
        "home",
        "We ___ all day and we’re still at it. (pack, continuous)",
        ["have been packing", "'ve been packing"],
        "have packed",
      ],
      [
        "work",
        "I ___ all eight forms so far today. (check, completed quantity)",
        ["have checked", "'ve checked"],
        "have been checking",
      ],
    ],
  },
  "reading.production": {
    lesson: "B2.M01.U01.L04",
    name: ["Leer un parte de trabajo", "Reading a progress report"],
    cue: [
      "Volvé al informe y ubicá la frase que menciona la tarea.",
      "Find the sentence in the report that mentions the task.",
    ],
    cards: [
      [
        "publishing",
        "“We’ve sent two chapters. We’re editing the third.” How many chapters have been sent?",
        ["two", "2"],
        "three",
      ],
      [
        "construction",
        "“We’ve repaired four doors since Tuesday. Two still need work.” When did repairs start?",
        ["Tuesday", "on Tuesday"],
        "Monday",
      ],
      [
        "film production",
        "“We’ve delivered five clips. Three are still in review.” How many are still in review?",
        ["three", "3"],
        "five",
      ],
    ],
  },
};
const pilotSkills = {
  A1: [
    "vocabulary.greetings",
    "grammar.be.present",
    "grammar.be.present",
    "grammar.be.present",
  ],
  B1: [
    "grammar.present.habit",
    "grammar.present.temporary",
    "grammar.present.state",
    "grammar.present.habit",
  ],
  B2: [
    "grammar.perfect.result",
    "grammar.perfect.process",
    "grammar.perfect.contrast",
    "reading.production",
  ],
};
function pilotSkill(lesson, i) {
  const level = lesson.slice(0, 2),
    n = Number(lesson.slice(-2));
  if (level === "B2" && n === 2 && i === 0) return "grammar.duration.for_since";
  if (level === "B1" && n === 4 && i === 1) return "grammar.present.state";
  return pilotSkills[level]?.[n - 1];
}
const reviewCards = Object.entries(skills).flatMap(([skillId, s]) =>
  s.cards.map(([context, prompt, answers, foil], i) => ({
    id: "recall." + skillId + "." + (i + 1),
    skillId,
    context,
    prompt,
    answers,
    foil,
    difficulty: [3, 3, 4][i],
  })),
);
const reviewCardById = new Map(
  [...reviewCards, ...interestCards].map((card) => [card.id, card]),
);

function selectedInterestCards(state) {
  const topics = state.interests?.topics || [];
  return interestCards.filter((card) => topics.includes(card.topic));
}
