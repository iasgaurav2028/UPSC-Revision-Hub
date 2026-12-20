// ╔══════════════════════════════════════════════════════════════════╗
// ║  MISTAKES.JS — the mistake bank + "Fix my mistakes" test           ║
// ║                                                                    ║
// ║  Every question you get WRONG, SKIP or run out of time on — in any ║
// ║  topic quiz or chapter test — is saved to a bank. "Fix my          ║
// ║  mistakes" re-tests exactly those questions, hardest first.        ║
// ║  Answer a banked question correctly twice IN A ROW (in any quiz)   ║
// ║  and it leaves the bank; get it wrong again and its streak resets. ║
// ║                                                                    ║
// ║  Storage: localStorage "upsc-mistakes" (synced / exported like the ║
// ║  rest of your progress):                                           ║
// ║     { "<topicId>#<question hash>": { leaf, h, w, s, ts } }         ║
// ║       w = times missed · s = correct-in-a-row since the last miss  ║
// ║  A question is identified by a hash of its TEXT (not its position) ║
// ║  so editing / re-ordering quiz files never mixes entries up.       ║
// ╚══════════════════════════════════════════════════════════════════╝

const MISTAKE_CLEAR_STREAK = 2;
const MISTAKES_UNIT = "__mistakes__";

let mistakes = {};
try {
  mistakes = JSON.parse(localStorage.getItem("upsc-mistakes") || "{}");
} catch (err) {
  mistakes = {};
}

function saveMistakes() {
  try {
    localStorage.setItem("upsc-mistakes", JSON.stringify(mistakes));
  } catch (err) {}
  scheduleSync();
}

function mistakeCount() {
  return Object.keys(mistakes).length;
}

