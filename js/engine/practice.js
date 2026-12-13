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
let quizState = { index: 0, answers: [], questions: [] };
let currentPracticeNodeId = null;
// "topic" = one topic's quiz;  "test" = random chapter test (see tests.js)
let quizSession = { mode: "topic", unitId: null, size: 0 };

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
    if (quizState.index === i && quizState.answers[i] === null) {
      quizState.answers[i] = -1; // -1 = timed out
      renderQuizQuestion();
    }
  }
}

function openQuiz(nodeId) {
  const quiz = QUIZ_DATA[nodeId];
  if (!quiz || !quiz.questions || quiz.questions.length === 0) return;
  currentPracticeNodeId = nodeId;
  quizSession = { mode: "topic", unitId: null, size: 0 };
  quizState = {
    index: 0,
    answers: new Array(quiz.questions.length).fill(null),
    questions: quiz.questions,
  };
  document.getElementById("quizTitle").textContent = quiz.title.toUpperCase();
  document.getElementById("quizOverlay").classList.add("active");
  document.getElementById("quizFooter").style.display = "flex";
  renderQuizQuestion();
}

// Start a quiz from a ready-made list of questions (used by random
// chapter tests). opts: { mode, unitId, size, title, questions }
function openQuizSession(opts) {
  quizSession = { mode: opts.mode, unitId: opts.unitId, size: opts.size };
  currentPracticeNodeId = null;
  quizState = {
    index: 0,
    answers: new Array(opts.questions.length).fill(null),
    questions: opts.questions,
  };
  document.getElementById("quizTitle").textContent = opts.title.toUpperCase();
  document.getElementById("quizOverlay").classList.add("active");
  document.getElementById("quizFooter").style.display = "flex";
  renderQuizQuestion();
}

function closeQuiz() {
  stopQuestionTimer();
  document.getElementById("quizOverlay").classList.remove("active");
}

