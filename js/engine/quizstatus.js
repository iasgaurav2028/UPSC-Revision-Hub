// ╔══════════════════════════════════════════════════════════════════╗
// ║  QUIZSTATUS.JS — which topic quizzes are taken and which are       ║
// ║  still pending                                                     ║
// ║                                                                    ║
// ║  Every topic with a quiz is in one of these states:                ║
// ║    ready    notes marked DONE, but the quiz not taken yet  ← the   ║
// ║             ones people forget; shown in gold                      ║
// ║    pending  quiz not taken yet (notes not marked done either)      ║
// ║    weak     taken, best score below 60%                            ║
// ║    ok       taken, best score 60–79%                               ║
// ║    good     taken, best score 80% or more                          ║
// ║  "Taken" means you FINISHED that topic's own quiz (quizResults).   ║
// ║  Chapter tests / mistake retests don't count — they mix topics.    ║
// ║                                                                    ║
// ║  Where it shows: a badge on every topic in the syllabus tree, a    ║
// ║  "📝 3/17" count on every folder, the quiz button on each note     ║
// ║  page, a dashboard button, and the 📝 Quizzes tab (filterable      ║
// ║  list with Start buttons).                                         ║
// ╚══════════════════════════════════════════════════════════════════╝

let __tqLeaves = null;
function tqLeaves() {
  if (__tqLeaves) return __tqLeaves;
  const out = [];
  (function walk(list) {
    list.forEach((n) => {
      if (n.isLeaf && n.hasQuiz) out.push(n);
      if (n.children) walk(n.children);
    });
  })(TREE_DATA);
  __tqLeaves = out;
  return out;
}

function tqStatus(node) {
  if (!node || !node.hasQuiz) return "none";
  const r = quizResults[node.id];
  if (!r || !r.attempts) return completed[node.id] ? "ready" : "pending";
  const best = r.bestPct || 0;
  return best >= 80 ? "good" : best >= 60 ? "ok" : "weak";
}

function tqSummary() {
  const s = { total: 0, attempted: 0, pending: 0, ready: 0, weak: 0 };
  tqLeaves().forEach((n) => {
    const st = tqStatus(n);
    s.total++;
    if (st === "ready") {
      s.ready++;
      s.pending++;
    } else if (st === "pending") s.pending++;
    else {
      s.attempted++;
      if (st === "weak") s.weak++;
    }
  });
  return s;
}

function tqDateLabel(ts) {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
    });
  } catch (err) {
    return "";
  }
}

// ── syllabus tree ────────────────────────────────────────────────
// Status chip under the topic title. Only topics that need attention or have a
// score get one — a topic with no chip simply hasn't been quizzed (and its notes
// aren't marked done either), which keeps the tree calm.
function tqBadgeHtml(node) {
  const st = tqStatus(node);
  if (st === "none" || st === "pending") return "";
  const r = quizResults[node.id];
  if (st === "ready")
    return `<div class="tree-quiz-line"><span class="tree-quiz q-ready" title="You finished the notes — the quiz is still pending" aria-label="Quiz pending">📝 Quiz pending</span></div>`;
  const tip = `Quiz taken: best ${r.bestPct}% · last ${r.lastPct}% · ${r.attempts} attempt${r.attempts === 1 ? "" : "s"}`;
  return `<div class="tree-quiz-line"><span class="tree-quiz q-${st}" title="${tip}" aria-label="${tip}">✓ Quiz ${r.bestPct}%</span></div>`;
}

// "📝 3/17" under the 0/13 progress of a folder
function tqGroupMiniHtml(node) {
  let total = 0;
  let taken = 0;
  collectLeaves(node).forEach((id) => {
    const n = findNode(TREE_DATA, id);
    if (n && n.hasQuiz) {
      total++;
      const r = quizResults[id];
      if (r && r.attempts) taken++;
    }
  });
  if (!total) return "";
  return `<span class="tree-quiz-mini${taken === total ? " all" : ""}" title="${taken} of ${total} topic quizzes taken">📝 ${taken}/${total}</span>`;
}

