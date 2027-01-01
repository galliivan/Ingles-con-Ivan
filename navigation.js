// Browser history stores screen locations. The profile remains the source for answers and progress.
let navigationReady = false;
let restoringLocation = false;

function screenLocation() {
  switch (page) {
    case 1:
      return {
        screen: "course",
        level: courseLevel,
        unit: currentUnit?.id ?? null,
        lesson: lessonIndex,
      };
    case 2:
      return { screen: "exchange" };
    case 3:
      return d.daily
        ? { screen: "daily", planId: plan.id }
        : { screen: "classic", activityId: d.keys[d.i] };
    case 4:
      return { screen: "theory", planId: plan.id };
    case 6:
      return { screen: "practice-list" };
    case 7:
      return { screen: "practice", activityId: exercises()[activeIndex].id };
    case 8:
      return { screen: "recall", cardId: d.recall.id };
    case 9:
      return { screen: "daily", planId: plan.id };
    case 10:
      return {
        screen: "history",
        skill: historySkill ?? null,
        offset: historyOffset ?? 0,
      };
    default:
      return { screen: "home" };
  }
}

function recordScreenLocation() {
  const location = screenLocation();
  const state = window.history.state;
  if (
    navigationReady &&
    JSON.stringify(location) === JSON.stringify(state?.ivanScreen)
  )
    return;
  if (!navigationReady || restoringLocation) {
    window.history.replaceState({ ...state, ivanScreen: location }, "");
    navigationReady = true;
  } else {
    window.history.pushState({ ivanScreen: location }, "");
  }
}

function restoreScreenLocation(location) {
  switch (location.screen) {
    case "course": {
      if (Object.hasOwn(catalog, location.level)) courseLevel = location.level;
      const unit = unitsById.get(location.unit);
      const index =
        Number.isInteger(location.lesson) && unit?.lessons[location.lesson]
          ? location.lesson
          : null;
      return openUnit(unit?.id, index);
    }
    case "exchange":
      return show(2);
    case "classic": {
      const index = d.keys.indexOf(location.activityId);
      if (index < 0) return show(1);
      return d.i === index && !d.daily ? show(3) : choose(index);
    }
    case "theory":
      return show(
        location.planId === plan.id && plan.ids.length && !plan.end ? 4 : 0,
      );
    case "daily":
      if (location.planId === plan.id && plan.started && !plan.end)
        return resumePlan();
      return show(0);
    case "practice-list":
      return show(6);
    case "practice": {
      const index = exercises().findIndex(
        (activity) => activity.id === location.activityId,
      );
      return index < 0 ? show(6) : openPractice(index);
    }
    case "recall":
      return show(d.recall?.id === location.cardId ? 8 : 0);
    case "history":
      return openHistory(location.skill, location.offset);
    default:
      return show(0);
  }
}

function showStartingScreen() {
  const previous = window.history.state?.ivanScreen;
  const navigation = performance.getEntriesByType("navigation")[0];
  if (previous && navigation?.type === "back_forward")
    restoreScreenLocation(previous);
  else show(0);
}

window.addEventListener("popstate", (event) => {
  if (!navigationReady || !event.state?.ivanScreen) return;
  restoringLocation = true;
  try {
    const dialog = document.querySelector("dialog");
    if (dialog.open) dialog.close();
    restoreScreenLocation(event.state.ivanScreen);
  } finally {
    restoringLocation = false;
  }
});