function renderQuizQuestion() {
  const { index, questions, answers } = quizState;
  const footer = document.getElementById("quizFooter");
  const progressFill = document.getElementById("quizProgressFill");

  if (index >= questions.length) {
    renderQuizResult();
    return;
  }

  footer.style.display = "flex";
  progressFill.style.width = (index / questions.length) * 100 + "%";

  const q = questions[index];
  const selected = answers[index];
  const letters = ["A", "B", "C", "D"];

  let html = `<div class="quiz-qnum">QUESTION ${index + 1} OF ${questions.length}</div>`;
  if (selected === null) {
    html += `<div class="quiz-timer" id="quizTimer" role="timer" aria-label="Time left for this question">
      <span class="quiz-timer-text" id="quizTimerText">⏱ ${fmtClock(quizLimitFor(q))}</span>
      <div class="quiz-timer-bar"><div class="quiz-timer-fill" id="quizTimerFill"></div></div>
    </div>`;
  }

  const questionText = Array.isArray(q.q)
    ? q.q.map((line) => esc(line)).join("<br>")
    : esc(q.q);

  if (q.__src) html += `<div class="quiz-src">📘 ${esc(q.__src)}</div>`;
  html += `<div class="quiz-question">${questionText}</div>`;
  html += `<div class="quiz-options">`;
  q.options.forEach((opt, i) => {
    let cls = "quiz-option";
    if (selected !== null) {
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
  if (selected !== null) {
    html += `<div class="quiz-explain active">💡 ${selected === -1 ? "<b>Time’s up</b> — the correct answer is highlighted. " : ""}${esc(q.explain)}</div>`;
  }

  document.getElementById("quizBody").innerHTML = html;
  if (selected === null) startQuestionTimer();
  else {
    stopQuestionTimer();
    // make sure the explanation that just appeared is fully in view
    const ex = document.querySelector(".quiz-explain.active");
    if (ex) ex.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  document.querySelectorAll(".quiz-option").forEach((opt) => {
    opt.addEventListener("click", () => {
      if (quizState.answers[quizState.index] !== null) return;
      const i = parseInt(opt.getAttribute("data-optindex"), 10);
      quizState.answers[quizState.index] = i;
      renderQuizQuestion();
    });
  });

  document.getElementById("quizPrevBtn").disabled = index === 0;
  document.getElementById("quizNextBtn").textContent =
    index === questions.length - 1 ? "Finish ▶" : "Next ▶";
  document.getElementById("quizNextBtn").disabled = selected === null;

  const score = answers.filter((a, i) => a === questions[i].correct).length;
  document.getElementById("quizScoreLabel").textContent =
    `Score: ${score}/${questions.length}`;
}

function renderQuizResult() {
  stopQuestionTimer();
  const { questions, answers } = quizState;
  const total = questions.length;
  const score = answers.filter((a, i) => a === questions[i].correct).length;
  const timedOut = answers.filter((a) => a === -1).length;
  const wrong = total - score - timedOut; // timed-out questions are shown separately
  const pct = Math.round((score / total) * 100);
  document.getElementById("quizProgressFill").style.width = "100%";
  document.getElementById("quizFooter").style.display = "none";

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
      <div class="quiz-result-ring">${svgRing(pct, ringColor, 150, 13, pct + "%", score + "/" + total)}</div>
      <div class="quiz-result-verdict" style="color:${ringColor}">${verdict}</div>
      <div class="quiz-result-breakdown">
        <div class="qr-stat qr-correct"><span class="qr-num">${score}</span><span class="qr-cap">Correct</span></div>
        <div class="qr-stat qr-wrong"><span class="qr-num">${wrong}</span><span class="qr-cap">Incorrect</span></div>
        ${timedOut ? `<div class="qr-stat"><span class="qr-num">${timedOut}</span><span class="qr-cap">Timed out</span></div>` : ""}
        <div class="qr-stat"><span class="qr-num">${total}</span><span class="qr-cap">Total</span></div>
      </div>
      ${quizSession.mode === "test" ? testBreakdownHtml(questions, answers) : ""}
      <div class="quiz-result-actions">
        <button class="quiz-retry-btn" id="quizReviewBtn">Review answers</button>
        <button class="quiz-retry-btn primary" id="quizRetryBtn">${quizSession.mode === "test" ? "New random test" : "Retry quiz"}</button>
      </div>
    </div>`;

  document.getElementById("quizRetryBtn").addEventListener("click", () => {
    if (quizSession.mode === "test")
      startChapterTest(quizSession.unitId, quizSession.size);
    else openQuiz(currentPracticeNodeId);
  });
  if (quizSession.mode === "test") bindTestBreakdown();
  document.getElementById("quizReviewBtn").addEventListener("click", () => {
    quizState.index = 0;
    document.getElementById("quizFooter").style.display = "flex";
    renderQuizQuestion();
  });

  // Record the result once per attempt (opening "Review answers" and
  // finishing again must not count as another attempt).
  if (quizState.recorded) return;
  quizState.recorded = true;
  if (quizSession.mode === "test") {
    finishChapterTest(quizSession.unitId, questions, answers);
    return;
  }
  const node = findNode(TREE_DATA, currentPracticeNodeId);
  if (node) {
    recordQuizResult(currentPracticeNodeId, score, total);
    logRevisionEvent(node, `quiz: ${score}/${total} (${pct}%)`);
  }
}

document.getElementById("quizPrevBtn").addEventListener("click", () => {
  if (quizState.index > 0) {
    quizState.index--;
    renderQuizQuestion();
  }
});
document.getElementById("quizNextBtn").addEventListener("click", () => {
  quizState.index++;
  renderQuizQuestion();
});
document.getElementById("quizClose").addEventListener("click", closeQuiz);
document.getElementById("quizOverlay").addEventListener("click", (e) => {
  if (e.target.id === "quizOverlay") closeQuiz();
});
