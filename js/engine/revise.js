// ╔══════════════════════════════════════════════════════════════════╗
// ║  REVISE.JS — Spaced revision ("Due for revision today")            ║
// ║                                                                    ║
// ║  Every topic you mark completed is scheduled to come back after    ║
// ║  1, 3, 7, 21, 60 and 120 days. Tap "✓ Revised" to move it to the   ║
// ║  next interval, or "↺ Again" to start its schedule over.           ║
// ║  A quiz score below 60% pulls that topic back to tomorrow, and it  ║
// ║  also appears under "Weak spots".                                  ║
// ║                                                                    ║
// ║  State lives in localStorage key "upsc-srs" and is included in the ║
// ║  cloud sync / backup like all other progress.                      ║
// ╚══════════════════════════════════════════════════════════════════╝

const SRS_INTERVALS = [1, 3, 7, 21, 60, 120]; // days
const SRS_DAY = 86400000;
const WEAK_PCT = 60;

let srs = {}; // { [leafId]: { stage, last, due } }
try {
  srs = JSON.parse(localStorage.getItem("upsc-srs") || "{}");
} catch (err) {
  srs = {};
}

function saveSrs(quiet) {
  try {
    localStorage.setItem("upsc-srs", JSON.stringify(srs));
  } catch (err) {}
  if (!quiet) scheduleSync();
}

function srsStartOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Keep the schedule in step with the "completed" checkmarks:
//  - newly completed topic  → first review tomorrow
//  - un-completed topic     → removed from the schedule
//  - legacy (completed before this feature existed) → spread over the
//    next 5 days so the list isn't overwhelming. `isLegacySeed` saves
//    quietly (no sync timestamp bump) so it can't overwrite cloud data.
function srsReconcile(isLegacySeed) {
  let changed = false;
  const now = Date.now();
  const today = srsStartOfDay(now);
  let i = 0;
  Object.keys(completed).forEach((id) => {
    if (!completed[id] || srs[id]) return;
    const ev = revisionHistory.find((h) => h.id === id);
    srs[id] = {
      stage: 0,
      last: ev ? ev.ts : now,
      due: isLegacySeed ? today + (i++ % 5) * SRS_DAY : today + SRS_DAY,
    };
    changed = true;
  });
  Object.keys(srs).forEach((id) => {
    if (!completed[id]) {
      delete srs[id];
      changed = true;
    }
  });
  if (changed) saveSrs(isLegacySeed);
}

function srsReview(id, remembered) {
  const e = srs[id];
  if (!e) return;
  const now = Date.now();
  e.stage = remembered ? Math.min(e.stage + 1, SRS_INTERVALS.length - 1) : 0;
  e.last = now;
  e.due = srsStartOfDay(now) + SRS_INTERVALS[e.stage] * SRS_DAY;
  const node = findNode(TREE_DATA, id);
  if (node)
    logRevisionEvent(node, remembered ? "revised (spaced)" : "needs revision");
  saveSrs();
}

// A weak quiz score brings the topic back sooner.
function srsOnQuiz(id, pct) {
  const e = srs[id];
  if (!e || pct >= WEAK_PCT) return;
  const tomorrow = srsStartOfDay(Date.now()) + SRS_DAY;
  if (e.due > tomorrow) {
    e.due = tomorrow;
    e.stage = Math.min(e.stage, 1);
    saveSrs();
  }
}

function srsDueItems() {
  const endToday = srsStartOfDay(Date.now()) + SRS_DAY - 1;
  return Object.keys(srs)
    .filter((id) => completed[id] && srs[id].due <= endToday)
    .map((id) => ({ id, node: findNode(TREE_DATA, id), e: srs[id] }))
    .filter((x) => x.node)
    .sort((a, b) => a.e.due - b.e.due);
}

function srsDueCount() {
  return srsDueItems().length;
}

function srsNextUpcoming() {
  const endToday = srsStartOfDay(Date.now()) + SRS_DAY - 1;
  let best = null;
  Object.keys(srs).forEach((id) => {
    if (!completed[id] || srs[id].due <= endToday) return;
    if (!best || srs[id].due < best.e.due) best = { id, e: srs[id] };
  });
  return best;
}

function weakTopics() {
  return Object.keys(quizResults)
    .filter((id) => (quizResults[id].lastPct ?? 100) < WEAK_PCT)
    .map((id) => ({ id, node: findNode(TREE_DATA, id), q: quizResults[id] }))
    .filter((x) => x.node)
    .sort((a, b) => a.q.lastPct - b.q.lastPct);
}

