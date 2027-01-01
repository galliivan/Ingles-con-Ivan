// Vocabulary for locally authored activities. Keep topic and card IDs stable in backups.
const interestTopics = {
  everyday: {
    name: ["Vida cotidiana", "Everyday life"],
    settings: ["neighbourhood meeting", "household chores"],
    scene: "at a neighbourhood meeting",
    role: "your new neighbour",
    habit: ["walk", "walks", "the dog after breakfast"],
    temporary: ["paint", "painting", "the kitchen"],
    need: "a spare key",
    result: ["wash", "washed", "three loads of laundry", "the curtains"],
    duration: "had this spare key",
    process: ["sort", "sorting", "the boxes in the hallway"],
    contrast: ["pack", "packed", "packing", "all four boxes", "the last box"],
  },
  work: {
    name: ["Trabajo y oficina", "Work and office"],
    settings: ["staff meeting", "office administration"],
    scene: "at a staff meeting",
    role: "a project coordinator",
    habit: ["review", "reviews", "the team’s schedule before lunch"],
    temporary: ["prepare", "preparing", "the weekly reports"],
    need: "a copy of the agenda",
    result: ["write", "written", "three client proposals", "a meeting agenda"],
    duration: "worked on this proposal",
    process: ["update", "updating", "the inventory"],
    contrast: [
      "send",
      "sent",
      "sending",
      "all five invoices",
      "the final quote",
    ],
  },
  technology: {
    name: ["Tecnología", "Technology"],
    settings: ["software workshop", "software testing"],
    scene: "at a software workshop",
    role: "a software tester",
    habit: ["test", "tests", "new builds on a spare phone"],
    temporary: ["fix", "fixing", "a bug in the calendar"],
    need: "a test account",
    result: ["fix", "fixed", "four bugs", "a login issue"],
    duration: "used this test account",
    process: ["check", "checking", "the network logs"],
    contrast: [
      "review",
      "reviewed",
      "reviewing",
      "all seven code changes",
      "a small patch",
    ],
  },
  travel: {
    name: ["Viajes", "Travel"],
    settings: ["train station", "travel planning"],
    scene: "at a train station",
    role: "a tour guide",
    habit: ["check", "checks", "the train times before leaving"],
    temporary: ["stay", "staying", "in a small guesthouse"],
    need: "a map of the city",
    result: ["visit", "visited", "three museums", "a castle"],
    duration: "been in this city",
    process: ["plan", "planning", "the next leg of the trip"],
    contrast: [
      "book",
      "booked",
      "booking",
      "all four train tickets",
      "a hotel room",
    ],
  },
  cooking: {
    name: ["Cocina", "Cooking"],
    settings: ["cooking class", "baking"],
    scene: "at a cooking class",
    role: "a cook",
    habit: ["weigh", "weighs", "the flour before baking"],
    temporary: ["try", "trying", "a new bread recipe"],
    need: "a larger mixing bowl",
    result: ["bake", "baked", "three loaves", "a cake"],
    duration: "used this recipe",
    process: ["mix", "mixing", "batches of dough"],
    contrast: [
      "chop",
      "chopped",
      "chopping",
      "all the vegetables",
      "some herbs",
    ],
  },
  sport: {
    name: ["Deportes", "Sports"],
    settings: ["sports club", "sports training"],
    scene: "at a sports club",
    role: "a tennis coach",
    habit: ["train", "trains", "at the club before work"],
    temporary: ["work", "working", "on a new serve"],
    need: "a spare racket",
    result: [
      "finish",
      "finished",
      "four training sessions",
      "a practice match",
    ],
    duration: "trained at this club",
    process: ["train", "training", "for a race"],
    contrast: [
      "play",
      "played",
      "playing",
      "all three matches",
      "the first match",
    ],
  },
  arts: {
    name: ["Música y arte", "Music and art"],
    settings: ["music rehearsal", "music studio"],
    scene: "at a band rehearsal",
    role: "a guitar teacher",
    habit: ["play", "plays", "scales before rehearsal"],
    temporary: ["learn", "learning", "a new song for the concert"],
    need: "a guitar tuner",
    result: ["record", "recorded", "three drum tracks", "a short melody"],
    duration: "played in this band",
    process: ["rehearse", "rehearsing", "a new song"],
    contrast: [
      "tune",
      "tuned",
      "tuning",
      "all four guitars",
      "the blue guitar",
    ],
  },
  video: {
    name: ["Cine y edición de video", "Film and video editing"],
    settings: ["film production", "video editing"],
    scene: "at a film shoot",
    role: "a video editor",
    habit: ["review", "reviews", "the footage before lunch"],
    temporary: ["prepare", "preparing", "subtitles for a short film"],
    need: "a backup copy",
    result: ["edit", "edited", "three interviews", "a trailer"],
    duration: "worked on this rough cut",
    process: ["check", "checking", "the sound mix"],
    contrast: [
      "export",
      "exported",
      "exporting",
      "all six clips",
      "a rough cut",
    ],
  },
};

