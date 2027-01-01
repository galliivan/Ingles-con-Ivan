let d,
  plan,
  page = 0;
const t = (a, b) => (d.e ? b : a),
  esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  btn = (s, f, c = "") =>
    '<button class="' + c + '" onclick="' + esc(f) + '">' + s + "</button>",
  main = document.querySelector("main");
function resumePlan() {
  if (!plan.ids.length) return show(0);
  if (!plan.started) return show(4);
  if (!d.keys.includes(plan.ids[plan.n])) {
    plan.entry ??= { values: [], hint: false };
    return show(9);
  }
  if (!d.daily || d.i !== d.keys.indexOf(plan.ids[plan.n]))
    choose(d.keys.indexOf(plan.ids[plan.n]), true);
  else show(3);
}
function begin() {
  plan.started = true;
  resumePlan();
}
function compareWords(answer, expected) {
  const words = (s) => s.trim().split(/\s+/),
    a = words(answer),
    b = words(expected),
    eq = (i, j) => normalizeAnswer(a[i]) === normalizeAnswer(b[j]);
  let m = Array.from({ length: a.length + 1 }, () =>
    Array(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      m[i][j] = eq(i, j)
        ? 1 + m[i + 1][j + 1]
        : Math.max(m[i + 1][j], m[i][j + 1]);
  let keep = new Set();
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (eq(i, j)) {
      keep.add(i++);
      j++;
    } else if (m[i + 1][j] >= m[i][j + 1]) i++;
    else j++;
  }
  return (
    a
      .map((w, i) => (keep.has(i) ? esc(w) : "<span>" + esc(w) + "</span>"))
      .join(" ") +
    (keep.size === a.length && a.length < b.length
      ? "<small class=missing>" +
        t("Faltan palabras", "Missing words") +
        " · " +
        (b.length - a.length) +
        "</small>"
      : "")
  );
}
function show(p = page) {
  const changedPage = p !== page;
  page = p;
  if (p === 2) registerRequest();
  save();
  toolsPanel();
  document.documentElement.lang = t("es", "en");
  let q = items()[d.i],
    title = esc(q[0]),
    crumb = "<small>B2　 /　 " + t("UNIDAD", "UNIT") + " 01</small>",
    go = btn(t("Continuar →", "Continue →"), "show(3)", "go");
  document.querySelector("header").innerHTML =
    "<b>Inglés con Iván</b><nav>" +
    [
      t("Inicio", "Home"),
      t("Curso", "Course"),
      t("Intercambio IA", "AI exchange"),
    ]
      .map((x, i) => btn(x, "show(" + i + ")", page == i ? "on" : ""))
      .join("") +
    "</nav>" +
    btn(t("ES / en", "EN / es"), "d.e=!d.e;show()");
  let out = "";

  if ((!p || p === 5) && !plan.ids.length) {
    out =
      "<h2 class=brand>Aprende inglés con Iván</h2><article><h2>" +
      t("Sin actividades disponibles", "No activities available") +
      "</h2><p>" +
      t(
        "Podés explorar el curso o importar material.",
        "Browse the course or import material.",
      ) +
      "</p>" +
      btn(t("Ver curso", "Browse course"), "show(1)", "go") +
      "</article>";
  } else if (!p || p == 5) {
    let done = !!plan.end;
    out =
      '<h2 class="brand">Aprende inglés con Iván</h2><h2>' +
      t("Plan de hoy", "Today’s plan") +
      "</h2>" +
      interestInvitation() +
      '<article class="hero"><img src="guide.png" alt=""><small>' +
      (plan.level || "B2") +
      " · " +
      t("UNIDAD", "UNIT") +
      " 01</small><h1>" +
      (done ? t("Plan completado", "Plan complete") : esc(planTitle())) +
      "</h1><p>" +
      (done
        ? t("Tema de hoy · ", "Today’s topic · ") +
          esc(planTitle()) +
          t(". Podés dejarlo acá.", ". You can stop here.")
        : t("Teoría breve y ", "Short lesson and ") +
          plan.ids.length +
          (plan.ids.length === 1
            ? t(" ejercicio · ", " exercise · ")
            : t(" ejercicios · ", " exercises · ")) +
          (plan.minutes || 30) +
          t(" min estimados", " min estimated")) +
      '</p><progress style="width:85%;accent-color:#174c3e" max="' +
      plan.ids.length +
      '"  value="' +
      plan.n +
      '"></progress><p>' +
      plan.n +
      " / " +
      plan.ids.length +
      " " +
      (plan.ids.length === 1
        ? t("ejercicio", "exercise")
        : t("ejercicios", "exercises")) +
      "</p>" +
      (done
        ? btn(
            t("Práctica opcional", "Optional practice"),
            "openUnit('" + (plan.level || "B2") + ".M01.U01')",
          )
        : btn(
            plan.started
              ? t("Continuar →", "Continue →")
              : t("Empezar →", "Start →"),
            "resumePlan()",
            "go",
          )) +
      "</article>" +
      mixSummary() +
      planPrompt();
  }
  if (p === 0 || p === 5)
    out +=
      plan.level && plan.level !== "B2"
        ? plan.end
          ? ""
          : btn(
              t("Práctica libre · ", "Free practice · ") + plan.level,
              "openUnit('" + plan.level + ".M01.U01')",
              "line",
            )
        : btn(
            t("Práctica variada · B2", "Mixed practice · B2"),
            "show(6)",
            "line",
          );
  if (p === 0 || p === 5) out += recallPanel();
  if (p === 0 || p === 5) out += btn(t("Mi historial", "My history"), "openHistory()", "line");
  if (p === 10) out = historyView();
  if (p === 8) out = recallView();
  if (p === 6) {
    out = practiceMenu();
    window.scrollTo(0, 0);
  }
  if (p === 7 || p === 9) out = practiceView();
  if (p == 4)
    out =
      "<small>" +
      (plan.level || "B2") +
      " · " +
      t("UNIDAD", "UNIT") +
      " 01</small><article><small>" +
      t("TEORÍA", "LESSON") +
      "</small><h2>" +
      esc(planTitle()) +
      "</h2>" +
      mixSummary() +
      planTheory() +
      btn(
        plan.started
          ? t("Continuar práctica →", "Continue practice →")
          : t("Empezar práctica →", "Start practice →"),
        "begin()",
        "go",
      ) +
      "</article>";
  if (p == 3 && d.daily)
    crumb =
      "<small>B2 · " + (plan.n + 1) + " / " + plan.ids.length + "</small>";
  if (p === 1) out = courseView();
  if (p == 3) {
    out =
      "<div class=top>" +
      btn('<span class="retro-volver">←</span> ' + t("Inicio", "Home"), "show(0)") +
      crumb +
      btn(t("ES / en", "EN / es"), "d.e=!d.e;show()") +
      "</div><article><small>" +
      (d.daily && plan.kinds ? purpose(plan.kinds[plan.n]) + " · " : "") +
      title +
      '</small><h2 id="question" lang="en">' +
      esc(q[1]) +
      (d.i === 2 ? " (continuous)" : "") +
      "</h2><label>" +
      t("Completá el espacio", "Fill in the blank") +
      '<input id="ans" aria-describedby="question" maxlength="512" enterkeyhint="done" autocapitalize="none" spellcheck="false" autocomplete="off" value="' +
      esc(d.draft) +
      '" ' +
      (d.result ? "readonly" : "") +
      ' oninput="d.draft=this.value;selection(this)" onkeydown="if(event.key===\'Enter\'&&!event.repeat&&!event.isComposing&&!d.result)check()"></label>';
    if (d.result)
      out +=
        "<aside role=status>" +
        (d.result == "ok"
          ? d.h.find((h) => h.eventId === d.event)?.retry
            ? t("Correcto en el reintento", "Correct on retry")
            : resultLabel(d.hint ? "assisted" : "ok")
          : t(
              "✕ Respuesta incorrecta. Solución",
              "✕ Incorrect answer. Solution",
            )) +
        " · <strong>" +
        esc(nearest(d.draft, q[2])) +
        "</strong><p>" +
        esc(q[(d.explain ?? d.e) ? 4 : 3]) +
        "</p>" +
        coaching(d.event) +
        "</aside><div class=row>" +
        btn(
          !d.daily
            ? t("Volver al curso", "Back to course")
            : plan.n === plan.ids.length - 1
              ? t("Finalizar →", "Finish →")
              : t("Siguiente →", "Next →"),
          "next()",
          "go",
        ) +
        (d.result == "review" && d.event
          ? btn(t("Pedir revisión", "Request review"), "dispute()")
          : "") +
        "</div>";
    else
      out +=
        "<div class=row>" +
        btn(t("Comprobar", "Check"), "check()", "go") +
        btn(t("Pista", "Hint"), "d.hint=true;show()", "retro-pista") +
        btn(t("Omitir", "Skip"), "skipItem()") +
        "</div>" +
        (d.hint
          ? "<aside>" + esc(q[(d.explain ?? d.e) ? 4 : 3]) + "</aside>"
          : "");
    out +=
      '</article><details><summary class="retro-libro">' +
      t("Consultar teoría", "Read the explanation") +
      "</summary>" +
      (d.daily ? planTheory() : theory()) +
      "</details>" +
      btn(t("Volver al inicio", "Back home"), "show(0)");
  }
  if (p === 2) out = exchangePage();
  document.body.className =
    p == 3 ? "study" + (!d.result ? " typing" : "") : "";
  main.innerHTML = out;
  const current = document.querySelector("nav .on");
  if (current) current.setAttribute("aria-current", "page");
  const progress = main.querySelector("progress");
  if (progress) progress.setAttribute("aria-label", t("Plan de hoy", "Today’s plan"));
  if (changedPage && [0, 2, 4, 5, 6].includes(p)) {
    const heading = main.querySelector("h1") || main.querySelector("h2");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
  }
  if (p === 1 || p === 10) {
    main.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  if (p === 9) {
    window.scrollTo(0, 0);
    const field = main.querySelector("form input:not([type=radio])");
    if (field) {
      const selection = plan.entry.selection;
      const a = main.querySelectorAll("form input")[selection?.[0]] || field;
      a.focus({ preventScroll: true });
      if (selection) a.setSelectionRange(selection[1], selection[2]);
    } else main.querySelector("h2").focus({ preventScroll: true });
  }
  if (p === 8) {
    window.scrollTo(0, 0);
    const el = main.querySelector("#recallAnswer") || main.querySelector("h2");
    el.focus({ preventScroll: true });
  }
  main.scrollTop = 0;
  if (p == 3) {
    const a = document.getElementById("ans");
    if (d.result) {
      main.className = d.result == "ok" ? "right" : "wrong";
      if (d.result != "ok")
        a.closest("label").outerHTML =
          "<div>" +
          t("Tu respuesta", "Your answer") +
          "<div class=response>" +
          compareWords(d.draft, nearest(d.draft, q[2])) +
          "</div></div>";
    } else {
      main.className = "";
      a.focus({ preventScroll: true });
      if (d.selection) a.setSelectionRange(...d.selection);
    }
  } else main.className = "";
  if ([3, 7, 8, 9].includes(p)) {
    const result = main.querySelector("aside[role=status]");
    if (result) {
      result.tabIndex = -1;
      result.focus({ preventScroll: true });
      result.scrollIntoView({ block: "nearest" });
    }
  }
  fit();
  recordScreenLocation();
}
let sceneWidth = 0,
  sceneHeight = 0;
function fit() {
  if (sceneWidth !== innerWidth || innerHeight > sceneHeight) {
    sceneWidth = innerWidth;
    sceneHeight = innerHeight;
    document.documentElement.style.setProperty("--scene", sceneHeight + "px");
  }
  let v = window.visualViewport;
  main.style.setProperty("--room", (v?.height || innerHeight) + "px");
  if (page === 3 && !d.result)
    requestAnimationFrame(() => {
      let row = main.querySelector(".row");
      if (!row || page !== 3 || d.result) return;
      let bottom =
        row.getBoundingClientRect().bottom -
        (v?.offsetTop || 0) -
        (v?.height || innerHeight) +
        8;
      if (bottom > 0) main.scrollTop += bottom;
    });
}
window.visualViewport?.addEventListener("resize", fit);
window.visualViewport?.addEventListener("scroll", fit);
window.addEventListener("resize", fit);
let renderedDay = today();
function onReturn() {
  if (d && plan && !document.hidden && renderedDay !== today()) {
    renderedDay = today();
    if (page === 0 || page === 5) show(0);
  }
  if (d && plan && !document.hidden && refreshDay(d, today())) {
    plan = d.plan;
    save();
    if (page === 0 || page === 5) show(0);
  }
}
document.addEventListener("visibilitychange", onReturn);
window.addEventListener("pageshow", onReturn);
window.addEventListener("focus", onReturn);
function theory() {
  const t = (es, en) => ((d.explain ?? d.e) ? en : es);
  return (
    "<p><strong>I have edited three videos.</strong><br>" +
    t("El foco está en el resultado.", "The focus is on the result.") +
    "</p><p><strong>I have been editing all day.</strong><br>" +
    t("El foco está en la actividad.", "The focus is on the activity.") +
    "</p>"
  );
}
function list() {
  return items()
    .map((x, i) =>
      btn(
        (d.i == i
          ? "●　"
          : d.h.some((h) => h.question == x[1] && h.result == "ok")
            ? "✓　"
            : "○　") + esc(x[1]),
        "choose(" + i + ")",
        "line",
      ),
    )
    .join("");
}
function selection(a) {
  const range = [a.selectionStart, a.selectionEnd];
  d.selection = range;
  save();
}
document.addEventListener("selectionchange", () => {
  const a = document.activeElement;
  if (
    page === 9 &&
    plan.entry &&
    !plan.entry.event &&
    a?.matches("main form input[type=text],main form input:not([type])")
  ) {
    const position = [...main.querySelectorAll("form input")].indexOf(a);
    const range = [position, a.selectionStart, a.selectionEnd];
    if (range.some((n, i) => plan.entry.selection?.[i] !== n)) {
      plan.entry.selection = range;
      save();
    }
  }
  if (
    a?.id === "ans" &&
    !d.result &&
    (a.selectionStart !== d.selection?.[0] ||
      a.selectionEnd !== d.selection?.[1])
  )
    selection(a);
});
function slot(i, daily) {
  return (daily ? "day" : "") + i;
}
function choose(i, daily = false, stash = true) {
  if (stash && (d.draft || d.hint || d.result))
    d.cache[slot(d.i, d.daily)] = [
      d.draft,
      d.hint,
      d.result,
      d.event,
      d.selection,
    ];
  d.daily = daily;
  d.i = i;
  const key = slot(i, daily);
  [d.draft, d.hint, d.result, d.event, d.selection] = d.cache[key] || [
    "",
    false,
    null,
    null,
    null,
  ];
  delete d.cache[key];
  show(3);
}
function next() {
  if (!d.result) return;
  d.draft = "";
  d.hint = false;
  d.result = null;
  d.event = null;
  d.selection = null;
  delete d.cache[slot(d.i, d.daily)];
  if (!d.daily) return show(1);
  d.daily = false;
  advanceDaily();
}
function skipItem() {
  if (!d.result) {
    record("skipped");
    next();
  }
}
function dispute() {
  const event = d.h.find((h) => h.eventId === d.event);
  if (event?.result === "review" && d.result === "review") {
    event.result = "disputed";
    next();
  }
}
function record(result) {
  d.event = crypto.randomUUID();
  const q = items()[d.i];
  logAttempt({
    ...dailyReference.get(q[1]),
    type: "fill_blank",
    source: d.daily ? "daily" : "free",
    variants: q[2],
    eventId: d.event,
    activityId: d.keys[d.i],
    planId: d.daily ? plan.id : null,
    at: new Date().toISOString(),
    date: today(),
    question: items()[d.i][1],
    answer: d.draft,
    expected: nearest(d.draft, items()[d.i][2]),
    result,
    hint: !!d.hint,
  });
  d.result = result;
}
function check() {
  if (d.result) return;
  if (!d.draft.trim()) return ans.focus();
  record(
    items()[d.i][2].some((x) => normalizeAnswer(x) === normalizeAnswer(d.draft))
      ? "ok"
      : "review",
  );
  show();
}
async function copyPrompt(b, id = "promptText") {
  const field = document.getElementById(id);
  try {
    await navigator.clipboard.writeText(field.value);
    b.textContent = t("Copiado", "Copied");
  } catch {
    field.select();
    b.textContent = t("Copiá la selección", "Copy selection");
  }
}
main.addEventListener(
  "click",
  (e) => {
    if (e.detail > 1 && e.target.closest(".row button"))
      e.stopImmediatePropagation();
  },
  true,
);
function openNamedDialog(dialog) {
  const title = dialog.querySelector("h2");
  title.id = "dialog-title";
  dialog.setAttribute("aria-labelledby", title.id);
  dialog.showModal();
}
// A held key can move from a submitted field onto the next action.
document.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.repeat && !event.isComposing &&
      event.target.matches("button, summary, input")) {
    event.preventDefault();
    event.stopPropagation();
  }
}, true);
boot();
