// ╔══════════════════════════════════════════════════════════════════╗
// ║  TESTS.JS — Random chapter tests                                   ║
// ║                                                                    ║
// ║  Pick a chapter (Laxmikanth Ch 1, Ch 2, … NCERT class, Budget,     ║
// ║  newspaper subject, or a whole subject) and get N random questions ║
// ║  (10 / 15 / 20 / 30) taken from that chapter's EXISTING topic      ║
// ║  quizzes.                                                          ║
// ║   • questions are spread evenly across the chapter's topics        ║
// ║   • questions you haven't seen in earlier tests come first, and a  ║
// ║     chapter is only repeated once all its questions were used      ║
// ║   • topics you get wrong are listed at the end (tap to open notes) ║
// ║     and, if already completed, are scheduled for earlier revision  ║
// ║                                                                    ║
// ║  State: "upsc-test-results", "upsc-test-seen", "upsc-test-size".   ║
// ║  Results + seen are included in cloud sync / backup.               ║
// ╚══════════════════════════════════════════════════════════════════╝

const TEST_SIZES = [10, 15, 20, 30];
const TEST_WEAK_PCT = 60;

let testSize = 15;
try {
  const v = parseInt(localStorage.getItem("upsc-test-size"), 10);
  if (TEST_SIZES.includes(v)) testSize = v;
} catch (err) {}

let testResults = {}; // { unitId: { bestPct, lastPct, lastScore, total, attempts, ts } }
try {
  testResults = JSON.parse(localStorage.getItem("upsc-test-results") || "{}");
} catch (err) {
  testResults = {};
}
let testSeen = {}; // { unitId: ["leafId#questionIndex", ...] }
try {
  testSeen = JSON.parse(localStorage.getItem("upsc-test-seen") || "{}");
} catch (err) {
  testSeen = {};
}

function saveTestResults() {
  try {
    localStorage.setItem("upsc-test-results", JSON.stringify(testResults));
  } catch (err) {}
  scheduleSync();
}
function saveTestSeen() {
  try {
    localStorage.setItem("upsc-test-seen", JSON.stringify(testSeen));
  } catch (err) {}
  scheduleSync();
}

// ── Which chapters can be tested ─────────────────────────────────
function quizLeavesOf(node) {
  return collectLeaves(node)
    .map((id) => findNode(TREE_DATA, id))
    .filter((n) => n && n.hasQuiz);
}

let __testUnits = null;
// A "unit" = a chapter (the same notion used for prev/next navigation),
// plus one row per whole subject and one "whole syllabus" mix.
function testUnits() {
  if (__testUnits) return __testUnits;
  const units = [];
  const used = new Set(); // identical leaf-sets are listed only once
  const sig = (leaves) => leaves.map((l) => l.id).join(",");
  const make = (node, kind, topTitle) => {
    const leaves = quizLeavesOf(node);
    if (!leaves.length || used.has(sig(leaves))) return null;
    used.add(sig(leaves));
    return {
      id: node.id,
      node,
      kind,
      topTitle,
      leaves,
      qCount: leaves.reduce((s, l) => s + (l.qCount || 0), 0),
    };
  };

  TREE_DATA.forEach((top) => {
    const own = [];
    const seenChapters = new Set();
    (function walk(n) {
      if (n.isLeaf && n.hasQuiz) {
        const ch = findChapterNode(n.id);
        if (ch && !seenChapters.has(ch.id)) {
          seenChapters.add(ch.id);
          const u = make(ch, "chapter", top.title);
          if (u) own.push(u);
        }
      }
      (n.children || []).forEach(walk);
    })(top);
    const whole = own.length >= 2 ? make(top, "subject", top.title) : null;
    if (whole) units.push(whole);
    own.forEach((u) => units.push(u));
  });

  const allLeaves = [];
  TREE_DATA.forEach((top) =>
    quizLeavesOf(top).forEach((l) => allLeaves.push(l)),
  );
  if (allLeaves.length >= 2) {
    units.unshift({
      id: "__all__",
      node: null,
      kind: "all",
      topTitle: "",
      title: "Whole syllabus mix",
      leaves: allLeaves,
      qCount: allLeaves.reduce((s, l) => s + (l.qCount || 0), 0),
    });
  }
  units.forEach((u) => {
    if (!u.title)
      u.title =
        u.kind === "subject" ? u.node.title + " — all topics" : u.node.title;
  });
  __testUnits = units;
  return units;
}

function testUnitById(id) {
  return testUnits().find((u) => u.id === id) || null;
}