// 32-bit FNV-1a hash of the question text, in base 36
function questionHash(q) {
  const text = Array.isArray(q.q) ? q.q.join("\n") : String(q.q);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

// Called once per submitted quiz / test.
// Returns { added, again, cleared, left } for the result screen.
function recordMistakes(questions, answers, fallbackLeaf) {
  const out = { added: 0, again: 0, cleared: 0, progress: 0, left: 0 };
  const now = Date.now();
  let changed = false;
  questions.forEach((q, i) => {
    const leaf = q.__leaf || fallbackLeaf;
    if (!leaf) return;
    const h = questionHash(q);
    const key = leaf + "#" + h;
    if (answers[i] === q.correct) {
      const e = mistakes[key];
      if (!e) return;
      e.s = (e.s || 0) + 1;
      if (e.s >= MISTAKE_CLEAR_STREAK) {
        delete mistakes[key];
        out.cleared++;
      } else out.progress++;
      changed = true;
    } else {
      const e = mistakes[key];
      if (e) {
        e.w = (e.w || 1) + 1;
        e.s = 0;
        e.ts = now;
        out.again++;
      } else {
        mistakes[key] = { leaf, h, w: 1, s: 0, ts: now };
        out.added++;
      }
      changed = true;
    }
  });
  if (changed) saveMistakes();
  out.left = mistakeCount();
  return out;
}

// one-line summary on the result screen
function mistakeNoteHtml(sum) {
  if (!sum || (!sum.added && !sum.again && !sum.cleared && !sum.progress))
    return "";
  const bits = [];
  if (sum.added) bits.push(`<b>${sum.added}</b> new saved`);
  if (sum.again) bits.push(`<b>${sum.again}</b> missed again`);
  if (sum.progress)
    bits.push(`<b>${sum.progress}</b> one right answer from cleared`);
  if (sum.cleared) bits.push(`<b>${sum.cleared}</b> cleared ✓`);
  return `<div class="quiz-mistake-note">🛠 Mistake bank: ${bits.join(" · ")} — <b>${sum.left}</b> left</div>`;
}

// ── The "Fix my mistakes" test ───────────────────────────────────
function startMistakesTest(size) {
  clearParkedQuiz();
  stopQuestionTimer();
  size = size || testSize;
  quizState = { index: 0, answers: [], questions: [], phase: "loading" };
  quizSession = { mode: "test", unitId: MISTAKES_UNIT, size };
  document.getElementById("quizTitle").textContent = "MY MISTAKES · RETEST";
  document.getElementById("quizOverlay").classList.add("active");
  document.getElementById("quizFooter").style.display = "none";
  document.getElementById("quizProgressFill").style.width = "0%";

  const entries = Object.entries(mistakes);
  if (!entries.length) {
    document.getElementById("quizBody").innerHTML =
      `<div class="quiz-question" style="text-align:center">Your mistake bank is empty — questions you get wrong in any quiz or test will collect here.</div>`;
    quizState.phase = "closed";
    return;
  }
  document.getElementById("quizBody").innerHTML =
    `<div class="quiz-question" style="text-align:center">Gathering your mistakes…</div>`;

  const chunks = new Set();
  entries.forEach(([, e]) => {
    const n = findNode(TREE_DATA, e.leaf);
    if (n && n.chunk) chunks.add(n.chunk);
  });
  let left = chunks.size;
  const go = () => {
    if (quizState.phase !== "loading") return; // closed while loading
    const pool = [];
    let dropped = false;
    entries.forEach(([key, e]) => {
      const quiz = QUIZ_DATA[e.leaf];
      const q =
        quiz && Array.isArray(quiz.questions)
          ? quiz.questions.find((x) => questionHash(x) === e.h)
          : null;
      const node = findNode(TREE_DATA, e.leaf);
      if (!q || !node) {
        delete mistakes[key]; // the question was edited or removed — forget it
        dropped = true;
        return;
      }
      pool.push({ e, q, title: node.title });
    });
    if (dropped) saveMistakes();
    if (!pool.length) {
      document.getElementById("quizBody").innerHTML =
        `<div class="quiz-question" style="text-align:center">Nothing left to fix — your mistake bank is empty. 🎉</div>`;
      quizState.phase = "closed";
      return;
    }
    // hardest first (most misses, then the one you missed longest ago); ties random
    shuffleInPlace(pool);
    pool.sort(
      (a, b) => (b.e.w || 1) - (a.e.w || 1) || (a.e.ts || 0) - (b.e.ts || 0),
    );
    const picked = shuffleInPlace(pool.slice(0, Math.min(size, pool.length)));
    openQuizSession({
      mode: "test",
      unitId: MISTAKES_UNIT,
      size: picked.length,
      title: "My mistakes · retest",
      questions: picked.map((p) => ({
        q: p.q.q,
        options: p.q.options,
        correct: p.q.correct,
        explain: p.q.explain,
        __src: p.title,
        __leaf: p.e.leaf,
      })),
    });
    if (typeof closeMobileDrawer === "function") closeMobileDrawer();
  };
  if (!left) go();
  else chunks.forEach((c) => ensureChunkLoaded(c, () => --left === 0 && go()));
}

// ── Where it shows up ────────────────────────────────────────────
function mistakesRowHtml() {
  const n = mistakeCount();
  const r = testResults[MISTAKES_UNIT];
  const topics = new Set(Object.values(mistakes).map((e) => e.leaf)).size;
  const eff = Math.min(testSize, n);
  const sub = n
    ? `${n} question${n === 1 ? "" : "s"} to fix · from ${topics} topic${topics === 1 ? "" : "s"}${r ? ` · ${r.attempts} retest${r.attempts === 1 ? "" : "s"}` : ""}`
    : "Nothing here yet — questions you get wrong in any quiz or test collect here.";
  return `<div class="due-row test-row mistakes-row" data-unit="${MISTAKES_UNIT}">
    <div class="due-main">
      <div class="due-title">🛠 Fix my mistakes</div>
      <div class="due-sub">Retest exactly what you got wrong or skipped — hardest first</div>
      <div class="due-sub">${sub}</div>
    </div>
    <div class="due-actions"><button class="due-btn due-ok" data-start-mistakes ${n ? "" : "disabled"}>▶ ${n ? eff : 0} Qs</button></div>
  </div>`;
}

function mistakesCtaHtml() {
  const n = mistakeCount();
  return `<button class="test-cta mistakes-cta" id="openMistakesBtn">
    <span class="test-cta-title">🛠 Fix my mistakes${n ? ` · <b>${n}</b> to fix` : ""}</span>
    <span class="test-cta-sub">${
      n
        ? "Retest everything you got wrong or skipped. Get a question right twice in a row to clear it."
        : "Nothing to fix yet — questions you get wrong in any quiz or test collect here."
    }</span>
  </button>`;
}

function bindMistakesCta() {
  const b = document.getElementById("openMistakesBtn");
  if (!b) return;
  b.addEventListener("click", () =>
    mistakeCount() ? startMistakesTest(testSize) : openTestsView(),
  );
}