function srsDueLabel(e) {
  const days = Math.round(
    (srsStartOfDay(Date.now()) - srsStartOfDay(e.due)) / SRS_DAY,
  );
  if (days > 0) return days + "d overdue";
  return "due today";
}

function srsContext(id) {
  const path = findPath(TREE_DATA, id) || [];
  return path.slice(-3, -1).join(" › ");
}

function dueRowHtml(x) {
  const ctx = srsContext(x.id);
  return `<div class="due-row" data-id="${esc(x.id)}">
    <div class="due-main">
      <div class="due-title">${esc(x.node.title)}</div>
      <div class="due-sub">${ctx ? esc(ctx) + " · " : ""}<b>${srsDueLabel(x.e)}</b> · step ${x.e.stage + 1}/${SRS_INTERVALS.length}</div>
    </div>
    <div class="due-actions">
      <button class="due-btn" data-act="open" data-id="${esc(x.id)}">Open</button>
      <button class="due-btn due-ok" data-act="ok" data-id="${esc(x.id)}">✓ Revised</button>
      <button class="due-btn" data-act="again" data-id="${esc(x.id)}" title="Forgot it — restart its schedule">↺ Again</button>
    </div>
  </div>`;
}

function weakRowHtml(x) {
  const ctx = srsContext(x.id);
  const hasQuiz = !!x.node.hasQuiz;
  return `<div class="due-row" data-id="${esc(x.id)}">
    <div class="due-main">
      <div class="due-title">${esc(x.node.title)}</div>
      <div class="due-sub">${ctx ? esc(ctx) + " · " : ""}last quiz <b>${x.q.lastPct}%</b> · best ${x.q.bestPct}%</div>
    </div>
    <div class="due-actions">
      <button class="due-btn" data-act="open" data-id="${esc(x.id)}">Open</button>
      ${hasQuiz ? `<button class="due-btn due-ok" data-act="quiz" data-id="${esc(x.id)}">Retake quiz</button>` : ""}
    </div>
  </div>`;
}

// Render the "due today" + "weak spots" lists into any container.
function renderDueInto(host, limit) {
  if (!host) return;
  const due = srsDueItems();
  const shown = due.slice(0, limit);
  const weak = weakTopics().slice(0, Math.max(3, Math.floor(limit / 2)));
  const anyCompleted = Object.keys(completed).some((id) => completed[id]);

  let html = "";
  if (!anyCompleted) {
    html += `<div class="due-empty">Mark topics as <b>completed</b> and they will come back here for revision after 1, 3, 7, 21, 60 and 120 days.</div>`;
  } else if (due.length === 0) {
    const next = srsNextUpcoming();
    const node = next && findNode(TREE_DATA, next.id);
    const days = next
      ? Math.max(
          1,
          Math.round(
            (srsStartOfDay(next.e.due) - srsStartOfDay(Date.now())) / SRS_DAY,
          ),
        )
      : 0;
    html += `<div class="due-empty">🎉 Nothing due today.${node ? ` Next: <b>${esc(node.title)}</b> in ${days} day${days === 1 ? "" : "s"}.` : ""}</div>`;
  } else {
    html += `<div class="due-count">${due.length} topic${due.length === 1 ? "" : "s"} to revise today</div>`;
    html += shown.map(dueRowHtml).join("");
    if (due.length > shown.length)
      html += `<div class="due-more">+ ${due.length - shown.length} more — open the 🔁 Revise tab in the sidebar</div>`;
  }
  if (weak.length) {
    html += `<div class="due-subhead">Weak spots · quiz below ${WEAK_PCT}%</div>`;
    html += weak.map(weakRowHtml).join("");
  }
  host.innerHTML = html;

  host.querySelectorAll(".due-btn").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const id = btn.getAttribute("data-id");
      const act = btn.getAttribute("data-act");
      if (act === "open") return openNoteFromSideList(id);
      if (act === "quiz") return openQuiz(id);
      srsReview(id, act === "ok");
      refreshDueHosts();
    });
  });
}

// Re-render every place the due list is currently visible.
function refreshDueHosts() {
  const dash = document.getElementById("dueCardHost");
  if (dash) renderDueInto(dash, 6);
  if (sidebarView === "revise") {
    renderDueInto(document.getElementById("treeContainer"), 50);
  }
  renderSidebarNav();
}
