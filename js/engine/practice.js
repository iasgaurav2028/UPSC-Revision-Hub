// ╔══════════════════════════════════════════════════════════╗
// ║  PRACTICE ENGINE                                            ║
// ║                                                              ║
// ║  Each topic has ONE unified 20-question set in QUIZ_DATA.    ║
// ║  Individual questions can be phrased as UPSC-style           ║
// ║  statement-based, pair-matching, assertion-reason, etc. —    ║
// ║  but they're all rendered the same way (pick one of 4        ║
// ║  options), all mixed together in a single list, in a         ║
// ║  single session. There are no separate                       ║
// ║  flashcard/true-false/fill-blank/match modes.                ║
// ╚══════════════════════════════════════════════════════════╝
// ── Exam flow ───────────────────────────────────────────────────────
// A quiz runs in three phases (quizState.phase):
//   "taking" — like a real online MCQ exam: one question at a time, a timer,
//              NO Prev button, NO right/wrong feedback and NO explanations.
//              You may change your pick until you press Next/Submit.
//   "done"   — the result screen shown after you submit.
//   "review" — only reachable from the result screen ("Review answers"):
//              every question with your answer, the correct answer and the
//              explanation, with Prev/Next.
// answers[i]:  null = not reached yet · 0-3 = chosen option
//              -1 = time ran out with nothing chosen · -2 = skipped
let quizState = { index: 0, answers: [], questions: [], phase: "taking" };
let currentPracticeNodeId = null;
// "topic" = one topic's quiz;  "test" = random chapter test (see tests.js)
let quizSession = { mode: "topic", unitId: null, size: 0 };

// ── Reading notes WITHOUT losing your results ───────────────────────
// "Open notes" on the result / review screen used to close the whole quiz
// window, so the results were gone and you couldn't open the next weak
// topic. Now the window is only PARKED: the results stay in memory, the
// notes open, and a "↩ Back to results" pill stays on screen until you tap
// it (or dismiss it, or start another quiz).
let quizParked = null; // { phase: "done" | "review", index }

function parkQuizForNotes() {
  if (quizState.phase !== "done" && quizState.phase !== "review") return false;
  quizParked = { phase: quizState.phase, index: quizState.index };
  stopQuestionTimer();
  document.getElementById("quizOverlay").classList.remove("active");
  showQuizReturnPill();
  return true;
}
function resumeParkedQuiz() {
  if (!quizParked) return;
  const p = quizParked;
  quizParked = null;
  hideQuizReturnPill();
  document.getElementById("quizOverlay").classList.add("active");
  if (p.phase === "review") {
    quizState.phase = "review";
    quizState.index = p.index;
    renderQuizQuestion();
  } else {
    renderQuizResult(); // already recorded — does not count as a new attempt
  }
}
function clearParkedQuiz() {
  if (!quizParked) return;
  quizParked = null;
  quizState.phase = "closed";
  hideQuizReturnPill();
}
function showQuizReturnPill() {
  let el = document.getElementById("quizReturnPill");
  if (!el) {
    el = document.createElement("div");
    el.id = "quizReturnPill";
    el.className = "quiz-return";
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", "Your test");
    el.innerHTML = `<button type="button" class="quiz-return-main" id="quizReturnBtn"></button>
      <button type="button" class="quiz-return-x" id="quizReturnX" aria-label="Dismiss" title="Dismiss">✕</button>`;
    document.body.appendChild(el);
    document
      .getElementById("quizReturnBtn")
      .addEventListener("click", resumeParkedQuiz);
    document
      .getElementById("quizReturnX")
      .addEventListener("click", clearParkedQuiz);
  }
  document.getElementById("quizReturnBtn").textContent =
    quizParked && quizParked.phase === "review"
      ? "↩ Back to review"
      : "↩ Back to results";
  el.classList.add("show");
}
function hideQuizReturnPill() {
  const el = document.getElementById("quizReturnPill");
  if (el) el.classList.remove("show");
}