function cardsForInterest(topic, theme) {
  const [habit, habitual, habitDetail] = theme.habit;
  const [temporary, temporaryIng, temporaryDetail] = theme.temporary;
  const [result, participle, resultDetail, resultExample] = theme.result;
  const [process, processIng, processDetail] = theme.process;
  const [contrast, contrastDone, contrastIng, contrastDetail, contrastExample] =
    theme.contrast;
  const [setting, practiceSetting] = theme.settings;
  return [
    {
      skillId: "vocabulary.greetings",
      context: setting,
      prompt: `Good ___, everyone! (9 a.m., ${theme.scene})`,
      answers: ["morning"],
      foil: "evening",
      example: `Good afternoon, everyone! (2 p.m., ${theme.scene})`,
    },
    {
      skillId: "grammar.be.present",
      context: practiceSetting,
      prompt: `Hello! I ___ ${theme.role}. (be)`,
      answers: ["am", "'m"],
      foil: "is",
      example: `She’s ${theme.role}.`,
    },
    {
      skillId: "grammar.present.habit",
      context: setting,
      prompt: `Maya usually ___ ${habitDetail}. (${habit})`,
      answers: [habitual],
      foil: habit,
      example: `We usually ${habit} ${habitDetail}.`,
    },
    {
      skillId: "grammar.present.temporary",
      context: practiceSetting,
      prompt: `We ___ ${temporaryDetail} this week. (${temporary}, continuous)`,
      answers: ["are " + temporaryIng, "'re " + temporaryIng],
      foil: "is " + temporaryIng,
      example: `I’m ${temporaryIng} ${temporaryDetail} today.`,
    },
    {
      skillId: "grammar.present.state",
      context: setting,
      prompt: `I ___ ${theme.need} right now. (need)`,
      answers: ["need"],
      foil: "am needing",
      example: `Maya needs ${theme.need}.`,
    },
    {
      skillId: "grammar.perfect.result",
      context: practiceSetting,
      prompt: `I ___ ${resultDetail} so far today. (${result})`,
      answers: ["have " + participle, "'ve " + participle],
      foil: "has " + participle,
      example: `We’ve ${participle} ${resultExample} so far today.`,
    },
    {
      skillId: "grammar.duration.for_since",
      context: setting,
      prompt: `We’ve ${theme.duration} ___ last Monday.`,
      answers: ["since"],
      foil: "for",
      example: `We’ve ${theme.duration} for two weeks.`,
    },
    {
      skillId: "grammar.perfect.process",
      context: practiceSetting,
      prompt: `She ___ ${processDetail} all morning and hasn’t stopped yet. (${process}, continuous)`,
      answers: ["has been " + processIng, "'s been " + processIng],
      foil: "have been " + processIng,
      example: `I’ve been ${processIng} ${processDetail} since breakfast.`,
    },
    {
      skillId: "grammar.perfect.contrast",
      context: practiceSetting,
      prompt: `We ___ ${contrastDetail} so far today. (${contrast}, completed quantity)`,
      answers: ["have " + contrastDone, "'ve " + contrastDone],
      foil: "have been " + contrastIng,
      example: `We’ve ${contrastDone} ${contrastExample}. We’ve been ${contrastIng} all morning.`,
    },
  ].map((card) => ({
    ...card,
    id: "interest." + topic + "." + card.skillId,
    topic,
    difficulty: 3,
  }));
}

const interestCards = Object.entries(interestTopics).flatMap(([topic, theme]) =>
  cardsForInterest(topic, theme),
);

function validateInterests(interests) {
  if (interests === undefined) return;
  requireValid(
    interests &&
      Array.isArray(interests.topics) &&
      new Set(interests.topics).size === interests.topics.length &&
      interests.topics.every(
        (topic) =>
          typeof topic === "string" && Object.hasOwn(interestTopics, topic),
      ) &&
      typeof interests.other === "string" &&
      interests.other.length <= 120 &&
      !/[\r\n]/.test(interests.other),
  );
}