// ── Picking questions ────────────────────────────────────────────
function shuffleInPlace(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Round-robin over topics so every topic is represented before any
// topic is repeated (a 15-question test over 17 topics = 15 topics).
function pickBalanced(items, n) {
  const groups = {};
  items.forEach((it) => (groups[it.leafId] = groups[it.leafId] || []).push(it));
  const keys = shuffleInPlace(Object.keys(groups));
  keys.forEach((k) => shuffleInPlace(groups[k]));
  const out = [];
  for (let round = 0; out.length < n; round++) {
    let any = false;
    for (const k of keys) {
      if (out.length >= n) break;
      if (groups[k][round]) {
        out.push(groups[k][round]);
        any = true;
      }
    }
    if (!any) break;
  }
  return out;
}

function buildTestQuestions(unit, size) {
  const items = [];
  unit.leaves.forEach((l) => {
    const quiz = QUIZ_DATA[l.id];
    if (!quiz || !Array.isArray(quiz.questions)) return;
    quiz.questions.forEach((q, i) =>
      items.push({ leafId: l.id, title: l.title, key: l.id + "#" + i, q }),
    );
  });
  if (!items.length) return [];
  const n = Math.min(size, items.length);
  const seen = new Set(testSeen[unit.id] || []);
  const unseen = items.filter((it) => !seen.has(it.key));

  let chosen;
  if (unseen.length >= n) {
    chosen = pickBalanced(unseen, n);
    testSeen[unit.id] = Array.from(seen)
      .concat(chosen.map((c) => c.key))
      .slice(-4000);
  } else {
    // everything has been used once → fill up from used questions and
    // start a fresh cycle
    const used = items.filter((it) => seen.has(it.key));
    chosen = unseen.concat(pickBalanced(used, n - unseen.length));
    testSeen[unit.id] = chosen.map((c) => c.key);
  }
  saveTestSeen();
  shuffleInPlace(chosen);
  return chosen.map((c) => ({
    q: c.q.q,
    options: c.q.options,
    correct: c.q.correct,
    explain: c.q.explain,
    __src: c.title,
    __leaf: c.leafId,
  }));
}

// ── Starting a test ──────────────────────────────────────────────
function startChapterTest(unitId, size) {
  if (unitId === MISTAKES_UNIT) return startMistakesTest(size);
  const unit = testUnitById(unitId);
  if (!unit) return;
  size = size || testSize;

  // Show the quiz window straight away with a loading message.
  clearParkedQuiz();
  stopQuestionTimer();
  quizState = { index: 0, answers: [], questions: [], phase: "loading" };
  document.getElementById("quizTitle").textContent = unit.title.toUpperCase();
  document.getElementById("quizOverlay").classList.add("active");
  document.getElementById("quizFooter").style.display = "none";
  document.getElementById("quizProgressFill").style.width = "0%";
  document.getElementById("quizBody").innerHTML =
    `<div class="quiz-question" style="text-align:center">Preparing your ${size}-question test…</div>`;

  const chunks = Array.from(
    new Set(unit.leaves.map((l) => l.chunk).filter(Boolean)),
  );
  let left = chunks.length;
  const go = () => {
    if (quizState.phase !== "loading") return; // closed while the chapter was loading
    const questions = buildTestQuestions(unit, size);
    if (!questions.length) {
      document.getElementById("quizBody").innerHTML =
        `<div class="quiz-question" style="text-align:center">Couldn’t load the quiz questions — check your connection and try again.</div>`;
      return;
    }
    openQuizSession({
      mode: "test",
      unitId: unit.id,
      size,
      title: unit.title + " · random test",
      questions,
    });
    if (typeof closeMobileDrawer === "function") closeMobileDrawer();
  };
  if (!left) go();
  else chunks.forEach((c) => ensureChunkLoaded(c, () => --left === 0 && go()));
}

// ── Finishing a test (called from practice.js) ───────────────────
function finishChapterTest(unitId, questions, answers) {
  const total = questions.length;
  const score = answers.filter((a, i) => a === questions[i].correct).length;
  const pct = total ? Math.round((score / total) * 100) : 0;
  const prev = testResults[unitId] || { bestPct: 0, attempts: 0 };
  testResults[unitId] = {
    bestPct: Math.max(prev.bestPct || 0, pct),
    lastPct: pct,
    lastScore: score,
    total,
    attempts: (prev.attempts || 0) + 1,
    ts: Date.now(),
  };
  saveTestResults();

  // per-topic accuracy → bring weak, already-completed topics back sooner
  const per = testTopicBreakdown(questions, answers);
  per.forEach((t) => {
    if (t.total >= 2 && t.pct < TEST_WEAK_PCT) srsOnQuiz(t.leafId, t.pct);
  });

  const unit = testUnitById(unitId);
  if (unit && unit.node) {
    logRevisionEvent(unit.node, `chapter test: ${score}/${total} (${pct}%)`);
  }
}

function testTopicBreakdown(questions, answers) {
  const m = {};
  questions.forEach((q, i) => {
    const t = (m[q.__leaf] = m[q.__leaf] || {
      leafId: q.__leaf,
      title: q.__src,
      right: 0,
      total: 0,
    });
    t.total++;
    if (answers[i] === q.correct) t.right++;
  });
  return Object.values(m).map((t) =>
    Object.assign(t, { pct: Math.round((100 * t.right) / t.total) }),
  );
}

// Result-screen block: topics that need another look.
function testBreakdownHtml(questions, answers) {
  const weak = testTopicBreakdown(questions, answers)
    .filter((t) => t.right < t.total)
    .sort((a, b) => a.pct - b.pct || b.total - a.total);
  if (!weak.length)
    return `<div class="test-weak"><div class="test-weak-head">All topics answered correctly 🎉</div></div>`;
  return `<div class="test-weak">
    <div class="test-weak-head">Topics to revisit</div>
    <div class="test-weak-hint">Your results stay saved while you read — use “↩ Back to results” to return.</div>
    ${weak
      .slice(0, 8)
      .map(
        (t) =>
          `<div class="test-weak-row"><span>${esc(t.title)} <b>${t.right}/${t.total}</b></span><button class="due-btn" data-open-topic="${esc(t.leafId)}">Open notes</button></div>`,
      )
      .join("")}
  </div>`;
}

// "Open notes" buttons on the result / review screens: PARK the quiz window
// (results stay in memory, a "↩ Back to results" pill appears) instead of
// closing it, then show the topic's notes.
function bindTestBreakdown() {
  document.querySelectorAll("[data-open-topic]").forEach((b) =>
    b.addEventListener("click", () => {
      const id = b.getAttribute("data-open-topic");
      if (!parkQuizForNotes()) closeQuiz();
      openNoteFromSideList(id);
    }),
  );
}

// ── Sidebar list ─────────────────────────────────────────────────
function testRowHtml(u) {
  const r = testResults[u.id];
  const path = u.node
    ? (findPath(TREE_DATA, u.node.id) || []).slice(0, -1).slice(-3).join(" › ")
    : "Every quiz in the site";
  const effective = u.qCount ? Math.min(testSize, u.qCount) : testSize;
  const bits = [
    u.leaves.length + " topic" + (u.leaves.length === 1 ? "" : "s"),
    u.qCount ? u.qCount + " questions" : "",
    r
      ? `best <b>${r.bestPct}%</b> · ${r.attempts} test${r.attempts === 1 ? "" : "s"}`
      : "",
  ].filter(Boolean);
  return `<div class="due-row test-row" data-unit="${esc(u.id)}">
    <div class="due-main">
      <div class="due-title">${esc(u.title)}</div>
      ${path ? `<div class="due-sub">${esc(path)}</div>` : ""}
      <div class="due-sub">${bits.join(" · ")}</div>
    </div>
    <div class="due-actions"><button class="due-btn due-ok" data-start="${esc(u.id)}">▶ ${effective} Qs</button></div>
  </div>`;
}

function renderTestsInto(host) {
  if (!host) return;
  const units = testUnits();
  let html = `<div class="tests-panel">
    <div class="sync-title">🎯 Random chapter test</div>
    <div class="sync-help">Choose how many questions, then start any chapter. Questions come from that chapter’s own quizzes, spread across its topics — ones you haven’t tried yet come first.</div>
    <div class="test-sizes"><span>Questions</span>${TEST_SIZES.map(
      (n) =>
        `<button class="search-chip ${n === testSize ? "active" : ""}" data-size="${n}">${n}</button>`,
    ).join("")}</div>`;
  html += mistakesRowHtml();
  if (!units.length)
    html += `<div class="due-empty">No quizzes available yet.</div>`;
  let lastTop = null;
  units.forEach((u) => {
    if (u.topTitle !== lastTop) {
      lastTop = u.topTitle;
      if (u.topTitle)
        html += `<div class="due-subhead">${esc(u.topTitle)}</div>`;
    }
    html += testRowHtml(u);
  });
  html += `</div>`;
  host.innerHTML = html;

  host.querySelectorAll("[data-size]").forEach((b) =>
    b.addEventListener("click", () => {
      testSize = parseInt(b.getAttribute("data-size"), 10);
      try {
        localStorage.setItem("upsc-test-size", String(testSize));
      } catch (err) {}
      renderTestsInto(host);
    }),
  );
  host
    .querySelectorAll("[data-start-mistakes]")
    .forEach((b) =>
      b.addEventListener("click", () => startMistakesTest(testSize)),
    );
  host
    .querySelectorAll("[data-start]")
    .forEach((b) =>
      b.addEventListener("click", () =>
        startChapterTest(b.getAttribute("data-start"), testSize),
      ),
    );
}

// "Chapter test" button on a topic's note page (only when the chapter has
// 2+ topics with quizzes, otherwise the topic's own quiz is the test).
function chapterTestBtnHtml(nodeId) {
  const ch = findChapterNode(nodeId);
  const u = ch && testUnitById(ch.id);
  if (!u || u.leaves.length < 2) return "";
  const n = u.qCount ? Math.min(testSize, u.qCount) : testSize;
  return `<button class="quiz-cta-btn" id="chapterTestBtn" data-unit="${esc(u.id)}">🎲 Chapter test · ${n} Qs</button>`;
}
function bindChapterTestBtn() {
  const b = document.getElementById("chapterTestBtn");
  if (b)
    b.addEventListener("click", () =>
      startChapterTest(b.getAttribute("data-unit"), testSize),
    );
}

function openTestsView() {
  sidebarView = "tests";
  renderSidebarNav();
  switchSidebarView();
  if (typeof openSidebar === "function") openSidebar();
}