// ── Per-question countdown (like an online MCQ exam) ──────────────
// Every question gets QUIZ_SECONDS_PER_QUESTION seconds (a single
// question can override it with a `seconds: N` field). When time runs
// out the question is locked as "timed out" (counts as not correct),
// the right answer + explanation are shown, and Next is enabled.
const QUIZ_SECONDS_PER_QUESTION = 60;
let quizTimer = null; // { id, deadline, total, index }

function fmtClock(s) {
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
function quizLimitFor(q) {
  return (q && q.seconds) || QUIZ_SECONDS_PER_QUESTION;
}
function stopQuestionTimer() {
  if (quizTimer) {
    clearInterval(quizTimer.id);
    quizTimer = null;
  }
}
// The clock waits while a "leave this test?" dialog is open, so an
// accidental tap never costs you time.
function pauseQuestionTimer() {
  if (quizTimer && !quizTimer.paused) {
    quizTimer.remaining = Math.max(0, quizTimer.deadline - Date.now());
    quizTimer.paused = true;
    clearInterval(quizTimer.id);
  }
}
function resumeQuestionTimer() {
  if (quizTimer && quizTimer.paused) {
    quizTimer.deadline = Date.now() + quizTimer.remaining;
    quizTimer.paused = false;
    quizTimer.id = setInterval(tickQuestionTimer, 250);
  }
}
function startQuestionTimer() {
  stopQuestionTimer();
  const q = quizState.questions[quizState.index];
  if (!q) return;
  const total = quizLimitFor(q);
  quizTimer = {
    total,
    index: quizState.index,
    deadline: Date.now() + total * 1000,
    id: setInterval(tickQuestionTimer, 250),
  };
  tickQuestionTimer();
}
function tickQuestionTimer() {
  if (!quizTimer) return;
  const left = Math.max(0, quizTimer.deadline - Date.now());
  const secs = Math.ceil(left / 1000);
  const box = document.getElementById("quizTimer");
  const txt = document.getElementById("quizTimerText");
  const fill = document.getElementById("quizTimerFill");
  if (txt) txt.textContent = "⏱ " + fmtClock(secs);
  if (fill) fill.style.width = (left / (quizTimer.total * 1000)) * 100 + "%";
  if (box) {
    box.classList.toggle("warn", secs <= 20 && secs > 10);
    box.classList.toggle("danger", secs <= 10);
  }
  if (left <= 0) {
    const i = quizTimer.index;
    stopQuestionTimer();
    if (quizState.phase === "taking" && quizState.index === i) {
      // keep the option that was picked (if any); otherwise mark timed out
      const had = quizState.answers[i] !== null;
      if (!had) quizState.answers[i] = -1;
      quizState.notice = had
        ? `⏱ Time’s up on question ${i + 1} — your selected answer was recorded.`
        : `⏱ Time’s up on question ${i + 1} — marked unanswered.`;
      quizState.index++;
      renderQuizQuestion(); // moves on (or submits after the last question)
    }
  }
}

function openQuiz(nodeId) {
  clearParkedQuiz();
  const quiz = QUIZ_DATA[nodeId];
  if (!quiz || !quiz.questions || quiz.questions.length === 0) return;
  currentPracticeNodeId = nodeId;
  quizSession = { mode: "topic", unitId: null, size: 0 };
  quizState = {
    index: 0,
    answers: new Array(quiz.questions.length).fill(null),
    questions: quiz.questions,
    phase: "taking",
  };
  document.getElementById("quizTitle").textContent = quiz.title.toUpperCase();
  document.getElementById("quizOverlay").classList.add("active");
  document.getElementById("quizFooter").style.display = "flex";
  renderQuizQuestion();
}

// Start a quiz from a ready-made list of questions (used by random
// chapter tests). opts: { mode, unitId, size, title, questions }
function openQuizSession(opts) {
  clearParkedQuiz();
  quizSession = { mode: opts.mode, unitId: opts.unitId, size: opts.size };
  currentPracticeNodeId = null;
  quizState = {
    index: 0,
    answers: new Array(opts.questions.length).fill(null),
    questions: opts.questions,
    phase: "taking",
  };
  document.getElementById("quizTitle").textContent = opts.title.toUpperCase();
  document.getElementById("quizOverlay").classList.add("active");
  document.getElementById("quizFooter").style.display = "flex";
  renderQuizQuestion();
}

function closeQuiz() {
  clearParkedQuiz();
  stopQuestionTimer();
  quizState.phase = "closed";
  document.getElementById("quizOverlay").classList.remove("active");
}

// What each kind of "close" asks. Closing a test in progress throws the
// attempt away; closing the result / review screens loses the chance to
// look at the answers and explanations again — so all of them ask first.
const QUIZ_LEAVE_PROMPTS = {
  taking: {
    icon: "⚠",
    tone: "danger",
    title: "Leave this test?",
    message:
      "Your answers so far will be lost and this attempt won’t be saved.",
    note: "⏱ Your timer is paused until you choose.",
    cancelText: "Keep going",
    confirmText: "Leave test",
  },
  done: {
    icon: "📋",
    tone: "warn",
    title: "Close your results?",
    message:
      "Your score is saved. But once you close this, you can’t look through your answers and explanations again unless you take it again.",
    cancelText: "Stay here",
    confirmText: "Close",
  },
  review: {
    icon: "📖",
    tone: "warn",
    title: "Stop reviewing?",
    message:
      "Your score is saved. But once you close this, you can’t look through your answers and explanations again unless you take it again.",
    cancelText: "Keep reviewing",
    confirmText: "Close review",
  },
};
let quizCloseAsking = false;

// source: "outside" (tap on the dark area), "escape", or "button" (the ×).
// The × on the result / review screens is a deliberate act and closes at
// once; an accidental tap outside or Esc there asks first. While a test is
// being taken EVERY way of closing asks.
function requestCloseQuiz(source) {
  if (quizCloseAsking || isAppDialogOpen()) return;
  if (!document.getElementById("quizOverlay").classList.contains("active"))
    return;
  const phase = quizState.phase;
  const live =
    phase === "taking" &&
    quizState.questions.length > 0 &&
    quizState.index < quizState.questions.length;
  let cfg = null;
  if (live) cfg = QUIZ_LEAVE_PROMPTS.taking;
  else if (phase === "review" && source !== "button")
    cfg = QUIZ_LEAVE_PROMPTS.review;
  else if (phase === "done" && source !== "button")
    cfg = QUIZ_LEAVE_PROMPTS.done;
  if (!cfg) {
    closeQuiz();
    return;
  }
  quizCloseAsking = true;
  pauseQuestionTimer();
  appConfirm(cfg).then((leave) => {
    quizCloseAsking = false;
    if (leave) closeQuiz();
    else resumeQuestionTimer();
  });
}

// footer text + Next/Submit label for the question on screen
function refreshQuizFooter() {
  const { index, questions, answers, phase } = quizState;
  const last = index === questions.length - 1;
  const next = document.getElementById("quizNextBtn");
  const prev = document.getElementById("quizPrevBtn");
  const label = document.getElementById("quizScoreLabel");
  next.disabled = false;
  if (phase === "review") {
    prev.style.visibility = "visible";
    prev.disabled = index === 0;
    next.textContent = last ? "Back to results ▶" : "Next ▶";
    const score = answers.filter((a, i) => a === questions[i].correct).length;
    label.textContent = `Review · ${score}/${questions.length} correct`;
    return;
  }
  // taking: no way back
  prev.style.visibility = "hidden";
  const chosen = answers[index] !== null && answers[index] >= 0;
  next.textContent = last ? "Submit ✓" : chosen ? "Next ▶" : "Skip ▶";
  const answered = answers.filter((a) => a !== null && a >= 0).length;
  label.textContent = `Answered: ${answered}/${questions.length}`;
}

function renderQuizQuestion() {
  const { index, questions, answers } = quizState;
  const footer = document.getElementById("quizFooter");
  const progressFill = document.getElementById("quizProgressFill");

  if (index >= questions.length) {
    renderQuizResult();
    return;
  }

  const review = quizState.phase === "review";
  footer.style.display = "flex";
  progressFill.style.width = (index / questions.length) * 100 + "%";

  const q = questions[index];
  const selected = answers[index]; // see answer codes at the top of this file
  const letters = ["A", "B", "C", "D"];

  let html = `<div class="quiz-qnum">QUESTION ${index + 1} OF ${questions.length}</div>`;
  if (!review) {
    if (quizState.notice) {
      html += `<div class="quiz-notice">${esc(quizState.notice)}</div>`;
      quizState.notice = null;
    }
    html += `<div class="quiz-timer" id="quizTimer" role="timer" aria-label="Time left for this question">
      <span class="quiz-timer-text" id="quizTimerText">⏱ ${fmtClock(quizLimitFor(q))}</span>
      <div class="quiz-timer-bar"><div class="quiz-timer-fill" id="quizTimerFill"></div></div>
    </div>`;
  } else {
    const status =
      selected === q.correct
        ? `<span class="rv-ok">✓ Correct</span>`
        : selected === -1
          ? `<span class="rv-bad">⏱ Time ran out</span>`
          : selected === -2 || selected === null
            ? `<span class="rv-bad">Skipped</span>`
            : `<span class="rv-bad">✗ Incorrect — you chose ${letters[selected]}</span>`;
    html += `<div class="quiz-review-tag">${status}</div>`;
  }

  const questionText = Array.isArray(q.q)
    ? q.q.map((line) => esc(line)).join("<br>")
    : esc(q.q);

  // the source topic is a hint, so it is only shown while reviewing
  if (review && q.__src)
    html += `<div class="quiz-src">📘 ${esc(q.__src)}${
      q.__leaf
        ? ` <button type="button" class="quiz-src-open" data-open-topic="${esc(q.__leaf)}">Open notes ↗</button>`
        : ""
    }</div>`;
  html += `<div class="quiz-question">${questionText}</div>`;
  html += `<div class="quiz-options">`;
  q.options.forEach((opt, i) => {
    let cls = "quiz-option";
    if (review) {
      if (i === q.correct) cls += " correct";
      else if (i === selected) cls += " incorrect";
    } else if (i === selected) {
      cls += " selected";
    }
    html += `<div class="${cls}" data-optindex="${i}">
      <span class="quiz-option-letter">${letters[i]}.</span>
      <span>${esc(opt)}</span>
    </div>`;
  });
  html += `</div>`;
  if (review) {
    html += `<div class="quiz-explain active">💡 ${esc(q.explain)}</div>`;
  }

  document.getElementById("quizBody").innerHTML = html;
  document.getElementById("quizBody").scrollTop = 0;

  if (review) {
    stopQuestionTimer();
    bindTestBreakdown(); // wires the "Open notes ↗" button of this question
  } else {
    startQuestionTimer();
    // picking (or changing) an answer just marks it — no feedback, no re-render,
    // so the clock keeps running
    document.querySelectorAll(".quiz-option").forEach((opt) => {
      opt.addEventListener("click", () => {
        if (quizState.phase !== "taking") return;
        const i = parseInt(opt.getAttribute("data-optindex"), 10);
        quizState.answers[quizState.index] = i;
        document.querySelectorAll(".quiz-option").forEach((o) => {
          o.classList.toggle(
            "selected",
            parseInt(o.getAttribute("data-optindex"), 10) === i,
          );
        });
        refreshQuizFooter();
      });
    });
  }
  refreshQuizFooter();
}

function renderQuizResult() {
  stopQuestionTimer();
  quizState.phase = "done";
  const { questions, answers } = quizState;
  const total = questions.length;
  const score = answers.filter((a, i) => a === questions[i].correct).length;
  const timedOut = answers.filter((a) => a === -1).length;
  const skipped = answers.filter((a) => a === -2 || a === null).length;
  const wrong = total - score - timedOut - skipped; // timed-out / skipped shown separately
  const pct = Math.round((score / total) * 100);
  document.getElementById("quizProgressFill").style.width = "100%";
  document.getElementById("quizFooter").style.display = "none";

  // Record the result ONCE per attempt (opening "Review answers" and finishing
  // again must not count as another attempt). Done before drawing so the
  // mistake-bank summary can be shown on this screen.
  if (!quizState.recorded) {
    quizState.recorded = true;
    quizState.mistakeSummary = recordMistakes(
      questions,
      answers,
      quizSession.mode === "topic" ? currentPracticeNodeId : null,
    );
    if (quizSession.mode === "test") {
      finishChapterTest(quizSession.unitId, questions, answers);
    } else {
      const node = findNode(TREE_DATA, currentPracticeNodeId);
      if (node) {
        recordQuizResult(currentPracticeNodeId, score, total);
        logRevisionEvent(node, `quiz: ${score}/${total} (${pct}%)`);
      }
    }
    refreshTqViews(); // tree badges, note button, Quizzes tab, dashboard counts
  }

  const ringColor = pct >= 75 ? "#5fb3a3" : pct >= 40 ? "#C9A84C" : "#e8886b";
  const verdict =
    pct >= 85
      ? "Outstanding! 🏆"
      : pct >= 60
        ? "Well done! 👍"
        : pct >= 40
          ? "Good — keep revising"
          : "Needs revision 📖";

  document.getElementById("quizBody").innerHTML = `
    <div class="quiz-result">
      <div class="quiz-submitted">✓ Test submitted</div>
      <div class="quiz-result-ring">${svgRing(pct, ringColor, 150, 13, pct + "%", score + "/" + total)}</div>
      <div class="quiz-result-verdict" style="color:${ringColor}">${verdict}</div>
      ${mistakeNoteHtml(quizState.mistakeSummary)}
      <div class="quiz-result-breakdown">
        <div class="qr-stat qr-correct"><span class="qr-num">${score}</span><span class="qr-cap">Correct</span></div>
        <div class="qr-stat qr-wrong"><span class="qr-num">${wrong}</span><span class="qr-cap">Incorrect</span></div>
        ${timedOut ? `<div class="qr-stat"><span class="qr-num">${timedOut}</span><span class="qr-cap">Timed out</span></div>` : ""}
        ${skipped ? `<div class="qr-stat"><span class="qr-num">${skipped}</span><span class="qr-cap">Skipped</span></div>` : ""}
        <div class="qr-stat"><span class="qr-num">${total}</span><span class="qr-cap">Total</span></div>
      </div>
      ${quizSession.mode === "test" ? testBreakdownHtml(questions, answers) : ""}
      <div class="quiz-result-actions">
        <button class="quiz-retry-btn" id="quizReviewBtn">Review answers</button>
        <button class="quiz-retry-btn primary" id="quizRetryBtn">${quizSession.mode === "test" ? (quizSession.unitId === MISTAKES_UNIT ? "Retest mistakes" : "New random test") : "Retry quiz"}</button>
      </div>
    </div>`;

  document.getElementById("quizRetryBtn").addEventListener("click", () => {
    if (quizSession.mode === "test")
      startChapterTest(quizSession.unitId, quizSession.size);
    else openQuiz(currentPracticeNodeId);
  });
  if (quizSession.mode === "test") bindTestBreakdown();
  document.getElementById("quizReviewBtn").addEventListener("click", () => {
    quizState.phase = "review"; // review exists only after the test is submitted
    quizState.index = 0;
    document.getElementById("quizFooter").style.display = "flex";
    renderQuizQuestion();
  });
}

document.getElementById("quizPrevBtn").addEventListener("click", () => {
  // going back is only possible while REVIEWING a submitted test
  if (quizState.phase === "review" && quizState.index > 0) {
    quizState.index--;
    renderQuizQuestion();
  }
});
document.getElementById("quizNextBtn").addEventListener("click", () => {
  if (quizState.phase === "taking") {
    stopQuestionTimer();
    if (quizState.answers[quizState.index] === null)
      quizState.answers[quizState.index] = -2; // skipped
  }
  quizState.index++;
  renderQuizQuestion(); // after the last question this shows the result (= submit)
});
document
  .getElementById("quizClose")
  .addEventListener("click", () => requestCloseQuiz("button"));
document.getElementById("quizOverlay").addEventListener("click", (e) => {
  if (e.target.id === "quizOverlay") requestCloseQuiz("outside");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !isAppDialogOpen()) requestCloseQuiz("escape");
});