// ── note page ────────────────────────────────────────────────────
function tqButtonHtml(node) {
  if (!node.hasQuiz) return "";
  const st = tqStatus(node);
  const r = quizResults[node.id];
  if (st === "ready")
    return `<button class="quiz-cta-btn quiz-ready" id="startQuizBtn">🎯 Take the quiz <span class="qb-tag">pending</span></button>`;
  if (st === "pending")
    return `<button class="quiz-cta-btn" id="startQuizBtn">🎯 Take the quiz</button>`;
  return `<button class="quiz-cta-btn quiz-taken" id="startQuizBtn" title="${r.attempts} attempt${r.attempts === 1 ? "" : "s"} · last ${r.lastPct}%">🎯 Retake quiz <span class="qb-tag q-${st}">best ${r.bestPct}%</span></button>`;
}

// ── starting a topic quiz from a list ────────────────────────────
function startTopicQuiz(id) {
  const node = findNode(TREE_DATA, id);
  if (!node) return;
  if (typeof closeMobileDrawer === "function") closeMobileDrawer();
  const go = () => openQuiz(id);
  if (node.chunk) ensureChunkLoaded(node.chunk, go);
  else go();
}

// ── the 📝 Quizzes tab ───────────────────────────────────────────
let tqFilter = null; // null = pick a sensible default each time the tab opens

function tqDefaultFilter(sum) {
  return sum.ready ? "ready" : sum.pending ? "pending" : "done";
}

function tqMatches(st, f) {
  if (f === "ready") return st === "ready";
  if (f === "pending") return st === "ready" || st === "pending";
  if (f === "weak") return st === "weak";
  if (f === "done") return st === "ok" || st === "good" || st === "weak";
  return true;
}

function tqRowHtml(n) {
  const st = tqStatus(n);
  const r = quizResults[n.id];
  let sub;
  if (st === "ready")
    sub = `<b class="qz-flag">✓ Notes done · quiz pending</b>`;
  else if (st === "pending") sub = "Quiz not taken yet";
  else
    sub = `Best <b>${r.bestPct}%</b> · last ${r.lastPct}% · ${r.attempts} attempt${r.attempts === 1 ? "" : "s"}${r.ts ? " · " + tqDateLabel(r.ts) : ""}`;
  return `<div class="due-row qz-row q-${st}" data-id="${esc(n.id)}">
    <div class="due-main">
      <div class="due-title">${esc(n.title)}</div>
      <div class="due-sub">${sub}</div>
    </div>
    <div class="due-actions">
      <button class="due-btn due-ok" data-qz="start" data-id="${esc(n.id)}">${st === "pending" || st === "ready" ? "▶ Quiz" : "↻ Retake"}</button>
      <button class="due-btn" data-qz="notes" data-id="${esc(n.id)}">Notes</button>
    </div>
  </div>`;
}

function renderQuizzesInto(host) {
  if (!host) return;
  const sum = tqSummary();
  if (!tqFilter) tqFilter = tqDefaultFilter(sum);
  const chips = [
    ["ready", "Read · quiz pending", sum.ready],
    ["pending", "Not taken", sum.pending],
    ["weak", "Below 60%", sum.weak],
    ["done", "Taken", sum.attempted],
    ["all", "All", sum.total],
  ];
  const pct = sum.total ? Math.round((100 * sum.attempted) / sum.total) : 0;
  const nextId = (() => {
    const leaves = tqLeaves();
    const n =
      leaves.find((x) => tqStatus(x) === "ready") ||
      leaves.find((x) => tqStatus(x) === "pending");
    return n ? n.id : null;
  })();

  let html = `<div class="tests-panel qz-panel">
    <div class="sync-title">📝 Topic quizzes</div>
    <div class="qz-summary">
      <div><b>${sum.attempted}</b> of ${sum.total} taken${sum.ready ? ` · <b class="qz-flag">${sum.ready}</b> read but not quizzed` : ""}</div>
      <div class="qz-bar"><div class="qz-bar-fill" style="width:${pct}%"></div></div>
    </div>
    <div class="sync-row"><button class="sync-btn sync-primary" id="qzNext" ${nextId ? "" : "disabled"}>${nextId ? "▶ Take next pending quiz" : "All quizzes taken 🎉"}</button></div>
    <div class="test-sizes qz-chips">${chips
      .map(
        ([id, label, n]) =>
          `<button class="search-chip ${id === tqFilter ? "active" : ""}" data-qf="${id}">${label} <span class="qz-chip-n">${n}</span></button>`,
      )
      .join("")}</div>`;

  // group by chapter, in syllabus order
  const groups = [];
  const byKey = {};
  tqLeaves().forEach((n) => {
    if (!tqMatches(tqStatus(n), tqFilter)) return;
    const ch = findChapterNode(n.id);
    const key = ch ? ch.id : "_";
    if (!byKey[key]) {
      const path = ch
        ? (findPath(TREE_DATA, ch.id) || []).slice(-3).join(" › ")
        : "Other";
      byKey[key] = { label: path, items: [] };
      groups.push(byKey[key]);
    }
    byKey[key].items.push(n);
  });
  if (!groups.length)
    html += `<div class="due-empty">${
      tqFilter === "ready"
        ? "🎉 No topic is waiting for its quiz — every topic you finished reading has been quizzed."
        : tqFilter === "weak"
          ? "No quiz is below 60%. 👍"
          : "Nothing here."
    }</div>`;
  groups.forEach((g) => {
    html +=
      `<div class="due-subhead">${esc(g.label)} <span class="qz-chip-n">${g.items.length}</span></div>` +
      g.items.map(tqRowHtml).join("");
  });
  html += `<div class="sync-help qz-note">“Taken” means you finished that topic’s own quiz (🎯 on its notes page). Chapter tests and mistake retests don’t count — they mix topics.</div></div>`;
  host.innerHTML = html;

  host.querySelectorAll("[data-qf]").forEach((b) =>
    b.addEventListener("click", () => {
      tqFilter = b.getAttribute("data-qf");
      renderQuizzesInto(host);
    }),
  );
  const nx = host.querySelector("#qzNext");
  if (nx && nextId) nx.addEventListener("click", () => startTopicQuiz(nextId));
  host.querySelectorAll("[data-qz]").forEach((b) =>
    b.addEventListener("click", () => {
      const id = b.getAttribute("data-id");
      if (b.getAttribute("data-qz") === "start") startTopicQuiz(id);
      else openNoteFromSideList(id);
    }),
  );
}

// open the tab (optionally with a preset filter)
function openQuizzesView(filter) {
  tqFilter = filter || null;
  sidebarView = "quizzes";
  renderSidebarNav();
  switchSidebarView();
  if (typeof openSidebar === "function") openSidebar();
}

// ── dashboard button ─────────────────────────────────────────────
function tqCtaHtml() {
  const s = tqSummary();
  if (!s.total) return "";
  const title = s.pending
    ? `📝 Pending quizzes · <b>${s.pending}</b>`
    : "📝 Every topic quiz taken 🎉";
  const sub = s.ready
    ? `<b>${s.ready}</b> topic${s.ready === 1 ? "" : "s"} you finished reading but haven’t quizzed yet.`
    : s.pending
      ? `${s.attempted} of ${s.total} topic quizzes taken so far.`
      : `All ${s.total} done${s.weak ? ` — ${s.weak} below 60%, worth a retake.` : "."}`;
  return `<button class="test-cta quizzes-cta${s.ready ? " has-ready" : ""}" id="openQuizzesBtn">
    <span class="test-cta-title">${title}</span>
    <span class="test-cta-sub">${sub}</span>
  </button>`;
}
function bindTqCta() {
  const b = document.getElementById("openQuizzesBtn");
  if (b) b.addEventListener("click", () => openQuizzesView(null));
}

// update the gold count on the 📝 tab without redrawing the tab strip
// (redrawing would throw away its sideways scroll position on phones)
function tqUpdateNavBadge() {
  const btn = document.querySelector('.sidebar-nav-btn[data-view="quizzes"]');
  if (!btn) return;
  const old = btn.querySelector(".nav-badge");
  if (old) old.remove();
  const n = tqSummary().ready;
  if (n > 0)
    btn.insertAdjacentHTML(
      "beforeend",
      `<span class="nav-badge nav-badge-gold">${n}</span>`,
    );
}

// ── keep every view in step after a quiz is finished ─────────────
function refreshTqViews() {
  try {
    // note page behind the quiz window: update only the quiz button
    const btn = document.getElementById("startQuizBtn");
    const node =
      typeof selectedId !== "undefined" && selectedId
        ? findNode(TREE_DATA, selectedId)
        : null;
    if (btn && node) {
      btn.outerHTML = tqButtonHtml(node);
      const nb = document.getElementById("startQuizBtn");
      if (nb) nb.addEventListener("click", () => openQuiz(node.id));
    }
    refreshTree();
    tqUpdateNavBadge();
    if (sidebarView === "quizzes")
      renderQuizzesInto(document.getElementById("treeContainer"));
    if (document.querySelector(".dash-hero")) renderDashboard(); // counts on the dashboard
  } catch (err) {}
}
